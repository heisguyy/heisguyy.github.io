# Comments server

Essays use [Remark42](https://remark42.com). Readers sign in by email, or just type a name (Remark42 calls that anonymous).

## On this computer

```bash
cp .env.example .env          # fill in SECRET, and remove the lines you leave empty
docker compose up -d
PUBLIC_REMARK_HOST=http://localhost:8088 npm run dev    # from the repo root
```

## On Brimble

1. **New project, source "Docker image":** `ghcr.io/umputun/remark42:v1.19.0`, port `8080`.
2. **Persistent disk mounted at `/srv/var`.** Do this before anyone comments. Without it, every redeploy deletes all comments. The Hacker plan suits this server: it stops the old copy before starting the new one, and Remark42's database can only be open in one copy at a time.
3. **Environment variables** from `.env.example`, with these for the live server:
   - `REMARK_URL`: this server's own address, e.g. `https://name-comments.brimble.app`
   - `ALLOWED_HOSTS`: the site's address
   - `TRUSTED_PROXY`: the address range of Brimble's proxy, so limits apply to each visitor instead of everyone at once. Ask Brimble support for it.
4. **Leave `ADMIN_PASSWD` unset.**
5. Set `PUBLIC_REMARK_HOST` on the site's project to this server's address and redeploy the site.
6. Open an essay, sign in by email, open your profile and copy your user ID into `ADMIN_SHARED_ID`. Redeploy. You can now moderate.

If sign-in emails do not arrive, the host may block port 465. Use `SMTP_PORT=587`, `SMTP_TLS=false` and `SMTP_STARTTLS=true`.

## Backups

Remark42 writes a backup to `/srv/var/backup` every day and keeps ten. They sit on the same disk as the comments, so also turn on daily volume snapshots in Brimble.

## Changing the site's address

Threads are filed under each essay's full address. After a move, use Remark42's [URL migration](https://remark42.com/docs/manuals/url-migration/), or old comments will not show.
