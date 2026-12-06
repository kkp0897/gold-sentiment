# Gold Sentiment — XAUUSD

[Public dashboard](https://kkp0897.github.io/gold-sentiment/)

Five audited sources use one compact, mobile-friendly list. Only genuine positioning/probability percentages receive green/red bars. TradingView retains indicator counts and its rating; XOOMAR retains its original score. There is no combined score.

| Source | Measurement | Update method |
| --- | --- | --- |
| Polymarket | Daily Up/Down contract prices | Existing Gamma/CLOB collector and timestamped history |
| Trader Sentiments | Buy/Sell positioning | Manually verified 6 December 2026 audit snapshot |
| Dukascopy | SWFX XAU/USD Long/Short positioning | Manually verified 6 December 2026 audit snapshot |
| TradingView | OANDA:XAUUSD daily technical rating/counts | Manually verified 6 December 2026 audit snapshot |
| XOOMAR | Gold composite score, −1 to +1 | Existing attributed-excerpt collector |

## Snapshot provenance and limitations

`data/verified-snapshots.json` contains the original audit observations, their actual observation times, provider links and verification methods. These are small attributed research excerpts, not live feeds, API mirrors, or automatically refreshed observations. Source update timestamps remain null. Never re-date a snapshot because a workflow ran or the page reloaded. The common model flags observations older than 30 hours as stale.

Trader Sentiments and Dukascopy can overlap; they must not be counted as independent samples. TradingView counts are not percentages. XOOMAR supplies no gold crowd-positioning percentage. Neutral remains missing where a source does not supply it; no zeroes or residual percentages are manufactured.

Source links and original provider widgets are available under Details. Widgets load only when expanded, keeping the main page free of third-party blank panels. Their source times are not independently verified. The full Dukascopy multi-instrument widget is not embedded; its audited XAU/USD row is preserved as a timestamped snapshot.

## Collection and preservation

The existing GitHub Actions workflow collects Polymarket and the attributed XOOMAR excerpt at the 9am Europe/London target (GMT/BST), with manual/code-triggered runs also supported. Runs may be delayed. Snapshot sources are **not** collected by that workflow. Refresh checks saved files; it does not collect a new observation.

Original `latest.json`, `history.jsonl`, `history.csv`, status files and XOOMAR excerpts retain their existing formats. The new snapshot file is separate. No history migration, simulated readings, paid services, credentials, or additional automated source connections are introduced.

The common model is documented in `source-schema.json`. `SOURCE_AUDIT.md` retains the development audit, with the latest section superseding earlier presentation descriptions.

Provider references: [Polymarket API](https://docs.polymarket.com/getting-started/api), [XOOMAR terms](https://xoomar.com/terms), [TradingView widget data FAQ](https://www.tradingview.com/widget-docs/faq/data/), [Trader Sentiments](https://tradersentiments.com/widget/forex-sentiment), [Dukascopy SWFX](https://www.dukascopy.com/swiss/english/marketwatch/sentiment/).
