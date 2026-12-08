# Gold Sentiment — XAUUSD

[Public dashboard](https://kkp0897.github.io/gold-sentiment/)

Seven audited providers appear in eight separate rows in one compact, mobile-friendly list. Only genuine positioning/probability percentages receive green/red bars. TradingView retains indicator counts and its rating; XOOMAR retains its original score. There is no combined score.

| Source | Measurement | Update method |
| --- | --- | --- |
| Polymarket | Daily Up/Down contract prices | Existing Gamma/CLOB collector and timestamped history |
| Trader Sentiments | Buy/Sell positioning | Manually verified 6 December 2026 audit snapshot |
| Myfxbook | Provider-defined XAUUSD Long/Short percentages | Verified public-page snapshot; provider states a 60-minute delay |
| Dukascopy | SWFX XAU/USD Long/Short positioning | Manually verified 6 December 2026 audit snapshot |
| TradingView | OANDA:XAUUSD daily technical rating/counts | Manually verified 6 December 2026 audit snapshot |
| Kitco analysts / retail | Separate weekly bullish/bearish/neutral survey populations | Fixed verified article snapshot, published 4 December 2026 |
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

## Controlled v3.0 — Myfxbook addition

The user approved adding the independently verified Myfxbook test reading to the v2.0 presentation and preserving the result as v3.0. `data/myfxbook-snapshot.json` contains only the two positioning percentages, original retrieval timestamp, provider URL, labels and test provenance. The private lab retains the full selected gold rows and two original observations. No login code, session, password, account email or raw API response is included in the public package.

This is a small attributed personal-research observation, not an API mirror, historical redistribution service or representation of continuous live access. Myfxbook is not part of scheduled collection. Source update time, API delay and precise percentage denominator remain unverified and are identified in Details. Source attribution links to the original Myfxbook gold page. Myfxbook may overlap with Trader Sentiments; no combined score is calculated. The v2.0 tag/release is unchanged. Production automation still consists of the existing Polymarket and XOOMAR collectors.

## Controlled v4.0 — Kitco survey addition

The user approved the independent Kitco lab presentation and requested it be put into action. v4.0 adds two Kitco rows while preserving the v3.0 layout and earlier immutable releases. Both populations belong to one provider: 11 Wall Street analysts and 130 Main Street online votes. Source publication/verification times, sample sizes, neutral values and weekly horizons are visible or expandable. These are fixed verified observations, not live positioning or scheduled Kitco collection.

The original fact record from the private Kitco lab is preserved unchanged as `data/kitco-survey.json`; it contains no article body. Labels keep the published rounded percentages (totals 99% and 101%). Bar widths represent original vote counts, never silently normalized source percentages. Missing percentages stay null, missing counts suppress bars and weekly age warnings use an eight-day publication-age threshold. The original two automated collectors, credentials boundary and raw histories are unchanged. Source: [Kitco original survey](https://www.kitco.com/news/article/2026-12-04/wall-street-abandons-bearish-bias-after-gold-flirts-3800-main-street).

## Manual source refresh — 8 December 2026

At the user's request, the original provider displays were rechecked and the fixed observation files refreshed. Trader Sentiments: 57 Long / 43 Short (provider metadata reports 14:57 UTC); Dukascopy: 67.28 Long / 32.72 Short; TradingView 1-day: Sell, with 7 Buy / 9 Neutral / 10 Sell. Myfxbook's official public page still showed 56 Long / 44 Short and explicitly stated a 60-minute delay. The Myfxbook refresh is a public-page verification, not a new authenticated API request; its source provenance and status label reflect that distinction.

Original and refreshed minimal observations are retained in `data/snapshot-history.jsonl` without copying credentials or raw responses. `data/refresh-status.json` records the manual checks. Kitco's 4 December publication and votes are unchanged: no newer weekly survey was found in the source checks, and checking it again does not create a new survey. Polymarket and XOOMAR continue genuine API collection via the existing workflow. Release tags, including v4.0, remain untouched; the approved presentation is unchanged apart from honest source-status text.
