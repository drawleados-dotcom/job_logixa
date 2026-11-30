# Deploying Logixa to the VPS (logixa.drawlead.com)

The server (Ubuntu 24.04) also hosts other sites, so Logixa is fully self-contained:

| Piece | Where |
|---|---|
| Code + `.env` (root-only, secrets generated on the server) | `/opt/logixa` |
| Containers (`docker compose`, project `logixa`) | `logixa-mongo-1` (replica set, not published), `logixa-app-1` on `127.0.0.1:3100`, one-off `migrate` |
| Data | Docker volumes `logixa_mongodata`, `logixa_uploads` |
| nginx site + Let's Encrypt | `/etc/nginx/sites-available/logixa.drawlead.com` (from `nginx-logixa.conf`). `auto-cert.sh` (cron `/etc/cron.d/logixa-cert`, every 5 min, log `/var/log/logixa-cert.log`) runs `certbot --nginx` once DNS points only at this server, then removes itself |
| Scheduled jobs | `/etc/cron.d/logixa` (from `logixa.cron`): reminders every 15 min, retention 02:30, backup 03:15 |
| Backups | `/var/backups/logixa` (database archive + uploads, 14 days) |

It does not use the server's own MongoDB (port 27017) or the other apps' ports.

## Update to a new version

From a machine with the repo and SSH access:

```bash
git -c core.autocrlf=false archive --format=tar.gz HEAD | ssh root@76.13.189.72 'tar -xz -C /opt/logixa'
ssh root@76.13.189.72 'cd /opt/logixa && docker compose up -d --build'
```

`up` rebuilds the images, runs the `migrate` job (non-destructive index/collection sync), then restarts the app. `.env` and the data volumes are untouched.

## Useful commands (on the server)

```bash
cd /opt/logixa
docker compose ps                       # status
docker compose logs -f app              # app logs
docker compose run --rm seed            # demo data (refuses on a non-empty database)
./deploy/cron-call.sh retention         # run a scheduled job now
./deploy/backup.sh                      # backup now
```

## Going live with real users

1. Configure SMTP and an SMS gateway in `.env` (see `.env.example`), then set `SHOW_UNSENT_MESSAGES=false`.
2. Remove the demo data: `docker compose down`, `docker volume rm logixa_mongodata logixa_uploads`, `docker compose up -d`, then create a Super Admin with `docker compose run --rm -e SUPER_ADMIN_PASSWORD='a-strong-password' migrate npm run admin:create -- --email you@company.com --name "Your Name"`.
3. Turn on *Require two-factor authentication for admins* in Admin → System settings.
