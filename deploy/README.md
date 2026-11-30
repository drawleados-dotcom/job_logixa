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

A push to `main` runs `.github/workflows/deploy.yml`:

1. **CI**: lint, type-check, tests, production build and a smoke test of every page (`ci.yml`).
2. **Deploy**: GitHub Actions connects over SSH and runs `logixa-deploy deploy <commit>` on the server (`/usr/local/sbin/logixa-deploy`, installed from `deploy/ci-deploy.sh`), which
   - fetches that commit from GitHub with the job's short-lived read-only token, and refuses any commit that isn't on `main`;
   - builds `logixa-app:<commit>` and `logixa-tools:<commit>` (the running app is untouched until both are ready);
   - syncs the code and deploy files into `/opt/logixa` (never `.env`) and refreshes `/etc/cron.d/logixa`;
   - runs the `migrate` job (non-destructive collection/index sync);
   - restarts the app on the new image and waits for `/api/health`. If it isn't healthy within 90 s, the previous release is started again and the workflow fails;
   - keeps the last 3 releases' images and deletes older ones (only images it built);
   - installs its own new version as `/usr/local/sbin/logixa-deploy`. Rollbacks don't touch it, so going back to an old commit never removes the pipeline's entry point.
3. GitHub checks https://logixa.drawlead.com/api/health.

The app is unavailable for a few seconds while its container restarts. Deploys run one at a time (a push during a deploy waits).

**Rollback:** GitHub → Actions → *Rollback* → *Run workflow*, or on the server `logixa-deploy rollback`. It goes back one release; the database is not rolled back (syncs only add collections and indexes). To go back further, revert the commit on `main`.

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
