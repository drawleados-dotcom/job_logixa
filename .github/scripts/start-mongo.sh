#!/usr/bin/env bash
# Starts MongoDB 8 as a single-node replica set on 127.0.0.1:27017, like production (Prisma needs a
# replica set for transactions), and waits until it accepts writes. Used by the Deploy workflow:
# the `Checks` job (in a background step) and the `Smoke test and publish` job, which runs it while
# the release images are still downloading.
set -euo pipefail

docker run -d --name mongo -p 127.0.0.1:27017:27017 mongo:8 --replSet rs0 --bind_ip_all
for _ in $(seq 1 60); do
  if docker exec mongo mongosh --quiet --eval "try { rs.status() } catch (e) { rs.initiate({ _id: 'rs0', members: [{ _id: 0, host: '127.0.0.1:27017' }] }) }; quit(db.hello().isWritablePrimary ? 0 : 1)" > /dev/null 2>&1; then
    exit 0
  fi
  sleep 2
done
docker logs mongo
exit 1
