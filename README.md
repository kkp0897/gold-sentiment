# Gold Sentiment

Personal XAU/USD research dashboard, collecting genuine Polymarket daily Up/Down contract prices through its public Gamma and CLOB APIs. No wallet, API key, paid feed or trading account is required. The dashboard does not trade.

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
python collector.py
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

Additional sources will be investigated individually after Phase 1 live collection and Pages publication are verified. Market-implied probabilities, broker/retail positioning, weekly surveys and technical indicators must remain separate. No source is connected merely because its website is accessible, and overlapping underlying feeds must not be double counted.
