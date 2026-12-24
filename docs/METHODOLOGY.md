# Methodology

There are two schemes. An administrator chooses one for each period under Settings.

- **Full framework** (`core`, version 1.0): 24 indicators, verified evidence only, approval before publication.
- **Public indicators** (`proxy`, version 4.0): 18 indicators that exist for most institutions. It shows a score at once. The official years 2024, 2025, and 2026 use it.

The full bilingual text is on the website under Methodology. This page records the exact calculation in `server/src/scoring.js`.

## From evidence to score

1. **Indicator, 0 to 100.**
   - Higher is better: `actual / target`, or `(actual - baseline) / (target - baseline)` when a baseline exists.
   - Lower is better: `target / actual`, or `(baseline - actual) / (baseline - target)`.
   - Ideal range (budget realization): 100 between 95 and 100 percent, falling in a straight line to 0 at 60 percent and at 110 percent.
   - Fixed scale (BPK opinion): WTP 100, WDP 60, TMP 20, TW 0.
   - All results are limited to 0 to 100.
2. **Criterion.** Weighted average of its verified indicators. It needs evidence for at least 60 percent of indicator weight and at least two indicators.
3. **Overall.** `25% policy + 25% outcome + 15% budget + 15% reform + 10% accountability + 10% alignment`, rounded to two decimals, half up. All six criteria are required. Weights are never redistributed.
4. **Classification.** Applied to the rounded score, so 89.994 is Strong and 89.995 becomes 90.00, Outstanding.
5. **Data completeness.** The share of total weight backed by verified evidence. It is shown separately and never changes a score.

## Whose evidence counts in the full framework

- An official needs 90 days in office within the period.
- An official who moved is assessed at the institution where they served longest in the period.
- Evidence can apply to everyone at an institution, to its head only, or to one person. The narrowest available entry is used.
- Only serving officials receive new assessments.

## Diagnostic dimensions

Each indicator belongs to exactly one dimension and keeps its effective weight from the overall score. Dimensions do not feed back into the overall score.

| Dimension | Indicators |
|---|---|
| Effectiveness | P1, O1, O2, O3, O4 |
| Efficiency | B1, B2, B4, G4 |
| Implementation | P2, P3, B3, S2 |
| Governance and accountability | G1, G2, G3, A1, A2, A3, A4 |
| Strategic alignment | P4, S1, S3, S4 |

## What never counts

Education, personal wealth, party, and professional background are kept in tables the scoring engine does not read. An automated test confirms that adding them leaves the score unchanged.

## Public indicators, version 4.0

Version 2.0 read raw survey figures as grades. Those figures cluster between 65 and 99, so 114 of 123 officials landed in Strong. Since version 3.0 each figure is read against a threshold. Version 4.0 adds two results by the Ministry of PANRB and covers 2024, 2025, and 2026. The six weights and the five bands are unchanged.

| Aspect | Weight | Indicators and share |
|---|---:|---|
| Integrity and Performance Accountability | 25% | KPK final integrity index 45, SAKIP grade 30, integrity in duties 15, freedom from trading in influence 10 |
| Public Service Quality | 25% | Ombudsman opinion 30, transparency and fairness of services 30, public service index 25, staff integrity according to users 15 |
| Budget and Procurement Management | 15% | Budget management 60, procurement 40 |
| People and Digital Governance | 15% | Human resource management 50, SPBE index 50 |
| Accountability and Transparency | 10% | BPK opinion 30, public information disclosure 30, transparency according to staff 40 |
| Alignment with the Anti-Corruption Agenda | 10% | Expert rating 60, prevention efforts 25, outreach 15 |

**How each figure becomes 0 to 100** (`server/data/critical.js` and `server/data/years.js`)

| Source | Reading |
|---|---|
| KPK final index | KPK categories. 50 gives 0, 73 gives 60, 78 gives 75, 90 gives 100 |
| Other KPK survey figures | Position among the institutions surveyed in the same year. Weakest tenth 50, median 70, best tenth 90, extended in a straight line |
| SAKIP grade | AA 95, A 85, BB 74, B 62, CC 50, C 35, D 15 |
| Public service index grade | A 84, A- 76, B 66, B- 56, C 40 |
| Ombudsman opinion | Highest 90, High 80, Medium 65, Low 45, Lowest 20. Minus 10 for potential maladministration, minus 20 for maladministration |
| SPBE index | Its own grades. 2.6 gives 60, 3.5 gives 75, 4.2 gives 90, 5 gives 100 |
| BPK opinion | WTP 75, WDP 40, TMP 10, TW 0. WTP is a minimum duty |
| Information disclosure | Not Informative 10, otherwise 75 |

**Which year each figure comes from**

| Indicator | 2024 | 2025 | 2026 |
|---|---|---|---|
| KPK survey | 2024 | 2025 | 2025, the 2026 edition is not out |
| SAKIP | 2024 | 2025 | 2025 |
| Public service index | 2024 | 2025 | 2026 |
| Ombudsman | 2024, 13 institutions only | 2025 | 2025 |
| BPK opinion | 2024 | 2025 | 2025 |
| SPBE index | 2024 | 2024 | 2024 |
| Information disclosure | none | 2025 | none, the 2026 results name no full list |

KPK changed several questions between 2024 and 2025, so raw figures of the two years do not compare. That is why each year has thresholds of its own. A change in score between years therefore shows a change in standing among institutions as much as a change in conduct. The 2026 score differs from 2025 mainly through the public service index.

**Two ceilings**

- A KPK index below 73 (Vulnerable) holds the overall score at 69.99.
- An institution the KPK has not surveyed on its own is held at 79.99. For 2024 this includes every ministry formed by a split in October 2024.

**Rules that differ from the full framework**

- The score belongs to the institution of the official's current main post. Someone with two posts is read at the one already held during the period. There is no 90-day rule. Officials who started during or after the period are marked.
- Figures are used as published by their sources, without waiting for a person at ICPM to check them. The administration area still keeps the queue for that check, and the API still reports `provisional: true` until it is done.
- A missing indicator lowers data completeness. The aspect is scored from the rest when at least 40 percent of its weight is covered.

**Limits**

- The thresholds, shares, and ceilings are design choices. Have a subject expert review them.
- Twelve of the 18 indicators come from one survey. They measure integrity and service, not policy results.
- Relative figures always place some institutions low, even if all improve.
- Critical Notes on a profile are not scored. Do not present the scores as a ranking of individuals.
