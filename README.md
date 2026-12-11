# danielromeyn.com

Portfolio site for Daniel Romeyn, Manager, User Experience. Static HTML, CSS,
and JavaScript served by GitHub Pages from the `main` branch (custom domain in
`CNAME`).

## Files

- `index.html`, `style.css`, `script.js` — the main portfolio page
- `statverdict-case-study.html` — the Stat Verdict case study (self-contained styles)
- `live-stats.js` — live Stat Verdict figures for both pages
- `horadric.html`, `Horadric AI/Horadricv2.html` — redirects old Horadric AI beta links to statverdict.com

## Live Stat Verdict stats

`live-stats.js` fills in the Stat Verdict figures on `index.html` and
`statverdict-case-study.html` (any element with `data-live`, `data-live-flex`,
`data-live-chart`, or `data-live-status`). It calls the `portfolio_stats`
function in Stat Verdict's Supabase project, which returns aggregate totals
only (no player IDs or item data) for the last 30 full days, the 30 days
before that, the last 8 weeks, and lifetime counters. The numbers written in
the HTML are the fallback if the request fails.
