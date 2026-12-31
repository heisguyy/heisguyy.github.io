# Remark42 behind Caddy (see Caddyfile), started through start.sh so two copies never open the comments at once.
FROM caddy:2.10-alpine AS caddy

FROM ghcr.io/umputun/remark42:v1.19.0
COPY --from=caddy /usr/bin/caddy /tmp/caddy
# a plain copy drops the file's special permission, which some hosts refuse to run
RUN cat /tmp/caddy > /usr/local/bin/caddy && chmod +x /usr/local/bin/caddy && rm /tmp/caddy
COPY Caddyfile /srv/Caddyfile
COPY start.sh /srv/start.sh
RUN chmod +x /srv/start.sh
CMD ["/srv/start.sh", "/srv/remark42", "server"]
