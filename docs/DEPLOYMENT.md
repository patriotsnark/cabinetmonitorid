# Deployment

The public website alone can live on GitHub Pages at no cost. See `GITHUB.md`, or `PANDUAN_GITHUB.md` in Bahasa Indonesia. The administration area, the API, and live updates to the Android app need a server, as described below.

## Option A. One computer or the office network

Follow the quick start in `README.md`. To open the site from phones on the same Wi-Fi, set `APP_BIND=0.0.0.0` in `.env`, restart, and use the computer's address, for example `http://192.168.1.20:8080`.

## Option B. Public site with HTTPS

1. Rent a small Linux server (2 GB memory is enough) and install Docker.
2. Point your domain to the server's address.
3. In `deploy/.env` set `DOMAIN=icpm.example.org`, `SECURE_COOKIES=true`, and `TRUST_PROXY=true`.
4. Run `docker compose --profile public up -d --build`. Caddy obtains the certificate by itself.
5. Create the first administrator as shown in `README.md`.

Keep `APP_BIND=127.0.0.1` on a public server, so all traffic passes through HTTPS.

## Without Docker

Needs Node 22 and PostgreSQL 14 or newer.

```bash
createdb icpm
cd web && npm ci && node ../shared/i18n/build.mjs && npm run build
cd ../server && npm ci --omit=dev
DATABASE_URL=postgres://user:pass@localhost:5432/icpm npm start
```

The database role must be allowed to create the `pg_trgm` extension. The first start creates the tables and loads the seed data. Later starts apply only new migrations.

## Settings

| Variable | Purpose | Default |
|---|---|---|
| `DATABASE_URL` | PostgreSQL connection | local `icpm` |
| `PORT`, `HOST` | Listening address | 8080, 0.0.0.0 |
| `SECURE_COOKIES` | Send the session cookie over HTTPS only | on in production |
| `TRUST_PROXY` | Trust the proxy's client address. Use only behind your own proxy | false |
| `ICPM_ADMIN_EMAIL`, `ICPM_ADMIN_PASSWORD` | Creates the first administrator when no account exists yet | empty |
| `SESSION_HOURS` | Session length | 12 |
| `MAX_UPLOAD_MB` | Largest document | 25 |
| `ANTHROPIC_API_KEY` | Turns on Claude for document analysis | empty |
| `ICPM_AI_MODEL` | Claude model | claude-opus-5-6 |

When the key is set, the text of analyzed documents is sent to Anthropic's API. Do not analyze confidential files unless your policy allows it.

## Backup and restore

Everything lives in PostgreSQL, including photos, the logo, and documents.

```bash
docker compose exec -T db pg_dump -U icpm -Fc icpm > icpm-$(date +%F).dump
docker compose exec -T db pg_restore -U icpm -d icpm --clean --if-exists < icpm-2026-12-23.dump
```

Run the backup daily and keep a copy elsewhere.

## Android

Install `ICPM-1.5.1.apk` on Android 8.0 or newer. Allow installation from the file manager when asked. The app opens with data bundled on 25 December 2026. Reports download straight from the public website, whose address is the `site` text in `android/res/values/values.xml`. New data reaches the app with a new APK.

To rebuild it, for example with another launcher icon:

```bash
export ANDROID_HOME=/path/to/android-sdk    # platforms;android-35 and build-tools;35.0.0
android/update-snapshot.sh https://icpm.example.org
android/build.sh own-logo.png               # PNG, needs Python with Pillow
```

Keep `android/signing/` private and backed up. Android accepts an update only when it is signed with the same key. Raise `CODE` in `build.sh` for each release.

Google Play needs a developer account, an app bundle, and a privacy statement. That is not part of this package.
