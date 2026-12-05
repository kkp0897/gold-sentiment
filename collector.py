#!/usr/bin/env python3
"""Personal Polymarket gold observations. Public APIs only; never backfill prices."""
import csv
import hashlib
import io
import json
import math
import os
import re
import sys
import time
from datetime import datetime, time as walltime, timedelta, timezone
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from zoneinfo import ZoneInfo

GAMMA = 'https://gamma-api.polymarket.com'
CLOB = 'https://clob.polymarket.com'
SERIES_ID = '11307'
SERIES_SLUG = 'gold-daily-up-or-down'
ROOT = Path(__file__).resolve().parent
DATA = ROOT / 'data'
UTC = timezone.utc
ET = ZoneInfo('America/New_York')
UK = ZoneInfo('Europe/London')
MONTHS = {name: i for i, name in enumerate(
    'january february march april may june july august september october november december'.split(), 1)}


def utcnow():
    return datetime.now(UTC)


def iso(value):
    return value.astimezone(UTC).isoformat(timespec='microseconds').replace('+00:00', 'Z')


def timestamp(value, name='timestamp', now=None):
    if not isinstance(value, str):
        raise ValueError(f'Missing {name}')
    parsed = datetime.fromisoformat(value.replace('Z', '+00:00'))
    if parsed.tzinfo is None:
        raise ValueError(f'{name} has no timezone')
    parsed = parsed.astimezone(UTC)
    if now and parsed > now + timedelta(minutes=5):
        raise ValueError(f'{name} is implausibly in the future')
    return parsed


def number(value, name, optional=False, maximum=None):
    if value is None and optional:
        return None
    if isinstance(value, bool) or value is None or value == '':
        raise ValueError(f'Missing/invalid {name}')
    result = float(value)
    if not math.isfinite(result) or result < 0 or (maximum is not None and result > maximum):
        raise ValueError(f'Out-of-range {name}')
    return result


def get_json(url):
    for attempt in range(3):
        try:
            request = Request(url, headers={'User-Agent': 'GoldSentiment/1.0 (personal read-only dashboard)',
                                            'Accept': 'application/json'})
            with urlopen(request, timeout=25) as response:
                return json.load(response)
        except HTTPError as exc:
            if exc.code not in (429, 500, 502, 503, 504) or attempt == 2:
                raise
        except (URLError, TimeoutError):
            if attempt == 2:
                raise
        time.sleep(2 ** attempt)


def event_day(event):
    match = re.fullmatch(r'xauusd-up-or-down-on-([a-z]+)-(\d{1,2})-(\d{4})', str(event.get('slug', '')))
    if not match or match[1] not in MONTHS:
        raise ValueError('Unexpected gold daily event slug')
    return datetime(int(match[3]), MONTHS[match[1]], int(match[2]), tzinfo=ET).date()


def event_end(event):
    day = event_day(event)
    expected = datetime.combine(day, walltime(17), ET).astimezone(UTC)
    actual = timestamp(event.get('endDate'), 'event endDate')
    if actual != expected:
        raise ValueError('Event expiry disagrees with market date / 5pm ET; review source rules')
    return day, actual


def parse_outcomes(market):
    def array(value):
        result = json.loads(value) if isinstance(value, str) else value
        if not isinstance(result, list) or len(result) != 2:
            raise ValueError('Expected exactly two outcomes, prices and token IDs')
        return result
    labels, prices, tokens = [array(market.get(key)) for key in ('outcomes', 'outcomePrices', 'clobTokenIds')]
    if not all(isinstance(label, str) for label in labels) or set(labels) != {'Up', 'Down'}:
        raise ValueError('Expected one Up and one Down label')
    if not all(isinstance(t, str) and t.isdigit() for t in tokens) or len(set(tokens)) != 2:
        raise ValueError('Invalid/distinct outcome token IDs required')
    outcomes = {label: {'price': number(price, label, maximum=1), 'token_id': token}
                for label, price, token in zip(labels, prices, tokens)}
    if abs(sum(item['price'] for item in outcomes.values()) - 1) > 0.02:
        raise ValueError('Outcome prices do not sum close to 1; refusing to normalize')
    return outcomes


