# Existing-source standardization audit

Scope: standardize the four existing XAU/USD views. No new source, survey, paid service, combined score or inferred missing percentage is introduced.

## Inventory

| Source | Measurement | Horizon | Available reading | Original storage / limits |
| --- | --- | --- | --- | --- |
| Polymarket | Prediction probability, represented by source-reported Up/Down contract prices | One dated close-to-close contract, ending 5pm New York | Up/Bullish and Down/Bearish percentages; neutral is not a quoted outcome | Original `latest.json`, `status.json`, `history.jsonl`, `history.csv` remain authoritative. Values are not rescaled. |
| XOOMAR | Composite news/positioning indicator | Mixed component horizons, including weekly positioning inputs | Original score from −1 to +1; no sentiment percentages | Original attributed `xoomar.html` and `xoomar-status.json` preserved. No raw API mirror or numeric score history is introduced. |
| TradingView | Technical rating based on indicators, using OANDA:XAUUSD | Daily interval initially; user may select another inside the widget | Provider displays Buy/Sell/Neutral technical ratings/counts | Official display-only widget retained. There is no connected authorised numeric API, source timestamp or archived rating baseline. Counts are not converted into percentages. |
| Trader Sentiments | Aggregated broker positioning | Current provider snapshot; no defined forecast horizon | Provider displays gold Buy/Sell percentages and its own interpretation labels | Official gold-only widget retained. No copying of internal requests, broker data, timestamps or readings. Neutral is not supplied; provider times are unverified. Upstream overlap remains explicit. |

**No survey source is connected.** The common model reserves the `survey` type so future survey observations cannot silently be treated as probabilities or positioning. It adds no survey reading.

Dukascopy remains removed as a separate view because its current supported widget cannot be restricted to XAU/USD. Its data may still be an upstream of the Trader Sentiments aggregate; that does not create an additional dashboard source.

## Shared presentation and data contract

Presentation update: the main view now follows the subsequently supplied compact source-list reference. Summary rows show each source, its genuine bullish/bearish percentages where accessible, one percentage split bar and its measurement type. The standardized three-metric layout, neutral availability, changes, UK times, horizons, quality and provider displays are retained within expandable source details. Unknown splits are muted patterned tracks; totals over 100% are not normalized into a misleading bar. The reference's example providers/readings are not imported.

`source-model.js` provides one common source object for all four adapters; `source-schema.json` documents that structure. The model is constructed in browser memory from the original saved files or the source's documented widget capabilities. It contains source identity, XAU/USD instrument, measurement type, mode, horizon, bullish/bearish/neutral metrics, change units, source/collection times, availability, quality flags, original-file references and comparison identity.

Every card uses the same renderer and ordering: source/status, type and horizon, three percentage slots with individual bars, percentage-point changes, comparison reference, source update and collection times in Europe/London, data/history availability, quality notices, original provider view and source link. Missing metrics are null in the model and displayed as `—`, with patterned unavailable bars and a reason. A genuine source-reported zero remains `0%`.

XOOMAR's approved gold excerpt is parsed from our own already-published HTML figure, not from a third-party widget. Its original score is shown unchanged and credited; the original figure and full source attribution remain accessible. It is never mapped to a bullish/bearish percentage. No new numeric XOOMAR export or history dataset is published.

External widgets retain their provider-controlled contents, design, branding and terms. The surrounding cards are standardized. Their summary percentage/change slots stay null because no authorised numeric feed is connected. Readers can see the provider's available values inside its original display; page load or iframe load is never substituted for a source update timestamp.

## Percentage-point comparison rules

- Only Polymarket currently has the numeric history required for percentage-point changes.
- Compare the latest valid observation to the most recent strictly earlier valid observation with the same market ID, event ID, dated slug and market date.
- Compute `(current source price − previous source price) × 100`. This is a percentage-point change, not percent relative return.
- Exclude malformed records, fixtures, equal-time observations, future baselines and different daily contracts.
- Preserve the original collection times. A missing baseline or unavailable neutral outcome remains null; it is never a zero change.
- Widget histories are not fabricated. XOOMAR's score is not a percentage, so no percentage-point change is assigned to it.

## Preservation

