# Deploying Logixa to the VPS (logixa.drawlead.com)

The server (Ubuntu 24.04) also hosts other sites, so Logixa is fully self-contained:

| Piece | Where |
|---|---|
| Code + `.env` (root-only, secrets generated on the server) | `/opt/logixa` |
| Containers (`docker compose`, project `logixa`) | `logixa-mongo-1` (replica set, not published), `logixa-app-1` on `127.0.0.1:3100`, one-off `migrate` |
| Data | Docker volumes `logixa_mongodata`, `logixa_uploads` |
| nginx site + Let's Encrypt | `/etc/nginx/sites-available/logixa.drawlead.com` (from `nginx-logixa.conf`); certbot renews the certificate. `auto-cert.sh` issued the first one |
| Scheduled jobs | `/etc/cron.d/logixa` (from `logixa.cron`, refreshed by each deploy): reminders every 15 min, retention 02:30, backup 03:15 |
| Backups | `/var/backups/logixa` (database archive + uploads, 14 days) |
| Releases (pipeline state) | `/var/lib/logixa` (copy of the repo, `current` / `previous` commit), log `/var/log/logixa-deploy.log` |

It does not use the server's own MongoDB (port 27017) or the other apps' ports.

## How a release happens (CI/CD)

Images are built once, by CI, smoke-tested as they are, and the server only pulls those exact images, by digest:

1. **Work happens on a feature branch, with a pull request into `main`.** Opening the pull request, and every push to it, runs **CI** (`ci.yml`) on GitHub's preview of the merge. Pushing a branch without a pull request runs nothing (except `demo-old`, see below). CI never deploys. In parallel:
   - `Lint and type-check`: lint, type-check, the workflows (actionlint), the pipeline scripts (shellcheck), and `deploy/ci-deploy.test.sh` (this server script against a fake Docker and registry);
   - `Tests`: every test against MongoDB;
   - `Build the release images`: `logixa-app` and `logixa-tools`, built **once** and pushed untagged by digest. Next.js's build cache is carried from run to run (registry image `logixa-next-cache`), so unchanged code isn't compiled again;
   - `Smoke-test the release image`: runs **that** app image, by digest, with demo data loaded by that tools image, and requests every page of every portal.

   Only when all four pass, `Publish the tested images` tags the same digests `sha-<commit>` (which code it is) and `<tree id>` (a hash of the source files), then checks that the lookup Deploy uses returns exactly those digests. A tag therefore always means "this exact image passed every check". `CI result` is green only if every job succeeded.
2. **The pull request is merged** (merge, squash or fast-forward: all give `main` the same files as the tested merge preview, as long as `main` hasn't moved since CI ran, so Deploy finds the images by `<tree id>`). **Deploy** (`deploy.yml`) runs on every push to `main`:
   - `Find the tested images` resolves `sha-<commit>` (or else `<tree id>`) to digests and checks that both images carry CI's label for this source tree (`.github/scripts/find-images.sh`). If they were found by tree, it also tags the same digests `sha-<this commit>` (promotion: nothing is rebuilt, and it checks the digests didn't change). Its token can write to the registry, so it stays in this job.
   - `Deploy to logixa.drawlead.com` connects over SSH with a read-only token and runs `logixa-deploy deploy <commit> <app digest> <tools digest>` on the server (`/usr/local/sbin/logixa-deploy`, installed from `deploy/ci-deploy.sh`), which
     - fetches that commit from GitHub, and refuses any commit that isn't on `main`;
     - pulls exactly those digests and checks each image's label again. **It never builds images.** If the images can't be pulled or don't match, the deploy fails and the running version is left as it was. Usually only the app's code layers are new (tens of MB); the ~1 GB dependency layer is downloaded again only after `package-lock.json` changes;
     - syncs the code and deploy files into `/opt/logixa` (never `.env`) and refreshes `/etc/cron.d/logixa`;
     - runs the `migrate` job (non-destructive collection/index sync), but only when the schema, the index script or the dependencies changed since the last sync (`/var/lib/logixa/db-synced`; delete that file to force a sync on the next deploy);
     - restarts the app on the new image, checks that the container runs exactly the tested image, and waits for `/api/health`. If either check fails within 90 s, the previous release is started again and the workflow fails;
     - records the commit and digests in `/var/lib/logixa/current-images` (`logixa-deploy status` shows them);
     - keeps the last 3 releases' images and deletes older ones (only Logixa images);
     - installs its own new version as `/usr/local/sbin/logixa-deploy`. Rollbacks don't touch it, so going back to an old commit never removes the pipeline's entry point.
3. GitHub checks https://logixa.drawlead.com/api/health.

