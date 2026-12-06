# Gold Sentiment

Personal XAU/USD research dashboard, collecting genuine Polymarket daily Up/Down contract prices through its public Gamma and CLOB APIs. No wallet, API key, paid feed or trading account is required. The dashboard does not trade.

**Published dashboard:** https://kkp0897.github.io/gold-sentiment/

## Standardized existing sources

The primary view now follows the user's compact visual reference: a single charcoal panel, source names with right-aligned bullish/bearish percentages, one unscaled split bar per source, and a muted measurement label. All detailed neutral values, pp changes, UK timestamps, quality checks and original provider views remain in expandable source details; history is also expandable. Unavailable splits use a muted patterned bar, not a fabricated 50/50 split. Example providers and figures from the reference image were not added.

The four existing views now share one source model, [documented JSON schema](source-schema.json) and card renderer. The [source audit](SOURCE_AUDIT.md) inventories each source, available metrics, missing data, history and remaining limitations. All summary times use Europe/London. Available percentages have individual bars; missing percentages and changes remain null and display `—`, never a manufactured zero. Polymarket changes compare the same daily contract only. XOOMAR retains its original composite score, and provider-only readings stay inside their supported widgets. No new sources or combined score are added by this standardization.

The original source files and historical observations remain authoritative and are not migrated or rewritten by the display adapters. `source-model.js` constructs the common objects in browser memory from those inputs. The old `extras.js` is retained in Git history/workspace for reference but is not loaded or packaged.