def eligible(event, now):
    if event.get('closed') is not False or event.get('active') is not True or event.get('archived') is True:
        return False
    _, end = event_end(event)
    return now < end <= now + timedelta(days=10)


def discover_event(now):
    series = get_json(f'{GAMMA}/series/{SERIES_ID}')
    if str(series.get('id')) != SERIES_ID or series.get('slug') != SERIES_SLUG:
        raise ValueError('Gold series identity changed')
    if not isinstance(series.get('events'), list):
        raise ValueError('Gold series has no event listing')
    candidates = [event for event in series['events'] if eligible(event, now)]
    candidates.sort(key=lambda event: event_end(event)[1])
    if not candidates:
        raise ValueError('No current or next unexpired daily gold event is listed')
    if len(candidates) > 1 and event_day(candidates[0]) == event_day(candidates[1]):
        raise ValueError('Ambiguous daily gold events')
    chosen = candidates[0]
    event = get_json(f'{GAMMA}/events/{chosen["id"]}')
    if str(event.get('id')) != str(chosen['id']) or event.get('slug') != chosen['slug'] or not eligible(event, now):
        raise ValueError('Selected event changed during discovery')
    memberships = event.get('series')
    if memberships and not any(str(item.get('id')) == SERIES_ID and item.get('slug') == SERIES_SLUG for item in memberships):
        raise ValueError('Event has unexpected series membership')
    markets = [m for m in event.get('markets', []) if m.get('closed') is False and m.get('active') is True]
    if len(markets) != 1:
        raise ValueError('Expected exactly one active daily gold market')
    market = markets[0]
    if market.get('slug') != event['slug'] or timestamp(market.get('endDate'), 'market endDate') != event_end(event)[1]:
        raise ValueError('Market identity / expiry disagrees with event')
    rules = str(market.get('description', '')).lower()
    if not all(term in rules for term in ('pyth', 'close', '5:00 pm et', 'most recent prior trading day')):
        raise ValueError('Daily gold close-to-close resolution rules changed; review required')
    if not market.get('id') or not re.fullmatch(r'0x[0-9a-fA-F]{64}', str(market.get('conditionId', ''))):
        raise ValueError('Missing market / condition identity')
    return event, market


def parse_book(book, token, condition, now):
    if book.get('asset_id') != token or book.get('market') != condition:
        raise ValueError('Order-book token / condition mismatch')
    raw_stamp = number(book.get('timestamp'), 'order-book timestamp')
    stamp = datetime.fromtimestamp(raw_stamp / 1000 if raw_stamp > 100_000_000_000 else raw_stamp, UTC)
    if stamp.year < 2020 or stamp > now + timedelta(minutes=5):
        raise ValueError('Implausible order-book timestamp')
    sides = {}
    for side in ('bids', 'asks'):
        if not isinstance(book.get(side), list):
            raise ValueError(f'Missing book {side}')
        prices = []
        for level in book[side]:
            price = number(level.get('price'), f'{side} price', maximum=1)
            if number(level.get('size'), f'{side} size') > 0:
                prices.append(price)
        sides[side] = prices
    bid, ask = max(sides['bids'], default=None), min(sides['asks'], default=None)
    if bid is not None and ask is not None and ask < bid:
        raise ValueError('Crossed order book')
    return {'token_id': token, 'timestamp_utc': iso(stamp), 'hash': book.get('hash'),
            'best_bid': bid, 'best_ask': ask, 'spread': round(ask - bid, 10) if bid is not None and ask is not None else None,
            'last_trade_price': number(book.get('last_trade_price'), 'last trade', optional=True, maximum=1)}