**For a deploy in about a minute, merge only after the pull request's CI is green.** If `main` is pushed while CI for that source is still running, Deploy waits for it and then releases. If nothing has tested that source yet (a commit made directly on `main`, or `main` moved after the pull request's last CI run), Deploy runs the full CI itself first and then releases the same way (several minutes).

**Which code is live?** The registry: `logixa-app:sha-<commit>`. The server: `logixa-deploy status` (commit and image digests). The workflow run: the summary of `Find the tested images` lists the commit and digests released.

**Dry run:** Actions → *Deploy* → *Run workflow* on any branch with *dry run* ticked only finds and checks that branch's tested images; it releases nothing.

### Branch protection for `main` (recommended; not applied yet)

GitHub → Settings → Rules → Rulesets → *New branch ruleset*, target `main`:

- **Require status checks to pass**, with the check **`CI result`** (source: GitHub Actions). It is green only when `Lint and type-check`, `Tests`, `Build the release images`, `Smoke-test the release image` and `Publish the tested images` all succeeded. Requiring only `Publish the tested images` is not enough: a job skipped because an earlier one failed counts as passing.
- Leave *Require branches to be up to date* **off**: it would force a rebase (and a new CI run) for every commit that lands on `main` meanwhile, without adding safety, since the deploy pins the tested digests anyway.
- **Block force pushes** and **Restrict deletions**.
- *Require a pull request before merging*: recommended. CI only runs on pull requests now, so a commit pushed to `main` without one has no `CI result` and is rejected anyway; this makes the rule explicit.
- Bypass list: empty (admins included), so nothing reaches `main` untested.

The app is unavailable for a few seconds while its container restarts. Deploys run one at a time (a push during a deploy waits).

**Rollback:** GitHub → Actions → *Rollback* → *Run workflow*, or on the server `logixa-deploy rollback`. It goes back one release; the database is not rolled back (syncs only add collections and indexes). To go back further, revert the commit on `main`.

### Release process

Every release goes **feature branch → pull request → CI (`CI result` green) → review → approved merge → deployment**. Merging the pull request reuses the images its CI tested (found by `<tree id>`), so Deploy releases in about a minute. A commit pushed straight to `main`, or a merge whose files differ from what the branch tested, still deploys only tested images, but Deploy has to run the whole CI first (about 6 minutes) and the change skipped review.

### Release log

**CI runs while the digest-pinned pipeline was built** (branch `feature/ci-image-promotion`, GitHub-hosted runners):

| Commit | What changed | Lint + type-check | Tests | Build images | Smoke test (real image) | Publish | Whole run |
|---|---|---|---|---|---|---|---|
| `c940f24` | first run, no Next.js cache | 1m 42s | 2m 43s | 3m 53s | 1m 17s | failed: the tag's digest wasn't the tested one (`imagetools create` wrapped the image in an index); fixed with `--prefer-index=false` | — |
| `993d5d1` | rebased onto `main` (app code changed) | 2m 0s | 2m 1s | 3m 33s | 1m 35s | 25s | 5m 48s |
| `c35eef5` | server script only (not in the image) | 1m 49s | 2m 52s | 34s (all layers cached) | 1m 39s | 22s | 6m 36s (about 3m 15s of jobs; the rest waiting for runners while the previous run finished) |
| `a8cdd55` | rebased onto `main` `385be78` | ✓ | ✓ | ✓ | ✓ | 24s | ✓ |

**Switch-over, 2026-12-09.** The new `logixa-deploy` was installed by hand before its first release, so digest pinning applied from the first deploy: at 11:42:11 UTC, under the deploy lock, SHA256 `e90c9f72c178987cff3fb1b72606514c9751a66b7b3d1fbcd8d9c8799e7bb2a9` (the file in `a8cdd55` and `92a0794`), checked before and after. The previous script (`790262031e30…`) is kept as `/var/lib/logixa/logixa-deploy.bak-20261209T114211Z`. No container was restarted for it.

**First releases on the new pipeline** (times UTC; "on the server" is from `/var/log/logixa-deploy.log`):

| Commit | Reached `main` | Path | `main` → live | On the server | Released images (pinned, label-checked) | Server builds | DB sync |
|---|---|---|---|---|---|---|---|
| `92a0794` | merge of PR #10 with three other commits, 11:39:56 | slow (merge files not tested on a branch: CI ran in Deploy) | live 11:46:13, about 6m 17s | 12s (7s pull) | app `sha256:a042a37d6df2da13041d4ee3989fd730ab2d187b1d3769ca2fe7c0678907737a`<br>tools `sha256:548a7bb4fd1d732661f99a6e35f9328d743d84850e722ecdd09b2b92c04fc6ea` | 0 | skipped (schema unchanged) |
| `0841109` | pushed straight to `main` (committed 11:42:07) | slow (CI ran in Deploy) | live 11:48:39 | 12s (8s pull) | app `sha256:54ff7f065e6c43031050c28848e6549ec93e70e8f7228096701eb8c0155393d7`<br>tools `sha256:754d2e07fd4151eeec7d6331ff8863ff786bee857fc6eb1dbafce7da86e9f556` | 0 | skipped (schema unchanged) |

