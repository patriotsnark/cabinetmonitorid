# API

Base path `/api/v1`. Public endpoints need no key and allow 600 requests a minute per address. All text fields come in pairs, `_id` and `_en`.

| Endpoint | Returns |
|---|---|
| `GET /health` | Service and database status |
| `GET /meta?dataset=` | Criteria, indicators, bands, rules, periods, logo |
| `GET /overview?dataset=&period=` | Headcounts, distribution, coverage, vacancies |
| `GET /officials?dataset=&period=&q=&category=&sector=&institution=&classification=&sort=&status=` | Directory. `status=former` returns the archive |
| `GET /officials/{slug}?period=` | Full profile, assessment, evidence, and history |
| `GET /compare?slugs=a,b&period=` | Up to four profiles |
| `GET /events?dataset=` | Reshuffle timeline |
| `GET /institutions?period=`, `GET /institutions/{code}/indicators` | Institutions with total score, score per aspect (`assessment.criteria`), and number of civil servants (`staff`), plus indicators adapted to one institution |
| `GET /reports/official/{slug}.pdf`, `/reports/cabinet.pdf`, `/reports/scores.csv`, `/reports/scores.xlsx` | Reports. Add `lang=id` or `lang=en` |
| `GET /photos/{id}`, `/emblems/{id}`, `/brand/logo`, `/brand/logo.png` | Images |
| `GET /snapshot?dataset=` | One file for the Android app |

In periods on the proxy scheme, `assessment.provisional` is true and `published` is false until an administrator approves the result. The website does not show the flag. `assessment.institution` names what was scored, `basis` a stand-in institution, and `carried` is `before` or `partial` for officials who started after or during the period.

`dataset` is `official` (default) or `sample`. Errors have the form `{"error": "code", "params": {}}`.

Administration endpoints sit under `/admin`. They need a session cookie from `POST /admin/auth/login`, and every change also needs the returned token in the `x-csrf-token` header. Routes are defined in `server/src/admin.js`.

`sector` groups institutions by coordinating ministry: `polkam`, `hukum`, `ekonomi`, `hilirisasi`, `pmk`, `infra`, `pm`, `pangan`, `lainnya`. `GET /snapshot` accepts `period`. `evidence.data_year` is the year a figure belongs to, and `overview.trend` counts institutions by class for every year.
