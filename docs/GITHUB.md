# Publishing on GitHub

## Put the website online

1. Create an empty repository on github.com. Choose **Public** if you use a free account, because free accounts publish Pages from public repositories only.
2. From this folder, run:

```bash
git init -b main
git add .
git commit -m "ICPM 1.4.0"
git remote add origin https://github.com/YOUR-NAME/icpm.git
git push -u origin main
```

3. Open **Settings > Pages** in the repository. Under **Source**, choose **GitHub Actions**.
4. Open **Actions > Publish website** and select **Run workflow**. The build takes about five minutes. The address appears at the end, usually `https://YOUR-NAME.github.io/icpm/`.

Later pushes to `main` update the site by themselves.

## What the site contains

The workflow starts a temporary database, loads the data, and writes every page of data and every report as a plain file. Nothing needs to run afterwards. The result is about 160 MB, most of it PDF reports for 123 officials, three years, and two languages. To leave the reports out, change the build step to `bash scripts/build-pages.sh --no-reports`. The report links then stop working.

To change data on this site, edit the files in `server/data/` and push. The administration area is not part of it.

## Your own domain

The site uses relative addresses, so it runs on any domain without code changes.

**GitHub Pages.** Enter the domain under **Settings > Pages > Custom domain** and save it first. Then, at your DNS provider, point the apex to `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, and `185.199.111.153` with four A records, and `www` to `YOUR-NAME.github.io` with a CNAME record. Select **Enforce HTTPS** once it becomes available, which can take 24 hours. No `CNAME` file is needed.

**Cloudflare Pages.** Create an API token with the **Cloudflare Pages: Edit** permission. In the repository, open **Settings > Secrets and variables > Actions** and add the secrets `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` and the variable `CLOUDFLARE_PROJECT`. Run **Actions > Publish to Cloudflare**, then add the domain under **Custom domains** in the project. Uploading by hand in the browser is limited to 1,000 files, and this site has about 1,550.

## Run the complete platform

The administration area, the API, and live updates to the Android app need a server and a database. Use Docker on any machine (`DEPLOYMENT.md`), or connect this repository to render.com and choose **New > Blueprint**, which reads `render.yaml`. Fill in `ICPM_ADMIN_EMAIL` and `ICPM_ADMIN_PASSWORD` when asked, then change the password at first sign in.

## Never commit

- `android/signing/`. Anyone with that key can publish an update that phones accept as yours.
- `deploy/.env` and any API key.

`.gitignore` already excludes both.