The implementation baseline was repository commit `71b63cd`, containing five genuine historical observations. Before editing, hashes of all six original data files and copies of both original history files were retained outside the public repository for comparison. Local adapter/build verification confirmed that all six original files remained byte-for-byte unchanged. Adapters do not write or mutate source records. The original collector implementations are unchanged; future genuine collections may append observations and refresh latest/status as before.

Original history remains downloadable in JSONL and CSV. Display sorting/deduplication does not rewrite it. The legacy `extras.js` remains versioned but is no longer loaded or packaged; its display logic is replaced by the common renderer. No source data is deleted as part of the refactor.

## Checks and remaining limits

- Existing Python collection tests cover live-data validation, discovery, clocks, DST, schedule inference, deduplication, source failures and preservation.
- New Node tests cover all four source types, shared structure, genuine zeros versus null, invalid/nonfinite readings, no residual neutral percentage, same-contract comparisons, no lookahead, immutability, composite preservation, widget limitations and freshness states.
- Browser checks at 320px and 390px mobile widths and 1280px desktop width cover all common cards, original-source links, XOOMAR credit, preserved readings under invalid/failing refresh responses, native widget output and horizontal overflow.
- The GitHub workflow keeps the 9am Europe/London schedule and both independent collection steps. It now runs the common-adapter tests before collection. Publication is verified against the exact workflow run's existing source status files.

Remaining limitations: widget-only values/times cannot be copied into fully native numeric summaries or pp histories without a permitted data feed; XOOMAR has no percentage split or numeric history; no survey population is currently represented; actual iPhone Safari/Home Screen behavior is not directly tested. Scheduled GitHub jobs can be delayed; all data retains actual observation times.

## Completed live verification

