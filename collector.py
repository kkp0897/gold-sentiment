#!/usr/bin/env python3
"""Collect the current Polymarket XAUUSD daily Up/Down market without authentication.

Sources: Polymarket Gamma API. Stdlib only; designed for GitHub Actions.
No guessed data is ever substituted on failure.
"""
import csv
import json
import os
import re
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from zoneinfo import ZoneInfo

BASE = 'https://gamma-api.polymarket.com'
SERIES_ID = '11307'  # verified in the user's 5 Dec 2026 Polymarket PDF
ROOT = Path(__file__).resolve().parent
DATA = ROOT / 'data'
DATA.mkdir(exist_ok=True)


def get_json(url):
    req = Request(url, headers={'User-Agent': 'GoldSentimentTracker/0.1 (read-only market data)', 'Accept': 'application/json'})
    with urlopen(req, timeout=16) as resp:
        return json.load(resp)


def gold_event(event):
    return isinstance(event, dict) and re.fullmatch(r'xauusd-up-or-down-on-[a-z]+-\d{1,2}-\d{4}', str(event.get('slug', ''))) is not None


def event_market(event):
    candidates = [m for m in event.get('markets', []) if isinstance(m, dict)]
    return next((m for m in candidates if 'outcomePrices' in m), None)


def parse_outcomes(market):
    def as_list(value):
        return json.loads(value) if isinstance(value, str) else value
    labels = as_list(market.get('outcomes'))
    prices = as_list(market.get('outcomePrices'))
    if not isinstance(labels, list) or not isinstance(prices, list) or len(labels) != 2 or len(prices) != 2:
        raise ValueError('Missing or unexpected outcomes/outcomePrices')
    numbers = {str(k).lower(): float(v) for k, v in zip(labels, prices)}
    if set(numbers) != {'up', 'down'} or any(not 0 <= p <= 1 for p in numbers.values()):
        raise ValueError('Not a two-way Up/Down market or probabilities out of range')
    if not 0.85 <= sum(numbers.values()) <= 1.15:
        raise ValueError('Unusual Up/Down price sum; refusing to publish')
    return numbers['up'], numbers['down']


def market_date(event, market):
    value = market.get('endDateIso') or event.get('endDateIso') or (market.get('endDate') or event.get('endDate') or '')[:10]
    return date.fromisoformat(value)


def discover_event():
    today = datetime.now(ZoneInfo('Europe/London')).date()
    series_url = BASE + '/events?' + urlencode({'series_id': SERIES_ID, 'active':'true', 'closed':'false', 'limit': 100})
    events = None
    try:
        response = get_json(series_url)
        if isinstance(response, list):
            events = response
    except Exception as exc:
        print(f'Series list request failed: {exc}', file=sys.stderr)

    matching = []
    for event in events or []:
        if not gold_event(event) or event.get('closed') is True:
            continue
        market = event_market(event)
        if market is None or market.get('closed') is True:
            continue
        try:
            day = market_date(event, market)
            if day >= today:
                matching.append((day, event, market))
        except (ValueError, TypeError):
            continue

    if matching:
        matching.sort(key=lambda item: item[0])
        return matching[0][1], matching[0][2]

    # Fallback if series filter has changed or is temporarily empty: try the next 9 dates.
    for i in range(9):
        day = today + timedelta(days=i)
        slug = f'xauusd-up-or-down-on-{day.strftime("%B").lower()}-{day.day}-{day.year}'
        try:
            response = get_json(BASE + '/events?' + urlencode({'slug': slug}))
            if isinstance(response, list) and response:
                event = response[0]
                market = event_market(event)
                if gold_event(event) and market is not None and not event.get('closed') and not market.get('closed'):
                    return event, market
        except Exception as exc:
            print(f'Fallback lookup {slug}: {exc}', file=sys.stderr)

    raise RuntimeError('No current/upcoming GOLD daily Up/Down market found. No data has been changed.')


def save(event, market, captured=None):
    up, down = parse_outcomes(market)
    captured = captured or datetime.now(timezone.utc).isoformat(timespec='seconds')
    day = market_date(event, market).isoformat()
    slug = event['slug']
    source_updated = market.get('updatedAt') or event.get('updatedAt')
    record = {
        'source': 'Polymarket',
        'measurement': 'Market-implied daily Up/Down prices (not trader positioning)',
        'market_title': market.get('question') or event.get('title'),
        'market_date': day,
        'market_slug': slug,
        'market_url': 'https://polymarket.com/event/' + slug,
        'retrieved_at_utc': captured,
        'source_updated_at_utc': source_updated,
        'up': up,
        'down': down,
        'volume_usd': float(market['volumeNum']) if market.get('volumeNum') is not None else (float(market['volume']) if market.get('volume') is not None else None),
        'liquidity_usd': float(market['liquidityNum']) if market.get('liquidityNum') is not None else None,
        'ready': market.get('ready'),
        'test_snapshot': False,
    }
    latest = DATA / 'latest.json'
    latest.write_text(json.dumps(record, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')

    history = DATA / 'history.csv'
    fields = ['retrieved_at_utc', 'source', 'market_date', 'market_slug', 'up', 'down', 'volume_usd', 'liquidity_usd', 'source_updated_at_utc', 'market_url']
    exists = history.is_file() and history.stat().st_size > 0
    with history.open('a', encoding='utf-8', newline='') as handle:
        writer = csv.DictWriter(handle, fieldnames=fields, extrasaction='ignore')
        if not exists:
            writer.writeheader()
        writer.writerow(record)
    print(f'Saved {slug}: Up {up:.0%} / Down {down:.0%}, collected {captured}')
    return record


def main():
    # Two UTC cron slots cover 09:15 Britain in both GMT and BST.
    if os.getenv('GITHUB_EVENT_NAME') == 'schedule' and datetime.now(ZoneInfo('Europe/London')).hour != 9:
        print('Skipped: outside the 09:00 UK collection hour')
        return
    event, market = discover_event()
    save(event, market)


if __name__ == '__main__':
    main()
