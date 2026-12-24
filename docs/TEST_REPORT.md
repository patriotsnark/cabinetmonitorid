# Test report

Run on 23 December 2026 with Node 22.24, PostgreSQL 16.16, Chrome, and an Android 9 (API 28) emulator.

| Suite | Checks | Passed |
|---|---:|---:|
| Scoring, text handling, and API (`server/test`) | 59 | 59 |
| Website and administration in a real browser (`e2e/run.py`) | 31 | 31 |
| Android app 1.4.0, confirmed by hand from screenshots: update over 1.3.0, offline start, switching to 2026, directory, profile, methodology, no crashes. Server connection and offline reuse were last checked in 1.2.0 | 7 | 7 |
| GitHub Pages build from a fresh clone, then every page, the year switch, and the report links opened under a subfolder in a browser | 1 | 1 |
| Upgrade of a 1.3.0 database to 1.4.0, run twice, identical to a new installation | 1 | 1 |
| Clean production install from the package, without Docker | 1 | 1 |
| `npm audit` on server and web dependencies | 2 | 2, no known vulnerabilities |

## What was covered

- **Scoring**: weights, every classification boundary, 100,001 consecutive scores with no gap between bands, hand-calculated totals, missing evidence, the coverage and tenure rules.
- **Languages**: identical keys and placeholders, identical figures in both languages, language memory, English and Indonesian reports with the same scores.
- **Public indicators**: one institution recalculated by hand for 2024 and one for 2025, the year shown on each figure, both ceilings, thresholds that never reward a worse figure, the same score for every official of an institution, stand-in institutions and late starters named, the switch that hides them all.
- **Logos**: 66 institutions, each with its credit and source.
- **Wikimedia tool**: tested against a stand-in service. Refuses files without a free license, requires confirmation, stores the credit, keeps logos byte for byte.
- **Data rules**: pending evidence never counts in the full framework, unchecked facts keep their status in the API and can be hidden, the researched data loads once, former members get no new assessment, sample and official data stay apart, wealth and education never change a score.
- **Workflow**: three roles, two-person rule, submission, approval, publication, revision, withdrawal of evidence, closed periods.
- **Administration**: photo cropping and rejection rules, logo stored byte for byte, reshuffles, Excel and CSV import with row-level errors, users, forced password change.
- **AI safeguards**: invented quotes, altered figures, unknown indicators, and unsupported praise are discarded. A rewrite that changes a number is rejected.
- **Security**: session cookies, cross-site request protection, role limits, link checks, sandboxed SVG, spreadsheet formula protection, tamper detection in the audit trail.
- **Android**: offline start, connection to the live server, matching scores, search, evidence, offline reuse, refusal of plain http to public addresses, no crashes.

## Defects found and fixed during testing

1. Static pages returned an error because of a header setting.
2. PDF documents could not be read.
3. Adding a second person crashed the comparison table.
4. Browsers kept an old logo and old results for 30 seconds.
5. The assessment run drafted results for former ministers.
6. PDF table text was set in bold throughout.
7. The Android splash screen could end before it was visible.
8. Text lost its color when a PDF paragraph crossed a page.
9. White system buttons were invisible on a white bar in the Android app.
10. The Android home screen showed a placeholder instead of the number of officials.

## Known limit of the Android script

`e2e/android.py` stopped after its first check. The emulator ran without hardware acceleration and stopped returning screen contents. The checks were done by hand instead. Run the script again on a normal emulator or phone.

## Not tested

- **The Wikimedia tool against the live service from a server.** The build environment has no access to Wikimedia. The format of the live answers was checked in a browser.
- **Claude with a real API key.** The request and safeguards were tested against a stand-in service. Extraction quality on real government documents has not been measured. Trial it on a few reports before relying on it.
- **GitHub Actions and render.com themselves.** The Pages build ran locally with the same script. The workflow files were checked for syntax only.
- **Docker images.** The build environment could not reach Docker Hub. The compose file was validated and the same steps were rehearsed without containers.
- **A public domain with HTTPS**, physical Android phones, and Android versions other than 9. The app targets Android 8 and newer.
- **Load.** Not measured with many simultaneous visitors.
- **Scanned documents.** Text recognition is not included.

## Run the tests

```bash
cd server && TEST_DATABASE_URL=postgres://user@localhost/icpm_test npm test   # wipes that database
ICPM_PASSWORD=... python3 e2e/run.py                                          # throwaway database only
SERVER=http://10.0.2.2:8080 python3 e2e/android.py                            # emulator or phone over adb
```
