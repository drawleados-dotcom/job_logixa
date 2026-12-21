# Deploying Logixa to the VPS (logixa.drawlead.com)

The server (Ubuntu 24.04) also hosts other sites, so Logixa is fully self-contained:

| Piece | Where |
|---|---|
| Code + `.env` (root-only, secrets generated on the server) | `/opt/logixa` |
| Containers (`docker compose`, project `logixa`) | `logixa-mongo-1` (replica set, not published), `logixa-app-1` on `127.0.0.1:3100`, one-off `migrate` |
| Data | Docker volumes `logixa_mongodata`, `logixa_uploads` |
| nginx site + Let's Encrypt | `/etc/nginx/sites-available/logixa.drawlead.com` (from `nginx-logixa.conf`); certbot renews the certificate. `auto-cert.sh` issued the first one |
| Scheduled jobs | `/etc/cron.d/logixa` (from `logixa.cron`, refreshed by each deploy): reminders every 15 min, backup 03:15 |
| Backups | `/var/backups/logixa` (database archive + uploads, 14 days) |
| Releases (pipeline state) | `/var/lib/logixa` (copy of the repo, `current` / `previous` commit), log `/var/log/logixa-deploy.log` |

It does not use the server's own MongoDB (port 27017) or the other apps' ports.

## How a release happens

Every push to `main` runs **Deploy** (`deploy.yml`, one job: `Deploy to logixa.drawlead.com`). There is no separate CI: nothing is linted, type-checked or tested on the way, so do that before pushing.

1. **Build**, on GitHub:
   - if images for the same source files exist already (a redeploy, or a revert), they are reused (`.github/scripts/find-images.sh`);
   - otherwise `next build` runs on the runner, with `node_modules` and Next.js's build cache kept from run to run, and `logixa-app` and `logixa-tools` are pushed with the tags `sha-<commit>` (which code it is) and `<tree id>` (a hash of the source files). A build that fails releases nothing.
2. **Release**:
   - it connects over SSH and runs `logixa-deploy deploy <commit> <app digest> <tools digest>` on the server (`/usr/local/sbin/logixa-deploy`, installed from `deploy/ci-deploy.sh`), which
     - fetches that commit from GitHub, and refuses any commit that isn't on `main`, or that is older than the live one (so re-running an old run can't undo newer releases);
     - pulls exactly those digests and checks each image's label again. **It never builds images.** If the images can't be pulled or don't match, the deploy fails and the running version is left as it was. Usually only the app's code layers are new (tens of MB); the ~1 GB dependency layer is downloaded again only after `package-lock.json` changes;
     - syncs the code and deploy files into `/opt/logixa` (never `.env`) and refreshes `/etc/cron.d/logixa`;
     - runs the `migrate` job (non-destructive collection/index sync), but only when the schema, the index script or the dependencies changed since the last sync (`/var/lib/logixa/db-synced`; delete that file to force a sync on the next deploy);
     - restarts the app on the new image, checks that the container runs exactly that image, and waits for `/api/health`. If either check fails within 90 s, the previous release is started again and the workflow fails;
     - records the commit and digests in `/var/lib/logixa/current-images` (`logixa-deploy status` shows them);
     - keeps the last 3 releases' images and deletes older ones (only Logixa images);
     - installs its own new version as `/usr/local/sbin/logixa-deploy`. Rollbacks don't touch it, so going back to an old commit never removes the pipeline's entry point.
   - if the server doesn't answer the GitHub machine (`connect to host … port 22: Connection timed out`), the same images are released from a second machine, then a third (`.github/scripts/release.sh`). Only if none of them gets through does the run fail: check that the server is up and that its firewall or fail2ban isn't blocking GitHub, then *Deploy* → *Run workflow*.
3. GitHub checks https://logixa.drawlead.com/api/health.

**How long it takes:** about 2 minutes for a normal change, about 40 seconds when the source was already built, and longer when `package-lock.json` or the Prisma schema changed (the dependencies are installed again).

**Which code is live?** The server: `logixa-deploy status` (commit and image digests). The Deploy run's summary lists the commit and digests released.

The app is unavailable for a few seconds while its container restarts. Deploys run one at a time (a push during a deploy waits).

**Rollback:** GitHub → Actions → *Rollback* → *Run workflow*, or on the server `logixa-deploy rollback`. It goes back one release; the database is not rolled back (syncs only add collections and indexes). To go back further, revert the commit on `main`.

### Release log

From before 2026-12-15, when a separate CI workflow tested every release.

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

**Switched off on 21 December 2026:** `/demo-old` leads to the home page. Its portal pages rely on the layout for the
sign-in check, which Next.js skips on a click from page to page, so they showed live data to anyone. The `app-old`
container may still run, but nothing outside the server reaches it. Before switching it on again (restore the rewrites
in `next.config.ts`), give every page on the `demo-old` branch its own `requirePortal(...)`, as on `main`.
The rest of this section describes how it worked.

The design before the December 2026 redesign stays available at https://logixa.drawlead.com/demo-old:

- Its code is the `demo-old` branch: the old `main` plus `basePath: "/demo-old"` (and a few links, forms and images that Next doesn't prefix by itself). It is never merged, so it has no pull request: CI runs on every push to `demo-old` (its own `ci.yml`; `main` has none) and publishes `logixa-app:<tree id>`.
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
./deploy/cron-call.sh reminders         # run a scheduled job now
./deploy/backup.sh                      # backup now
```

Deploying by hand (if GitHub Actions is unavailable): `logixa-deploy deploy <full commit id>` deploys a commit the pipeline has already fetched. Don't use `docker compose up --build` for releases: it would bypass the release tracking and rollback.

## Going live with real users

1. Configure SMTP and an SMS gateway in `.env` (see `.env.example`), set `SHOW_UNSENT_MESSAGES=false`, then `docker compose up -d --no-deps --force-recreate app`.
2. Remove the demo data: `docker compose down`, `docker volume rm logixa_mongodata logixa_uploads`, `docker compose up -d`, then create a Super Admin with `docker compose run --rm -e SUPER_ADMIN_PASSWORD='a-strong-password' migrate npm run admin:create -- --email you@company.com --name "Your Name"`.
3. Turn on *Require two-factor authentication for admins* in Admin → System settings.
