# Installing Sunfleck

Sunfleck runs as two containers from one Docker image: the app, and a worker for background
jobs (reminders, weather updates, the daily recalculation of due dates). Everything it stores, the
database and plant photos, is in one volume. It runs fine on a Raspberry Pi 4 or 5.

- [What you need](#what-you-need)
- [Install](#install)
- [Reach it from your phone (HTTPS)](#reach-it-from-your-phone-https)
- [Email](#email)
- [Notifications and plugins](#notifications-and-plugins)
- [Backups](#backups)
- [Upgrading](#upgrading)
- [PostgreSQL and Redis (optional)](#postgresql-and-redis-optional)
- [All settings](#all-settings)
- [Troubleshooting](#troubleshooting)

## What you need

- A computer that's always on: a home server, a NAS, a Raspberry Pi (64-bit OS), or a small
  cloud server. The images are for `linux/amd64` and `linux/arm64`.
- [Docker](https://docs.docker.com/engine/install/) with the Compose plugin
  (`docker compose version` should work).
- For using it on your phone, and installing it as an app: an address with **HTTPS**. Sunfleck
  can come with it, for a domain of your own, or use Tailscale without one (see
  [below](#reach-it-from-your-phone-https)).

## Install

1. Make a folder for Sunfleck and download the Compose file and the example settings:

   ```bash
   mkdir sunfleck && cd sunfleck
   curl -fsSLO https://raw.githubusercontent.com/mazelado/sunfleck/main/docker/compose.yaml
   curl -fsSL https://raw.githubusercontent.com/mazelado/sunfleck/main/docker/env.example -o .env
   ```

2. Edit `.env`. At least:
   - `SUNFLECK_PUBLIC_URL`: the address you'll open Sunfleck at, e.g.
     `https://plants.example.com`. Just trying it on this computer? Leave it; `localhost`
     always works.

3. Start it:

   ```bash
   docker compose up -d
   ```

   On its first start, Sunfleck makes its secret key and keeps it in the data volume. A backup
   of the volume then holds the key too: to keep it apart, see
   [Keeping the keys out of backups](#keeping-the-keys-out-of-backups).

4. Open <http://localhost:8000> (or your address). The first visit shows the **setup page**:
   create your account, which becomes the household's Admin. Then invite the others from
   **Settings → Household** (the gear at the top).

`docker compose ps` shows whether it's running and healthy, and `docker compose logs -f`
follows what it's doing (Ctrl+C stops following, not Sunfleck).

## Reach it from your phone (HTTPS)

Sunfleck listens on port 8000 without HTTPS, reachable only from the computer it runs on.
Phones on your home network can open `http://<your-computer>:8000` once you set
`SUNFLECK_LISTEN_ADDRESS=0.0.0.0` in `.env` (and that address as `SUNFLECK_PUBLIC_URL`, or,
next to another one, in `ALLOWED_HOSTS` and `CSRF_TRUSTED_ORIGINS`), but browsers only let you
install it as an app over HTTPS, and it should never be reachable from the internet without it.
Three ways to give it HTTPS, easiest first:

- [**HTTPS included**](#with-your-own-domain-https-included), with a domain of your own;
- [**Tailscale**](#only-your-own-devices-tailscale), without a domain, for your own devices;
- [**your own reverse proxy**](#your-own-reverse-proxy), if you have one already.

### With your own domain: HTTPS included

A second Compose file adds [Caddy](https://caddyserver.com/) in front of Sunfleck. Caddy gets a
certificate for your domain and renews it, with nothing to set up. You need a domain (or a
subdomain) that points at this computer, and ports 80 and 443 that reach it from the internet
(on a home network, forwarded by your router).

1. In the folder with `compose.yaml`, download the second file:

   ```bash
   curl -fsSLO https://raw.githubusercontent.com/mazelado/sunfleck/main/docker/compose.https.yaml
   ```

2. In `.env`, set your address, and have Compose use both files:

   ```
   SUNFLECK_PUBLIC_URL=https://plants.example.com
   COMPOSE_FILE=compose.yaml:compose.https.yaml
   ```

3. Start it again: `docker compose up -d`. The first visit to your address can take a few
   seconds while the certificate is made. `docker compose logs caddy` shows what it's doing.

Sunfleck is told it's behind Caddy (`SUNFLECK_BEHIND_PROXY`), so leave that out of `.env`. The
other commands in this guide work as they are, as Compose reads `COMPOSE_FILE` from `.env`.

### Only your own devices: Tailscale

[Tailscale](https://tailscale.com/) connects your devices to each other, wherever they are,
and gives your server an HTTPS address that only they can reach. No domain and no open ports
are needed.

1. Install Tailscale on the server and on your phone, signed in to the same account. In
   Tailscale's admin console, turn on MagicDNS and HTTPS certificates (under **DNS**).
2. On the server, have it serve Sunfleck over HTTPS:

   ```bash
   sudo tailscale serve --bg 8000
   ```

   It prints the address, such as `https://myserver.example-tailnet.ts.net`.
3. Put that address in `.env` as in [your own reverse proxy](#your-own-reverse-proxy) below,
   with `SUNFLECK_BEHIND_PROXY=true`, and run `docker compose up -d`.

### Your own reverse proxy

A **reverse proxy** in front of Sunfleck provides HTTPS. Then set, in `.env` (with your own
address):

```
SUNFLECK_PUBLIC_URL=https://plants.example.com
SUNFLECK_BEHIND_PROXY=true
```

and run `docker compose up -d` again.

**Caddy** gets certificates automatically. A `Caddyfile`:

```
plants.example.com {
	request_body {
		max_size 25MB  # photos can be up to 20 MB
	}
	reverse_proxy localhost:8000
}
```

**Nginx** (with your own certificates):

```nginx
server {
    listen 443 ssl;
    server_name plants.example.com;
    # ssl_certificate ...; ssl_certificate_key ...;
    client_max_body_size 25m;  # photos can be up to 20 MB

    location / {
        proxy_pass http://localhost:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        # The visitor's own address, replacing any they sent: limits on failed sign-ins
        # count each person by it.
        proxy_set_header X-Forwarded-For $remote_addr;
    }
}
```

**Nginx Proxy Manager, Traefik** and the like work the same way: forward to port 8000, keep
the `Host` header, set `X-Forwarded-For` to the visitor's address, and allow uploads of at
least 25 MB. With the proxy in its own container, leave `SUNFLECK_LISTEN_ADDRESS` as it is and
have the proxy reach Sunfleck over a shared Docker network (`http://sunfleck:8000`).

**Links that work without signing in, and your logs.** A plant sitter's link
(`/sit/…`, and its requests to `/api/v1/sit/…`) and the calendar address
(`/api/v1/calendar/….ics`) work without an account, so the secret part is in the address
itself. Anyone who can read a log of those addresses can open them while they work. Your
proxy's access log usually has them (Nginx keeps one by default; Caddy only with a `log`
directive), and so does Sunfleck's own when `SUNFLECK_ACCESS_LOG` is on. Keep those logs as
private as your backups, or turn the proxy's access log off for addresses starting with
`/sit/`, `/api/v1/sit/` and `/api/v1/calendar/`. Ending a sitter's link, or **New address** for
the calendar in **Settings → Notifications**, stops an old one from working.

### Installing it on your phone

Open Sunfleck in your phone's browser, then choose **Install app** in the account menu
(Android, and Chrome or Edge on a computer), or **Share → Add to Home Screen** in Safari on an
iPhone or iPad. It then opens like an app, from its own icon. (Your data always comes from
the server, so it needs a connection to it.)

## Email

Without email, Sunfleck doesn't send emails, and Admins copy invitation and password-reset
links from the app instead. The log only notes that an email wasn't sent, without the link in
it, since those links sign people in. To send them, set in `.env`:

```
EMAIL_URL=smtp+tls://user:password@mail.example.com:587
EMAIL_FROM=Sunfleck <plants@example.com>
```

Use `smtp+tls://` for port 587 (STARTTLS), `smtps://` for port 465, and `smtp://` without
encryption. Special characters in the user name or password must be URL-encoded (`@` is
`%40`).

## Notifications and plugins

- **Notifications** (a daily digest of what needs care, an evening reminder, frost warnings)
  are set up by each person under **Settings → Notifications**. They go through
  [Apprise](https://github.com/caronc/apprise/wiki), which supports ntfy, Telegram, email,
  Discord, Signal, Gotify and about 100 more. The worker container sends them.
  - **Web Push**, notifications from Sunfleck itself, needs Sunfleck reached over **HTTPS**
    (see above): browsers only allow it on secure sites. Set `SUNFLECK_PUBLIC_URL` to that
    https address, which push services are given as the contact for your server. The keys
    are made the first time someone turns it on. On iPhone and iPad it works in the app added
    to the Home Screen (iOS 16.4 or later). Pushes only go to the push services browsers use:
    Google's (Chrome, Edge, Samsung Internet, Opera), Mozilla's (Firefox), Apple's (Safari)
    and Microsoft's (Windows). If a browser's device is refused with "isn't a known push
    service", add its push service's host to `SUNFLECK_PUSH_HOSTS` (and please open an issue
    so it can be added for everyone).
- **Plugins** are turned on by an Admin under **Plugins**. They're off by default, since they
  send data to outside services; the page says exactly what each sends.
  - **Weather (Open-Meteo)**: each site's weather on Today, frost warnings and frost dates,
    and outdoor watering that follows the rain and heat. Free, no account needed. It reaches
    `api.open-meteo.com` and `archive-api.open-meteo.com`.
  - **Plant identification (Pl@ntNet)**: identify a plant from a photo when adding it. Needs
    a free API key from [my.plantnet.org](https://my.plantnet.org) (500 identifications a day).
  - **AI (OpenAI-compatible)** and **AI (Claude)**: suggestions from an AI model, only when
    someone asks. Claude needs an API key from
    [console.anthropic.com](https://console.anthropic.com), billed per use, and reaches
    `api.anthropic.com`.
  - **Home Assistant**: soil moisture, light, temperature and humidity for plants, from the
    sensors in your Home Assistant. Needs its address and a long-lived access token; it
    reaches only that server. See its [setup guide](../plugins/homeassistant/README.md).
  - **Other plugins** are installed into the image: see
    [Installing a plugin](plugins.md#5-installing).

## Backups

Two ways, best used together:

- **An export**, from **Settings → Export and import** (Admins): a ZIP file with the
  household's places, plants, photos and care history. It can be imported into a new
  Sunfleck, e.g. on another server. It leaves out passwords and secrets (notification
  addresses, API keys). For very large households, use the command instead, and copy the file
  out of the volume:

  ```bash
  docker compose run --rm sunfleck manage export_household /data/export.zip
  docker compose cp sunfleck:/data/export.zip .
  ```
- **The whole volume**, with everything including accounts. Stop Sunfleck first, so the
  database is copied in a consistent state:

  ```bash
  docker compose stop
  docker run --rm -v sunfleck_sunfleck-data:/data -v "$PWD":/backup alpine \
      tar czf /backup/sunfleck-$(date +%F).tar.gz -C /data .
  docker compose start
  ```

  The volume's name starts with the folder name (`sunfleck_` above): `docker volume ls` shows
  it. To restore, stop Sunfleck and unpack the archive into the volume the same way
  (`tar xzf` instead of `tar czf`).

  Unless you [keep the keys apart](#keeping-the-keys-out-of-backups), the volume holds
  Sunfleck's secret key, which can decrypt the stored secrets (notification addresses, API
  keys). Keep such a backup as private as the server itself.

### Keeping the keys out of backups

When `SECRET_KEY` isn't set in `.env`, Sunfleck makes one on its first start and keeps it in
the volume, in a file called `secret_key`, also on a USB drive formatted exFAT or FAT32. Without `SUNFLECK_ENCRYPTION_KEY`, the stored
secrets are encrypted with a key made from it. So anyone with a backup of the volume can read
them. To keep the keys in `.env` instead, outside the volume:

1. Show the key, and put it in `.env`: remove the `#` before `SECRET_KEY=` and put the key
   after it:

   ```bash
   docker compose exec sunfleck cat /data/secret_key
   ```

   Then delete the file, and start Sunfleck again, in that order (without the file and
   without `SECRET_KEY`, a new key would be made):

   ```bash
   docker compose exec sunfleck rm /data/secret_key
   docker compose up -d
   ```

2. Optionally, also give the stored secrets a key of their own, so `SECRET_KEY` can change
   later without losing them: follow [Replacing the encryption key](#replacing-the-encryption-key).

Keep `.env` as safe as the backups: without the key, stored secrets can't be read (everything
else can, and the secrets can be entered again). Once `SECRET_KEY` is set, don't change or
remove it: signed-in people would be signed out, and secrets encrypted with it lost.

## Upgrading

```bash
docker compose pull
docker compose up -d
```

Database changes are applied automatically when it starts. Make a backup first, and read the
[release notes](https://github.com/mazelado/sunfleck/releases). The Compose file uses the
latest release; to stay on a version, set it in `.env`: `SUNFLECK_VERSION=1` gets every 1.x
release (compatible ones, [as promised](stability.md)) but not 2.0, and `SUNFLECK_VERSION=1.0`
only 1.0's bug fixes.

You can upgrade from any earlier release with the same major version in one step, e.g. from
0.1 straight to 1.4. Going back to an older version isn't supported: restore the backup
instead. What stays the same between versions is in [stability.md](stability.md).

To check which version is running, open **About Sunfleck** in the account menu. (The health
check at `/api/v1/health` only says which version to people signed in, and to the server
itself, so strangers can't tell which known problems apply.)

## PostgreSQL and Redis (optional)

SQLite, built in, is plenty for a household. To use **PostgreSQL** instead, set
`DATABASE_URL=postgres://user:password@host:5432/sunfleck`. To use **Redis** for the
background job queue (instead of a file in the volume), set
`HUEY_REDIS_URL=redis://host:6379/0`. Changing the database starts empty: use an export to
move your data.

## Replacing the encryption key

Setting `SUNFLECK_ENCRYPTION_KEY` on a Sunfleck that ran without it is safe: secrets stored
before stay readable, as long as `SECRET_KEY` doesn't change. To move them to the new key (and
to replace a key later):

1. Make a new key with `docker compose run --rm sunfleck manage encryption_key`, and put it
   first in `SUNFLECK_ENCRYPTION_KEY`, keeping any old key after a comma. Run
   `docker compose up -d`.
2. Encrypt every stored secret again with the new key:

   ```bash
   docker compose run --rm sunfleck manage reencrypt_secrets
   ```

3. Remove the old key from `SUNFLECK_ENCRYPTION_KEY` and run `docker compose up -d`. From now
   on, `SECRET_KEY` can change without losing secrets.

Secrets the command can't read (from a key that's already gone) are listed and left as they
are: enter those notification addresses and API keys again in the app.

## All settings

Set in `.env`; run `docker compose up -d` after changing them. The
[example settings](../docker/env.example) list every one, ready to use: remove the `#` before
a line, and change the value.

| Setting | Default | What it does |
|---|---|---|
| `SECRET_KEY` | *(made on the first start)* | Signs sessions and links. Kept in the volume unless set ([keeping it out of backups](#keeping-the-keys-out-of-backups)). Once set, don't change it |
| `SUNFLECK_ENCRYPTION_KEY` | *(made from `SECRET_KEY`)* | Encrypts stored secrets. Several, comma-separated, to replace a key: the first encrypts, all decrypt ([replacing a key](#replacing-the-encryption-key)) |
| `SUNFLECK_PUBLIC_URL` | *(none)* | The address you open Sunfleck at. It's accepted and trusted for signing in, and notifications, calendar entries, QR labels and NFC tags link to it |
| `ALLOWED_HOSTS` | `localhost` and `SUNFLECK_PUBLIC_URL`'s | More host names you reach Sunfleck at, comma-separated |
| `CSRF_TRUSTED_ORIGINS` | `SUNFLECK_PUBLIC_URL`'s | Those addresses with `http://` or `https://`, needed for signing in through them |
| `SUNFLECK_LISTEN_ADDRESS` | `127.0.0.1` | Who can reach port 8000: only this computer, or `0.0.0.0` for every network it's on. Read by Compose |
| `COMPOSE_FILE` | `compose.yaml` | The Compose files to use: `compose.yaml:compose.https.yaml` for [HTTPS included](#with-your-own-domain-https-included). Read by Compose |
| `SUNFLECK_BEHIND_PROXY` | `false` | `true` behind a reverse proxy with HTTPS. Cookies are then only sent over HTTPS, so plain `http://` addresses can't be used to sign in |
| `TIME_ZONE` | the first place's | The time zone for plants without a place in a household that has no place yet. Each place has its own, from the browser that made it, and a plant without a place uses its household's first place's. Set it only when the server's first place's is wrong for a household without places |
| `EMAIL_URL`, `EMAIL_FROM` | *(log only)* | Sending emails ([above](#email)) |
| `DATABASE_URL` | SQLite in the volume | PostgreSQL ([above](#postgresql-and-redis-optional)) |
| `HUEY_REDIS_URL` | *(file in the volume)* | Redis for the job queue |
| `SUNFLECK_VERSION` | `latest` | The release to run: `2` for every compatible 2.x release, `2.5` for 2.5's bug fixes only ([upgrading](#upgrading)). Read by Compose |
| `LOG_LEVEL` | `INFO` | How much to log: `DEBUG`, `INFO`, `WARNING`, `ERROR` |
| `SUNFLECK_ACCESS_LOG` | `false` | `true` logs every request the web server answers, for tracking down a problem. The log then has plant sitter and calendar addresses in it ([above](#reach-it-from-your-phone-https)) |
| `SUNFLECK_PUSH_HOSTS` | *(none)* | More push services Web Push may send to, comma-separated ([above](#notifications-and-plugins)) |
| `WEB_CONCURRENCY`, `WEB_THREADS` | `2`, `4` | Web server processes, and requests each answers at once. More threads let more slow requests (AI answers) wait without holding up the app; more processes use more memory |
| `WEB_TIMEOUT` | `250` | Seconds a web server process may stop answering before it's restarted. Long enough for an AI model that has to load first |

## Troubleshooting

- **"/data/secret_key is empty"** when starting: the file with Sunfleck's key was emptied. If
  you have the key (in a backup, or in `.env` elsewhere), set it as `SECRET_KEY`; otherwise
  delete the file to have a new key made. With a new key, everyone signs in again, and
  notification addresses and API keys must be entered again unless `SUNFLECK_ENCRYPTION_KEY`
  is set.
- **"dependency failed to start: container … is unhealthy"**: the app stopped while starting.
  `docker compose logs sunfleck` says why, for example a setting that's wrong or a data folder
  that isn't writable (see below).
- **"Bad Request (400)"**: the address you use isn't `SUNFLECK_PUBLIC_URL`'s, or in
  `ALLOWED_HOSTS`.
- **"Request Entity Too Large" (413)**: the reverse proxy, or Sunfleck, refuses anything over
  25 MB. Photos are up to 20 MB. To import an export larger than the proxy allows, use the
  `import_household` command.
- **"CSRF verification failed" or signing in fails**: set the address you use, with
  `https://`, as `SUNFLECK_PUBLIC_URL` (or, for a second address, add it to
  `CSRF_TRUSTED_ORIGINS`); behind a reverse proxy, also set `SUNFLECK_BEHIND_PROXY=true`.
- **"Sunfleck can't be reached"** in the installed app: the server isn't running (a reverse
  proxy in front of it then answers 502, 503 or 504, which counts the same) or the phone has no
  connection, and nothing was saved on that phone to show instead (otherwise the app
  opens with what it last loaded, under "Offline · last updated at…"). `docker compose ps`
  shows whether it's up. The app tries again by itself when the phone's network comes back,
  and with **Try again**.
- **No reminders arrive**: check the worker is running and healthy (`docker compose ps`), then
  use **Send a test** on the Notifications page, which shows the error if sending fails. The
  worker is "unhealthy" when it hasn't finished a job for 30 minutes (it runs one at least
  every 15); `docker compose logs worker` usually says why.
- **"…isn't writable by user ID 1000"**: Sunfleck runs as user 1000, and something in its data
  belongs to another user, usually because a command was run as root. Give it back with:

  ```bash
  docker compose run --rm -u root --cap-add CHOWN --cap-add DAC_READ_SEARCH \
    --entrypoint chown sunfleck -R 1000:999 /data
  ```

  When using a folder instead of the volume, run `sudo chown -R 1000:999 <folder>`. The
  message shows the exact command. (Sunfleck's containers have none of Linux's special
  rights, so even root needs these two to change owners and open every folder.)
- **The first account's password is forgotten** and email isn't set up: other Admins can't
  make a reset link for that account, so set a new password on the server with
  `docker compose run --rm sunfleck manage changepassword <email>`.
- **Stored secrets can't be read** after changing `SECRET_KEY`: if you still have the old
  `SECRET_KEY`, put it back, then follow [Replacing the encryption key](#replacing-the-encryption-key)
  before changing it again. Otherwise set `SUNFLECK_ENCRYPTION_KEY` (and keep it), then enter
  notification addresses and API keys again.
- Anything else: `docker compose logs` usually says what's wrong. Please
  [open an issue](https://github.com/mazelado/sunfleck/issues) if it doesn't.
