# Comments server

Essays use [Remark42](https://remark42.com). Readers sign in by email, or just type a name (Remark42 calls that anonymous).

## On Brimble

Brimble builds the `Dockerfile`, so no plan with prebuilt Docker images is needed. It does need a paid plan with web services and persistent disks. `brimble.toml` in this folder sets the port, health check, disk, daily snapshots and the settings that are not secret.

1. **New project** with these files at its top level, type **Web Service**. Leave the root directory and the install, build and start commands empty. Brimble documents zip uploads for static sites only, so if it offers no Web Service for a zip, put these files in a private GitHub repo and deploy that.
2. **Add these environment variables** before the first deploy, which waits until all of them exist:
   - `REMARK_URL`: this server's own address, e.g. `https://name-comments.brimble.app`
   - `ALLOWED_HOSTS`: the site's address, e.g. `https://name.brimble.app`
   - `SECRET`: the output of `openssl rand -hex 32`. Changing it later signs everyone out.
   - `AUTH_EMAIL_FROM` and `SMTP_USERNAME`: the Gmail address that sends sign-in emails. Readers will see it.
   - `SMTP_PASSWORD`: a Gmail app password, not the normal one
3. **Approve the disk** if the deploy says "Needs approval", under Configuration, Config as code. Then check that Configuration shows a disk at `/srv/var`. Without it, every redeploy deletes all comments.
4. Open `REMARK_URL` followed by `/ping`. It should say `pong`.
5. Set `PUBLIC_REMARK_HOST` on the site's project to this server's address and redeploy the site.
6. Open an essay, sign in by email, open your profile and copy your user ID into `ADMIN_SHARED_ID`. Redeploy. You can now moderate.

Leave `ADMIN_PASSWD` unset. Ask Brimble support for the address range of their proxy and set it as `TRUSTED_PROXY`, so limits apply to each visitor instead of everyone at once.

If sign-in emails do not arrive, the host may block port 465. In `brimble.toml`, use `SMTP_PORT = "587"`, `SMTP_TLS = "false"` and `SMTP_STARTTLS = "true"`.

`start.sh` keeps deploys safe. Brimble's Pro plan briefly runs the old and new copies together, but Remark42's database can only be open in one. The old copy closes it before the new one starts, so comments drop out for a few seconds.

## Backups

Remark42 writes a backup to `/srv/var/backup` every day and keeps ten. They sit on the same disk as the comments, and so do Brimble's snapshots, so download a copy now and then.

## Changing the site's address

Threads are filed under each essay's full address. After a move, use Remark42's [URL migration](https://remark42.com/docs/manuals/url-migration/), or old comments will not show.
