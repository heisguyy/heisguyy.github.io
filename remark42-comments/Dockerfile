# Remark42, started through start.sh so two copies never open the comments at once.
FROM ghcr.io/umputun/remark42:v1.19.0
COPY start.sh /srv/start.sh
RUN chmod +x /srv/start.sh
CMD ["/srv/start.sh", "/srv/remark42", "server"]
