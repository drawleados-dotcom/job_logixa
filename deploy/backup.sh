#!/bin/sh
# Nightly backup of the Logixa database and uploaded files. Keeps 14 days.
# Restore the database:  gunzip -c FILE.archive.gz | docker compose -f /opt/logixa/docker-compose.yml exec -T mongo mongorestore --archive --drop
# Restore uploads:       docker run --rm -v logixa_uploads:/data -v /var/backups/logixa:/b alpine tar -xzf /b/FILE-uploads.tar.gz -C /data
set -eu
DEST=/var/backups/logixa
STAMP=$(date +%Y-%m-%d_%H%M)
mkdir -p "$DEST"
cd /opt/logixa
docker compose exec -T mongo mongodump --quiet --db logixa --archive | gzip > "$DEST/logixa-$STAMP.archive.gz"
docker run --rm -v logixa_uploads:/data:ro -v "$DEST":/b alpine tar -czf "/b/logixa-$STAMP-uploads.tar.gz" -C /data .
find "$DEST" -name 'logixa-*' -mtime +14 -delete
echo "backup ok: $DEST/logixa-$STAMP"
