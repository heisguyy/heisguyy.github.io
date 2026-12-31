# Comments server

Essays use [Remark42](https://remark42.com). Readers sign in by email, or just type a name (Remark42 calls that anonymous).

Remark42's own box is an iframe, and Brimble stops its free addresses from being shown in one. So the essay page draws the comments itself (`src/components/Comments.jsx`) and talks to this server directly. `Caddyfile` adds one address, `/session`, which gives the site the token it needs to post.

## On Brimble

Brimble builds the `Dockerfile`, so no plan with prebuilt Docker images is needed. It does need a paid plan with web services and persistent disks. `brimble.toml` in this folder sets the port, health check, disk, daily snapshots and the settings that are not secret.

1. **New project from this repo**, separate from the site: branch `redesign`, type **Web Service**, root directory `remark42-comments`. Leave the install, build and start commands empty.
2. **Add these environment variables** before the first deploy, which waits until all of them exist:
   - `REMARK_URL`: this server's own address, e.g. `https://name-comments.brimble.app`
   - `ALLOWED_HOSTS`: the site's address, e.g. `https://name.brimble.app`. One address, exactly, with no slash at the end. Commenting fails if it is wrong.
   - `SECRET`: the output of `openssl rand -hex 32`. Changing it later signs everyone out.
   - `AUTH_EMAIL_FROM` and `SMTP_USERNAME`: the Gmail address that sends sign-in emails. Readers will see it.
   - `SMTP_PASSWORD`: a Gmail app password, not the normal one
3. **Approve the disk** if the deploy says "Needs approval", under Configuration, Config as code. Then check that Configuration shows a disk at `/srv/var`. Without it, every redeploy deletes all comments.
4. Open `REMARK_URL` followed by `/ping`. It should say `pong`.
5. Set `PUBLIC_REMARK_HOST` on the site's project to this server's address and redeploy the site.
6. Open an essay, sign in by email with a comment, open "Your ID" above the comment box and copy it into `ADMIN_SHARED_ID`. Redeploy, sign out and sign in again. You can now approve and delete comments. Comments with links wait for your approval.

Leave `ADMIN_PASSWD` unset. Ask Brimble support for the address range of their proxy and set it as `TRUSTED_PROXY`, so limits apply to each visitor instead of everyone at once.

Brimble blocks outgoing mail on port 465, so `brimble.toml` uses Gmail on port 587. If sign-in emails stop with a 504, check that port from the server: `nc -z -w 5 smtp.gmail.com 587 && echo open`.

`start.sh` keeps deploys safe. Brimble's Pro plan briefly runs the old and new copies together, but Remark42's database can only be open in one. The old copy closes it before the new one starts, so comments drop out for a few seconds.

## Backups

Remark42 writes a backup to `/srv/var/backup` every day and keeps ten. They sit on the same disk as the comments, and so do Brimble's snapshots, so download a copy now and then.

## Changing the site's address

Threads are filed under each essay's full address. After a move, use Remark42's [URL migration](https://remark42.com/docs/manuals/url-migration/), or old comments will not show. Update `ALLOWED_HOSTS` too. The site and this server must share a domain (`a.example.com` and `b.example.com`), or browsers will not keep readers signed in.