def schedule_context(environ, now):
    result = {'trigger': environ.get('GITHUB_EVENT_NAME', 'local'), 'scheduled_for_utc': None,
              'schedule_basis': None, 'delay_seconds': None, 'collection_key': None}
    if environ.get('GITHUB_RUN_ID'):
        result['collection_key'] = 'github-run:' + environ['GITHUB_RUN_ID']
    if result['trigger'] == 'schedule':
        created = timestamp(environ.get('RUN_CREATED_AT'), 'workflow creation time', now)
        local = created.astimezone(UK)
        target = datetime.combine(local.date(), walltime(9), UK)
        if target > local:
            target -= timedelta(days=1)
        result.update(scheduled_for_utc=iso(target), schedule_basis='inferred_from_run_created_at',
                      delay_seconds=max(0, int((now - target.astimezone(UTC)).total_seconds())))
    return result


def build_record(event, market, started, context):
    outcomes = parse_outcomes(market)
    day, end = event_end(event)
    updated = timestamp(market.get('updatedAt'), 'market updatedAt', utcnow())
    if updated.year < 2020:
        raise ValueError('Implausibly old market updatedAt')
    flags, books = [], {}
    for label, item in outcomes.items():
        try:
            raw = get_json(CLOB + '/book?' + urlencode({'token_id': item['token_id']}))
            books[label] = parse_book(raw, item['token_id'], market['conditionId'], utcnow())
        except HTTPError as exc:
            if exc.code != 404:
                raise
            books[label] = None
            flags.append(f'{label} order book unavailable (HTTP 404); spread unknown.')
    captured = utcnow()
    if captured >= end:
        raise ValueError('Market expired during collection; no observation saved')
    volume = number(market.get('volumeNum', market.get('volume')), 'volume', optional=True)
    liquidity = number(market.get('liquidityNum', market.get('liquidity')), 'liquidity', optional=True)
    for name, value in [('Trading volume', volume), ('Liquidity', liquidity)]:
        if value is None:
            flags.append(f'{name} unavailable.')
        elif value < 1000:
            flags.append(f'{name} is low (under $1,000).')
    if market.get('ready') is False:
        flags.append('Market metadata reports ready=false.')
    if market.get('acceptingOrders') is not True:
        flags.append('Market is not confirmed as accepting orders.')
    if captured - updated > timedelta(hours=30):
        flags.append('Market metadata updatedAt is over 30 hours old; it is not a trade timestamp.')
    for label, book in books.items():
        if book:
            if book['spread'] is None:
                flags.append(f'{label} order book is missing a bid or ask; spread unknown.')
            elif book['spread'] > 0.10:
                flags.append(f'{label} bid/ask spread exceeds 10 cents.')
            if captured - timestamp(book['timestamp_utc']) > timedelta(hours=1):
                flags.append(f'{label} order-book timestamp is over an hour old.')
    if context['scheduled_for_utc']:
        context = dict(context, delay_seconds=max(0, int((captured - timestamp(context['scheduled_for_utc'])).total_seconds())))
        flags.append('9am target inferred from workflow creation time; observation uses actual fetch time.')
    observed = iso(captured)
    record = {'schema_version': 2, 'source': 'Polymarket',
              'measurement': 'Source-reported daily Up/Down contract prices; market-implied probabilities, not trader positioning',
              'series_id': SERIES_ID, 'series_slug': SERIES_SLUG,
              'event_id': str(event['id']), 'market_id': str(market['id']), 'condition_id': market['conditionId'],
              'market_title': market.get('question') or event.get('title'), 'market_date': day.isoformat(),
              'market_slug': event['slug'], 'market_url': 'https://polymarket.com/event/' + event['slug'],
              'ends_at_utc': iso(end), 'observation_started_at_utc': iso(started), 'retrieved_at_utc': observed,
              'source_updated_at_utc': iso(updated), 'up': outcomes['Up']['price'], 'down': outcomes['Down']['price'],
              'volume_usd': volume, 'liquidity_usd': liquidity, 'ready': market.get('ready'),
              'accepting_orders': market.get('acceptingOrders'), 'orderbooks': books, 'flags': flags, **context}
    record['observation_id'] = hashlib.sha256(f'Polymarket:{market["id"]}:{observed}'.encode()).hexdigest()
    return record