[GitHub Actions run 47630790455](https://github.com/kkp0897/gold-sentiment/actions/runs/47630790455) passed all **55 checks** (33 Python collector tests and 22 Node common-model tests), both real API collection steps, the history/status commit, Pages packaging, deployment and public-status verification. Both published status files reported success with that exact run identity. The common schema was publicly reachable and listed exactly the four audited sources.

After deployment, the original five JSONL observations remained an unchanged prefix of the six-record history, original CSV rows were unchanged and all observation IDs were unique. The added sixth record was a genuine observation from the existing collector, not a migration, backfill or simulated reading. Polymarket and XOOMAR retained their original data formats.

Live 390px browser verification confirmed four identically structured cards, correct measurement types, UK time fields, a real same-contract +1/−1 pp comparison, absent rather than zero neutral values, unchanged composite score, no non-gold pair list and no horizontal overflow. Trader Sentiments' gold-only native widget rendered inside its common card. Original XOOMAR credit and the TradingView native widget were also checked during the desktop/mobile QA. In-memory invalid-response checks retained prior valid readings and showed refresh warnings; no test values were saved to production data.

The successful live verification run was **push-triggered**. The `09:00 Europe/London` schedule is unchanged and active, but a schedule-triggered dispatch had not appeared at the audit check. A successful code-triggered pipeline is not evidence that the clock-based trigger has fired; that remains an explicit scheduling verification limit.

Provider references: [Polymarket API](https://docs.polymarket.com/getting-started/api), [XOOMAR excerpt/data terms](https://xoomar.com/terms), [TradingView data FAQ](https://www.tradingview.com/widget-docs/faq/data/), [Trader Sentiments supported widget builder](https://tradersentiments.com/widget/forex-sentiment).

### Provider visibility correction

The compact percentage-only presentation obscured existing widget readings. TradingView technical ratings and Trader Sentiments XAUUSD positioning are now visible in the main list. XOOMAR shows its original score in the heading instead of empty percentage columns. Provider values remain in their authorised embeds. Collection and original history formats are unchanged.

### Compact layout correction

Oversized third-party widgets are kept inside expandable source details, reached directly by a clearly labelled row button. No blank widget panels appear in the compact list. Original widget readings remain accessible without implying a missing feed equals zero. A shared numerical percentage row remains limited to the connected Polymarket feed; the existing widget providers do not expose values to the dashboard model. XOOMAR retains its actual score.

### Restore original readings
TradingView and Trader Sentiments original gold-only widgets are visible directly on the page again, as requested. XOOMAR retains its original score and Polymarket its collected split. Original history and collector files are unchanged. Dukascopy remains limited by its supported multi-instrument widget.

## Current consistent dashboard — supersedes earlier presentation descriptions

Five audited sources are displayed in a single compact list. Polymarket and XOOMAR keep their existing automated data paths. Trader Sentiments (61 Buy / 39 Sell), Dukascopy (71.89 Long / 28.11 Short) and TradingView (Neutral; 8 Buy / 10 Neutral / 8 Sell) are small manually verified research snapshots from the read-only audit on 6 December 2026, with exact observation timestamps and original provider URLs in a separate `data/verified-snapshots.json`. They are explicitly labelled Audit snapshot, never live, and are not refreshed by collection or page loads. Observation time is not a source update time; the latter remains null. These are real observations, not fixtures or substituted simulated values.

Dukascopy is now represented by its audited gold-only row, not its multi-instrument widget. Trader Sentiments and Dukascopy overlap; no combined score is produced. Technical counts and composite scores retain native units, with no percentage conversion. Original widgets load only after opening Details. Original raw data and histories are unchanged by this presentation work.

The shared model now includes verified_snapshot provenance, strictly validates positioning splits and technical counts, and flags aging snapshots. The public package explicitly includes the separate snapshot file. The existing two-source collectors and workflow are unchanged.


## Approved native-unit colour treatment (v1.1.0)

TradingView count segments use original counts divided by their total solely to allocate bar width, with count labels and no percentage outputs. An all-zero count set has no bar. XOOMAR's score marker uses (score + 1) / 2 to locate the reading on the explicitly labelled −1 to +1 axis; missing scores have no marker. Negative, zero and positive scores use bearish, neutral and bullish colours respectively. This presentation change does not change source values or collection.


## v3.0 Myfxbook integration

The isolated authenticated test passed on 7 December 2026 and its temporary session was revoked. The approved public promotion contains only the Long/Short figures, original observation time, provider URL, source labels and verified API-test provenance in a separate allowlisted file. The private lab remains independent and retains both original selected gold observations. Myfxbook is displayed as Lab test snapshot and becomes stale with age; workflow or page reload must never change its timestamp. No API login, credentials or Myfxbook scheduled collection were added to the public repository.

The official API documents personal-data access, free software guidance, a free community-outlook quota and IP-bound sessions. This implementation is a bounded attributed personal-research figure rather than a mirrored API feed or bulk republication. No general commercial redistribution licence is asserted. Source delay and denominator remain unverified; public Details states these limits. Existing five source observations and all raw histories remain in their original files.


## v4.0 Kitco integration

The original article fact record, verified in the independent private Kitco lab, is copied byte-for-byte into the public package as a small attributed research figure, without the article body or images. It was published 4 December 2026 at 17:51:53 −05:00. Wall Street: 5 bullish, 2 bearish, 4 neutral (11 analysts), with published percentages 45/18/36. Main Street: 67 bullish, 40 bearish, 23 neutral (130 votes), with published percentages 52/31/18. Counts and published percentages are retained separately. No normalization or invented neutral share is applied. The two populations are not combined, and represent one provider.

The horizon is the article's week-ahead description; exact forecast dates are not manufactured. Publication time, article modification and manual verification time are distinct. Survey age uses publication time and an eight-day threshold, separate from daily source freshness. No Kitco background collector or paid service is introduced. Original v3.0 observations and histories remain intact.


## Manual refresh — 8 December 2026

Provider checks at approximately 15:24–15:27 UK verified Trader Sentiments 57/43, Dukascopy 67.28/32.72 and TradingView's daily Sell rating with 7 Buy / 9 Neutral / 10 Sell. Trader Sentiments' provider-reported update was 14:57 UTC; underlying trade times remain unverified. Myfxbook's public original page showed 56/44 and stated a 60-minute delay. No logged-out API session or screenshot credentials were reused; that record is explicitly a verified public-page observation, not an authenticated API result. Observation times reflect the source checks, not page loads or workflow runs.

Previous and refreshed minimal records are archived separately in append-only snapshot history. Kitco source discovery still identified the 4 December weekly survey; its publication date, verification record and vote data are unchanged. Daily automated collectors run normally after publication. No claim is made that all sources share the same observation instant, underlying update time or measurement basis.