After both: the running container's image was the pinned app digest, `logixa-app-1` reported healthy within seconds, `/api/health` answered `{"status":"ok","db":"up"}`, and `logixa-app:previous` / `logixa-tools:previous` held the release before (rollback ready). The fast path (fast-forward to a commit whose branch CI passed) hasn't been measured in production yet.

### Access model

The pipeline's SSH key (repository secret `DEPLOY_SSH_KEY`) is installed in `/root/.ssh/authorized_keys` as

```
restrict,command="/usr/local/sbin/logixa-deploy" ssh-ed25519 AAAA… logixa-github-actions
```

so it can only run that script (no shell, no forwarding), and the script only deploys commits that are already on `main` in GitHub. A leaked key can redeploy `main`, nothing else.

### One-time setup (already done for logixa.drawlead.com)

1. Generate a key pair: `ssh-keygen -t ed25519 -N "" -C logixa-github-actions -f logixa_deploy_key`.
2. On the server, `install -m 755 /opt/logixa/deploy/ci-deploy.sh /usr/local/sbin/logixa-deploy` and add the public key to `/root/.ssh/authorized_keys` with the `restrict,command=…` prefix above.
3. In GitHub → repository → Settings → Secrets and variables → Actions, add `DEPLOY_SSH_KEY` with the private key, then delete the local copy.
4. If the server's SSH host key changes, update `DEPLOY_HOST_KEY` in `deploy.yml` and `rollback.yml` (`cat /etc/ssh/ssh_host_ed25519_key.pub`).

## The previous version at /demo-old

The design before the December 2026 redesign stays available at https://logixa.drawlead.com/demo-old:

- Its code is the `demo-old` branch: the old `main` plus `basePath: "/demo-old"` (and a few links, forms and images that Next doesn't prefix by itself). It is never merged, so it has no pull request: CI runs on every push to `demo-old` (the one branch with a push trigger in `ci.yml`) and publishes `logixa-app:<tree id>`.
- `deploy/demo-old.tree` (on `main`) names that tree id. After each successful release, `logixa-deploy` pulls the image, tags it `logixa-app-old`, and starts the `app-old` service (compose profile `demo-old`). It never fails a release: if the image can't be pulled, `/demo-old` stays as it was.
- The main app proxies `/demo-old` and `/demo-old/*` to `http://app-old:3000` (rewrites in `next.config.ts`), so nginx needs no change. Both apps use the same database, uploads volume and `.env`, so they show the same data and share sign-ins. Uploaded files, exports and certificates are served by the main app for both.
- To change the old version: commit to `demo-old`, wait for its CI, put the new `git rev-parse demo-old^{tree}` in `deploy/demo-old.tree` on `main`.
- To remove it: delete `deploy/demo-old.tree` and the rewrites, then `docker compose --profile demo-old rm -sf app-old`.

## Useful commands (on the server)

```bash
cd /opt/logixa
logixa-deploy status                    # running release, containers, kept images
tail -f /var/log/logixa-deploy.log      # deploy log
docker compose ps                       # status
docker compose logs -f app              # app logs
docker compose run --rm seed            # demo data (refuses on a non-empty database)
./deploy/cron-call.sh retention         # run a scheduled job now
./deploy/backup.sh                      # backup now
```

Deploying by hand (if GitHub Actions is unavailable): `logixa-deploy deploy <full commit id>` deploys a commit the pipeline has already fetched. Don't use `docker compose up --build` for releases: it would bypass the release tracking and rollback.

## Going live with real users

1. Configure SMTP and an SMS gateway in `.env` (see `.env.example`), set `SHOW_UNSENT_MESSAGES=false`, then `docker compose up -d --no-deps --force-recreate app`.
2. Remove the demo data: `docker compose down`, `docker volume rm logixa_mongodata logixa_uploads`, `docker compose up -d`, then create a Super Admin with `docker compose run --rm -e SUPER_ADMIN_PASSWORD='a-strong-password' migrate npm run admin:create -- --email you@company.com --name "Your Name"`.
3. Turn on *Require two-factor authentication for admins* in Admin → System settings.