The standardized revision passed **55 tests**, both genuine API collections and Pages deployment in [run 47630790455](https://github.com/kkp0897/gold-sentiment/actions/runs/47630790455). The five pre-existing history records and CSV rows remained unchanged; the collector appended one genuine new observation. Live mobile verification confirmed four standardized gold-only cards. This run was code-triggered; the unchanged 9am UK schedule is active but its clock-triggered dispatch was not yet observed during this audit.

## Free source additions

The dashboard now presents four separate gold-only source views:

- **Polymarket:** validated saved daily contract prices and actual observation history.
- **XOOMAR:** one attributed gold composite figure, collected in the same GitHub workflow. Only the excerpt HTML and collection status are published; the full API response is discarded and no raw XOOMAR history/download feed is created. The source and collection times are visible, missing crowd input is explicit, and old values/failures are flagged.
- **TradingView:** the official technical-analysis widget for `OANDA:XAUUSD`, initially on the daily interval. Ratings come from the provider when the page opens and are not archived or labeled a 9am observation.
- **Trader Sentiments:** its official free widget configured for `XAUUSD` only, with provider attribution intact. This is an aggregated broker-positioning comparison, with an explicit overlap warning for feeds such as Dukascopy and Myfxbook. It is not counted as independent evidence from those sources, and neither its internal requests nor readings are extracted/archived. Its source timestamps are not independently verified by this dashboard.

The user requested XAU/USD only. The separate Dukascopy widget was removed because its current official builder exposes no instrument filter and displays other currency pairs. Its older configurable widget page redirects to the current builder. We do not crop other pairs, invent unsupported parameters, or extract the widget's internal data to reconstruct a gold-only feed. Dukascopy remains an identified upstream in Trader Sentiments' aggregate, not a separate connected dashboard view.

The supported embed configurations retain provider links/branding. The XOOMAR figure includes visible credit and the API's underlying-source attribution under a disclosure. These additions use no paid accounts, subscriptions or API keys. They do not create a blended score. Widgets may be blocked by a browser or provider outage; links to the original providers remain visible.

All **33 tests** passed locally and in [live Actions run 47541620229](https://github.com/kkp0897/gold-sentiment/actions/runs/47541620229), including invalid/missing composite scores, source identity/timestamps/credit, limited excerpt publication, and preservation of the previous excerpt on failure. That run collected both API sources and deployed Pages successfully on 5 December 2026; XOOMAR collection completed at 16:22:21 UTC. Mobile browser checks confirmed gold in Dukascopy's widget, a rendered TradingView gold gauge and no page overflow at 390px.

## Phase 1 verification

On 5 December 2026, [Actions run 47539368494](https://github.com/kkp0897/gold-sentiment/actions/runs/47539368494) completed live API collection, history commit, artifact upload and Pages deployment successfully. The public JSON matched that run: actual collection **15:59:49 UTC**, market date **7 December 2026**, Up **0.43**, Down **0.57**, volume **$68.94048**, liquidity **$156.4085**, both spreads **0.08**, with `ready=false` explicitly flagged. These are observations from that time, not current quotes promised by this documentation.

Rerunning the same workflow succeeded and retained exactly one canonical history observation with its original ID/time. All 28 offline collector tests passed locally and on GitHub. Edge browser QA at an exact 390px viewport measured no page overflow; saved data, metrics and history rendered on mobile and desktop. Actual iPhone Safari/Home Screen installation was not tested. The native 9am Europe/London schedule is enabled; the first future scheduled firing has not yet been observed.

## Collection and publication

GitHub Actions runs at **09:00 Europe/London**, including GMT/BST, and on manual dispatch or code changes. GitHub can delay or drop scheduled jobs. Each successful record keeps its actual UTC observation start/completion time. The nominal scheduled target is inferred from the original workflow run creation time because GitHub does not guarantee an intended-fire timestamp; its delay is an estimate, especially for exceptionally late scheduling. Reruns retain the same original run identity. No present-day price is backfilled into an earlier slot.

The collector verifies series **11307**, slug `gold-daily-up-or-down`, then selects the earliest listed, active, unexpired event within ten days. It follows the series listing across weekends/holidays rather than guessing weekdays. It validates event identity, the dated slug, expiry at 5pm America/New_York, close-to-close Pyth rules, outcome labels and prices, and order-book token/condition identities and timestamps. A changed contract or API shape fails visibly instead of selecting an unrelated gold market. The source rules govern holiday/session exceptions and fallback resolution procedures.

`data/history.jsonl` is the canonical observation history. Records contain the source-reported prices without normalization, market/observation timestamps, volume/liquidity, both available books, quality flags, and a unique observation ID. Successful GitHub run IDs and nominal scheduled slots are deduplicated. New observations retain earlier records. CSV is a derived export. Existing legacy CSV data, if encountered, is preserved separately. The historical Safari/PDF snapshot is never loaded into production observations.

Collection failure updates `data/status.json`, preserves prior observations, publishes that failure on the dashboard, and makes the workflow fail after deployment. Network failures and invalid data are never replaced with simulated readings. A missing CLOB book (404) is explicitly marked unavailable; other book fetch/validation errors fail collection. The page warns about old observations (>30 hours), old source metadata (>30 hours), old books (>1 hour), ended markets, missing metrics, low volume/liquidity (<$1,000), and wide spreads (>10 percentage points). These are transparent quality thresholds, not trading signals. `updatedAt` is a metadata update time, not a guaranteed price/trade time.

Workflows serialize collection and publication, check out current `main`, and commit data with the short-lived built-in `GITHUB_TOKEN`. Pages deploys in the same workflow because data commits made with that token do not trigger further workflows. Conflicting changes fail safely; collected files are retained in a short-lived recovery artifact. Only explicitly listed dashboard assets/data enter the Pages package. No credentials belong in this public repository.

## Run locally

Python 3.12+ uses the standard library. On Windows install the free `tzdata` package in an isolated environment if the system has no IANA timezone database. Linux GitHub runners already provide it.

```text
python -m unittest discover -s tests -v
node --test tests/source-model.test.js
python collector.py
python collect_extras.py
python build_site.py
python -m http.server 8000 --directory site
```

Refresh in the browser reloads saved files; it does not collect a new API observation. A new deployment runs entirely on GitHub, so the laptop may be off. Public-repository standard GitHub-hosted runners and public GitHub Pages are used; no larger runners or paid APIs are configured. GitHub can disable scheduled workflows after 60 days of repository inactivity; check Actions if data becomes stale.

## iPhone

Open the published URL in Safari, tap **Share**, choose **Add to Home Screen**, and tap **Add**. On iOS versions that offer **Open as Web App**, leave it enabled. The page checks saved data when reopened and updates age warnings while open.

## Sources and interpretation

- [Polymarket public API overview](https://docs.polymarket.com/getting-started/api)
- [Series endpoint](https://docs.polymarket.com/api-reference/series/get-series-by-id)
- [Order-book endpoint](https://docs.polymarket.com/api-reference/market-data/get-order-book)
- [Price and spread meaning](https://docs.polymarket.com/concepts/prices-orderbook)
- [Polymarket terms](https://polymarket.com/tos)
- [GitHub timezone-aware schedules](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#onschedule)

Source-reported contract prices represent market-implied probabilities, not the proportion of traders holding long/short positions. They may reflect limited liquidity, stale last trades or wide bid/ask spreads and need not match an executable price. Different daily contracts are not one continuous forecast.

This is a personal retail research dashboard with attribution. An unrestricted redistribution/data license has not been established; API access does not confer a blanket data license. Commercial market-data redistribution or use by restricted entities requires separate review under the provider's terms. No license to third-party data is granted by this repository.

All 15 additional requested sources were individually assessed after Phase 1 verification; see [the source review](SOURCE_REVIEW.md) for API/account/licensing findings and overlap. Three are currently added in the limited forms described above; the other twelve are not separate connected views. Market-implied probabilities, broker/retail positioning, weekly surveys and technical indicators remain separate. Website access alone does not establish permission to collect data, and overlapping underlying feeds must not be double counted.
