# Suggested follow-ups: visualization & UX

Ordered by value ÷ effort. Charting suggestion: [Recharts](https://recharts.org) (React-native, small) or Chart.js; keep GEI palette from `docs/reference/theme.md`.

## Charts
1. **Billable progress bullet chart** — YTD billable hours vs. original target (1,664 h) vs. pace line for the as-of date; marker for the revised-target path.
2. **Remaining-year waterfall** — Hours remaining → minus PPL → minus holiday → workable hours → billable needed vs. non-billable available.

## Tables
3. **Monthly/quarterly schedule table** — spread revised weekly targets across the remaining weeks (derive weeks remaining from the as-of date), optionally with per-month PPL/holiday entries instead of a single lump-sum estimate.
4. **Scenario comparison table** — save 2–4 named scenarios side by side (e.g. "Current", "Take 2 more PPL weeks", "Raise BD to 5%").
5. **YTD reconciliation table** — PPL + Admin + BD + Billable vs. 100% with a pass/fail marker (currently a text warning).

## Interaction / data
6. **Multiple YTD snapshots** (monthly utilization uploads) with a trend line of revised billable % over time — persist in localStorage, export/import JSON.
7. **Import utilization CSV/Excel** to fill the green boxes (SheetJS in-browser, no server).
8. **Accessibility & theming** — chart text alternatives/data tables, dark mode, GEI logo.
9. **Quality** — Playwright smoke test in CI; component tests for `NumField` draft behaviour.
