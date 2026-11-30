#!/bin/sh
# Requests the Let's Encrypt certificate for Logixa as soon as DNS points only at this server,
# then removes its own cron entry. Installed as /etc/cron.d/logixa-cert (every 5 minutes).
set -eu
DOMAIN=logixa.drawlead.com
IPV4=76.13.189.72
IPV6=2a02:4780:5e:4af7::1
A=$(dig +short A "$DOMAIN" @8.8.8.8 | sort | tr '\n' ' ')
AAAA=$(dig +short AAAA "$DOMAIN" @8.8.8.8 | sort | tr '\n' ' ')
if [ "$A" != "$IPV4 " ]; then echo "$(date -Is) waiting for DNS: A=${A:-none}"; exit 0; fi
# Let's Encrypt prefers IPv6, so AAAA records must be removed (or point here) first.
if [ -n "$AAAA" ] && [ "$AAAA" != "$IPV6 " ]; then echo "$(date -Is) waiting for DNS: remove AAAA records ($AAAA)"; exit 0; fi
certbot --nginx -d "$DOMAIN" --redirect --non-interactive --agree-tos --keep-until-expiring
rm -f /etc/cron.d/logixa-cert
echo "$(date -Is) certificate installed for $DOMAIN"
