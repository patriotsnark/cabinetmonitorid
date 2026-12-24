# Administrator guide

Sign in at `/admin`. Change the language at the top right.

## Roles

| Role | Can do |
|---|---|
| Analyst | Enter data, upload documents and photos, import, calculate, and submit assessments |
| Verifier | Verify or reject evidence, approve, publish, and return assessments |
| Administrator | All of the above, plus users, logo, periods, and settings |

Whoever enters data cannot verify it. The rule can be switched off under **Settings**, and the change is recorded in the audit trail.

## First steps

1. **Settings > Site logo.** The ICPM logo is the default. Upload a file only to replace it. It appears on the site, in PDF reports, and in the Android app.
2. **Settings > Users.** Create at least one analyst and one verifier.
3. **Officials and photos.** Upload official portraits, position the face, and enter the source link. To load many at once, open "Upload Many Photos" and name each file after the official, for example `airlangga-hartarto.jpg`. Use the "Only those without a photo" filter. To fetch from Wikipedia articles, open "Get from Wikimedia Commons", search, compare each face with the name, untick the wrong ones, confirm, and import. Only freely licensed files are accepted, and the credit is stored. A verifier then approves each photo. The same tool imports institution logos. The server needs internet access to `wikipedia.org` and `wikimedia.org`.
4. **Verification > Appointments.** Check pending appointments against the presidential decrees.

## From evidence to score

1. Enter evidence through **Add data**, **Import Excel and CSV** or **Documents and AI**. Every entry needs a source.
2. **Verification.** Open the source, compare the figure, then verify it or reject it with a reason.
3. **Assessments > Recalculate** drafts results for all serving officials.
4. The analyst selects **Submit**. The verifier selects **Approve**, then **Publish**.

Published assessments are never overwritten. If evidence changes, recalculate to create a new revision. The site keeps showing the old one until the new one is published.

## Reshuffles

Open **Reshuffle**, enter the date, title, and decree number, then add who leaves and who is appointed. All changes apply together. Seats left empty are marked vacant, and people who leave move to the archive. Afterwards update the roster check date under **Settings**.

## Import

Download the template, fill the sheets you need and select **Check**. Problems are listed by row and column. Data is written only when every row passes. Numbers may use the format 1.234,5.

## Documents and AI

Upload PDF, DOCX, XLSX, CSV, or TXT, choose the institution and period, then select **Analyze document**. Each suggestion shows its quote and page. Suggestions whose quote is not in the document are discarded.

An accepted suggestion still goes to the verification queue. Scanned documents without text are not supported yet.

## Audit trail

Every change is recorded permanently. **Check integrity** confirms that no record was altered directly in the database.