def load_history(data):
    records = []
    if (data / 'history.jsonl').exists():
        for line in (data / 'history.jsonl').read_text(encoding='utf-8').splitlines():
            if line.strip():
                record = json.loads(line)
                if record.get('schema_version') != 2 or not record.get('observation_id'):
                    raise ValueError('Invalid canonical history; refusing to overwrite it')
                records.append(record)
    return records


def atomic_write(path, content):
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(path.suffix + '.tmp')
    temporary.write_text(content, encoding='utf-8', newline='')
    temporary.replace(path)


def write_json(path, value):
    atomic_write(path, json.dumps(value, indent=2, ensure_ascii=False, allow_nan=False) + '\n')


def save(record, data=DATA):
    records = load_history(data)
    duplicate = next((old for old in records if old['observation_id'] == record['observation_id']
                      or (record.get('collection_key') and old.get('collection_key') == record['collection_key'])
                      or (record.get('scheduled_for_utc') and old.get('scheduled_for_utc') == record['scheduled_for_utc'])), None)
    if duplicate:
        return duplicate
    records.append(record)
    atomic_write(data / 'history.jsonl', ''.join(json.dumps(row, ensure_ascii=False, allow_nan=False) + '\n' for row in records))
    fields = ['observation_id', 'retrieved_at_utc', 'source', 'market_date', 'market_slug', 'up', 'down',
              'volume_usd', 'liquidity_usd', 'source_updated_at_utc', 'scheduled_for_utc', 'delay_seconds', 'market_url']
    output = io.StringIO(newline='')
    writer = csv.DictWriter(output, fieldnames=fields, extrasaction='ignore')
    writer.writeheader()
    writer.writerows(records)
    atomic_write(data / 'history.csv', output.getvalue())
    write_json(data / 'latest.json', max(records, key=lambda row: timestamp(row['retrieved_at_utc'])))
    return record


def main(data=DATA, environ=None):
    environ = os.environ if environ is None else environ
    started = utcnow()
    context = {'trigger': environ.get('GITHUB_EVENT_NAME', 'local'), 'scheduled_for_utc': None, 'delay_seconds': None}
    try:
        context = schedule_context(environ, started)
        records = load_history(data)
        old = next((r for r in records if (context.get('collection_key') and r.get('collection_key') == context['collection_key'])
                    or (context.get('scheduled_for_utc') and r.get('scheduled_for_utc') == context['scheduled_for_utc'])), None)
        if old:
            write_json(data / 'latest.json', max(records, key=lambda row: timestamp(row['retrieved_at_utc'])))
            write_json(data / 'status.json', {'ok': True, 'attempted_at_utc': iso(started), 'completed_at_utc': iso(utcnow()),
                       'error': None, 'deduplicated': True, 'observation_id': old['observation_id'], **context})
            print('Existing successful collection retained; no duplicate observation added.')
            return 0
        event, market = discover_event(started)
        record = build_record(event, market, started, context)
        if (data / 'history.csv').exists() and not (data / 'history.jsonl').exists():
            backup = data / 'history.legacy.csv'
            if backup.exists():
                raise ValueError('Legacy backup exists; history reconciliation required')
            atomic_write(backup, (data / 'history.csv').read_text(encoding='utf-8'))
        saved = save(record, data)
        write_json(data / 'status.json', {'ok': True, 'attempted_at_utc': iso(started), 'completed_at_utc': iso(utcnow()),
                   'error': None, 'observation_id': saved['observation_id'], **context,
                   'delay_seconds': saved.get('delay_seconds')})
        print(f'Saved {record["market_slug"]}: Up {record["up"]:.1%}, Down {record["down"]:.1%}; actual observation {record["retrieved_at_utc"]}')
        return 0
    except Exception as exc:
        message = str(exc) if isinstance(exc, ValueError) else f'{type(exc).__name__}: source collection failed'
        write_json(data / 'status.json', {'ok': False, 'attempted_at_utc': iso(started), 'completed_at_utc': iso(utcnow()),
                   'error': message[:300], **context})
        print(f'Collection failed: {message[:300]}. Last successful observation retained.', file=sys.stderr)
        return 1


if __name__ == '__main__':
    sys.exit(main())
