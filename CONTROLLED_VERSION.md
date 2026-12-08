# Controlled dashboard baseline — v1.0.0

Approved by the user on 6 December 2026 after reviewing the published mobile screenshot.

## Approved design

- One compact charcoal panel headed **Gold sentiment — XAUUSD**.
- Five consistently arranged rows: Polymarket, Trader Sentiments, Dukascopy, TradingView and XOOMAR.
- Actual probability/positioning percentages have green/red bars. TradingView retains its rating and indicator counts; XOOMAR retains its composite score.
- UK timestamps and clear audit-snapshot labels remain visible. Supporting information and original provider views sit under Details.
- No oversized widgets or empty provider panels in the primary view, no combined score and no non-gold instruments.

This is the approved presentation baseline. Preserve it in maintenance work. Change the design, source lineup or meaning of a reading only when the user requests that change. Routine collection continues normally; this release does not freeze incoming observations.

## Exact provenance

- Dashboard implementation: `17c29559af6f75bfd0028c4d052ca786fee8d1ca`.
- Approved deployed data checkpoint: `d4ac32efbfc683a15623ca19680eaf0311a192e6`.
- Verified deployment: https://github.com/kkp0897/gold-sentiment/actions/runs/47673705709
- Validation: 30 JavaScript model tests and 33 Python collector tests passed; both real collectors and Pages deployment succeeded. Mobile widths 320px and 390px had no horizontal overflow.
- At that checkpoint, all prior history rows were preserved and 12 Polymarket observations had 12 unique IDs.

## Data limitations that must remain explicit

Polymarket and XOOMAR use the existing automated collectors. Trader Sentiments, Dukascopy and TradingView are manually verified audit snapshots, with fixed observation timestamps and no automatic refresh. Their observation times must never be replaced by page-load or workflow times. Missing source update times remain unknown. Technical counts and composite scores must not become invented percentages. Broker aggregates may overlap.

## Release and recovery

The annotated Git tag and GitHub release `v1.0.0` identify this baseline. Release assets contain a source archive, the approved mobile screenshot and a SHA-256 manifest. Do not move or overwrite this tag; create a new version for subsequent approved changes.

To recover the presentation later, restore the presentation files from `v1.0.0` in a new commit and deploy through the normal workflow. Preserve newer `data/history.jsonl`, `data/history.csv`, observations and status files; do not reset the main branch or overwrite current history with the release checkpoint. The archive is a historical checkpoint, not a live-data backup to restore wholesale.


## Approved v1.1.0 amendment — 6 December 2026

The user approved the two-row colour preview and requested implementation. TradingView now shows green/grey/red segments proportional to its actual Buy/Neutral/Sell indicator counts, explicitly labelled as counts rather than percentages. Its native rating is grey for Neutral, green for Buy and red for Sell. XOOMAR shows its native score and direction in the matching colour, with a white marker on a labelled −1 bearish / 0 neutral / +1 bullish scale. The marker maps the original score to the scale; it is not a probability conversion. No collector, snapshot timestamp or history format changes. The annotated `v1.0.0` baseline remains unchanged; `v1.1.0` records this approved visual amendment.


## Approved v3.0 amendment — 7 December 2026

The user requested Myfxbook be added in the approved v2.0 layout and the result preserved as v3.0. The six-row order is Polymarket, Trader Sentiments, Myfxbook, Dukascopy, TradingView, XOOMAR. Existing native-unit colour bars and XOOMAR score marker are retained.

The promoted Myfxbook observation is 56% Long / 44% Short, retrieved at 2026-12-07T17:13:48.101423Z in the independent private lab after two successful real API observations; provider logout was confirmed. It is explicitly a fixed Lab test snapshot, not a scheduled feed. Its original time is preserved, source update time is unknown and existing stale-data checks apply. Only a whitelisted attribution/provenance excerpt is public; full lab records and credentials are not copied. v2.0 remains immutable. Recover presentation files from the desired release without overwriting newer observation history.


## Approved v4.0 amendment — 8 December 2026

The user approved the compact independent Kitco lab presentation and asked to put it into action. Kitco contributes two separate weekly-survey rows (analyst and retail), representing one additional provider. Both preserve original published percentages, neutral values, sample sizes and publication/verification metadata. Bars show original vote counts. The survey is fixed, not automatically collected. v3.0 and all earlier release tags remain immutable. Preserve newer historical records when restoring presentation files.
