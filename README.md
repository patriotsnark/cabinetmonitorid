# Indonesia Cabinet Performance Monitor (ICPM)

An independent, bilingual platform that reads the record of the Kabinet Merah Putih through the 66 ministries and agencies its members run. It covers 2024, 2025, and 2026. One PostgreSQL database, one scoring engine, and one API serve the website, the reports, and the Android app.

*Panduan dalam Bahasa Indonesia: [docs/PANDUAN_GITHUB.md](docs/PANDUAN_GITHUB.md)*

ICPM is an independent analytical platform, not a government site or campaign tool. Scores draw on public sources and describe institutions, not individuals.

## Two ways to run it

| | GitHub Pages | Your own server |
|---|---|---|
| Public website in two languages, all years, profiles, comparison, methodology | Yes | Yes |
| PDF, Excel, and CSV reports | Yes, built in advance | Yes, on demand |
| Administration: photos, evidence, imports, approvals, audit trail | No | Yes |
| API and live updates to the Android app | No | Yes |
| Cost | Free for a public repository | A small server |

**GitHub Pages.** Push this repository, open **Settings > Pages**, and set **Source** to **GitHub Actions**. The workflow in `.github/workflows/pages.yml` builds the site and puts it online after every push to `main`. Details: [docs/GITHUB.md](docs/GITHUB.md).

**Your own server.** You need Docker.

```bash
cd deploy
cp .env.example .env          # fill in POSTGRES_PASSWORD
docker compose up -d --build
docker compose exec app node src/cli.js create-admin you@example.org "Your Name" admin
```

Open http://localhost:8080. The last command prints a one-time password for http://localhost:8080/admin. Create at least two more accounts under Settings, one analyst and one verifier. `render.yaml` describes the same setup for render.com.

## What is in the box

| Folder | Content |
|---|---|
| `server/` | API, scoring engine, imports, reports, document analysis, database schema, seed data |
| `web/` | Public website and administration dashboard (React) |
| `android/` | Native Android app, no third-party libraries |
| `shared/i18n/` | One dictionary for the website, reports, and app. Edit `source.txt`, then run `node shared/i18n/build.mjs` |
| `scripts/` | Builds the plain-file website for GitHub Pages |
| `deploy/`, `render.yaml` | Docker, HTTPS proxy, and environment templates |
| `e2e/` | Browser and Android tests |
| `docs/` | Guides, methodology, data status, API, and test report |

## Read first

1. [docs/DATA_STATUS.md](docs/DATA_STATUS.md) explains where every figure comes from and what nobody has checked yet.
2. [docs/METHODOLOGY.md](docs/METHODOLOGY.md) records the exact calculation.
3. [docs/PANDUAN_ADMIN.md](docs/PANDUAN_ADMIN.md) is the administrator guide in Bahasa Indonesia. [docs/ADMIN_GUIDE.md](docs/ADMIN_GUIDE.md) is the English version.

## Rights

This repository has no license file yet, so others may read the code but not reuse it. Add a `LICENSE` if you want to allow that. Institution logos belong to their institutions and come from Wikimedia Commons. Credits are in `server/data/emblems/credits.json`.
