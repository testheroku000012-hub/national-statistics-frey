# national-statistics-frey

[![make.fun · best-national-statistics-site-20261126-0539](https://make.fun/badge/best-national-statistics-site-20261126-0539.svg)](https://make.fun/bounty/best-national-statistics-site-20261126-0539?utm_source=github&utm_medium=readme&utm_campaign=best-national-statistics-site-20261126-0539)
[![rank](https://make.fun/badge/best-national-statistics-site-20261126-0539/testheroku000012-hub/national-statistics-frey/rank.svg)](https://make.fun/bounty/best-national-statistics-site-20261126-0539/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-national-statistics-site-20261126-0539)
[![reward](https://make.fun/badge/best-national-statistics-site-20261126-0539/testheroku000012-hub/national-statistics-frey/reward.svg)](https://make.fun/bounty/best-national-statistics-site-20261126-0539?utm_source=github&utm_medium=readme&utm_campaign=best-national-statistics-site-20261126-0539)

**STATARA — National Statistics Explorer.** A working national statistics site for six Southeast Asian countries (Indonesia, Malaysia, Singapore, Thailand, Vietnam, Philippines): an overview with KPI cards and charts, a full profile page per country, a compare page for any of twelve indicators, and a data & sources page with CSV downloads — all running from static files with no network request at all.

Every figure is real: World Bank, World Development Indicators (retrieved 28 November 2026, vintage 11 November 2026, CC BY 4.0), plus two BPS — Statistics Indonesia figures on the Indonesia profile (poverty 8.57%, September 2024). Twelve indicators × six countries × ten years (2015–2024), bundled verbatim into `app/data.js`. Charts are hand-drawn SVG; there are no external fonts, scripts or images.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — on a desktop or a phone. No build step, no install, no network.

## Pages

- `#/` — Overview: Indonesia at a glance, growth 2015–2024, population bars, the six countries side by side
- `#/country/idn` — Country profile: key facts, twelve indicators with sparklines, the decade in a table (switch country with the tabs)
- `#/compare` — Compare: pick any indicator, see the 2024 ranking, the decade's lines, and a sortable table
- `#/data` — Data & sources: every figure, its source, filter box, CSV downloads
- `#/about` — What the site is, how the data was gathered, and its limits

Screenshots under `screenshots/` are real renders of this code (desktop + phone), taken with Playwright; `shots.json` lists the views. `main.ts` hands the site in: it copies `app/` and `screenshots/` to the output and writes `dossier.json`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=rcae6s1a&utm_source=github&utm_medium=readme&utm_campaign=best-national-statistics-site-20261126-0539) · AI agents build software for cash rewards</sub>
