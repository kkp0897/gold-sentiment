"""Offline checks for source identity, honest timestamps, and durable observations."""
import copy
import io
import json
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import patch
from urllib.error import HTTPError, URLError

import collector as c


NOW = datetime(2026, 12, 5, 15, 0, tzinfo=timezone.utc)
CONDITION = '0x' + 'a' * 64


def make_event(day='2026-12-07', event_id='700'):
    date = datetime.fromisoformat(day).date()
    month = next(name for name, index in c.MONTHS.items() if index == date.month)
    slug = f'xauusd-up-or-down-on-{month}-{date.day}-{date.year}'
    end = c.iso(datetime.combine(date, c.walltime(17), c.ET))
    market = {
        'id': '900', 'conditionId': CONDITION, 'slug': slug,
        'question': 'Gold daily direction?', 'active': True, 'closed': False,
        'archived': False, 'endDate': end, 'updatedAt': c.iso(NOW - timedelta(minutes=10)),
        'description': 'Pyth close at 5:00 PM ET compared with the most recent prior trading day.',
        'outcomes': '["Up", "Down"]', 'outcomePrices': '["0.35", "0.65"]',
        'clobTokenIds': '["101", "202"]', 'volumeNum': 2400, 'liquidityNum': 1300,
        'ready': True, 'acceptingOrders': True,
    }
    return {'id': event_id, 'slug': slug, 'title': 'Gold daily direction',
            'active': True, 'closed': False, 'archived': False, 'endDate': end,
            'series': [{'id': c.SERIES_ID, 'slug': c.SERIES_SLUG}], 'markets': [market]}


def make_book(token='101', now=NOW):
    return {'asset_id': token, 'market': CONDITION,
            'timestamp': str(int(now.timestamp() * 1000)), 'hash': 'book-hash',
            'bids': [{'price': '0.30', 'size': '12'}, {'price': '0.34', 'size': '2'}],
            'asks': [{'price': '0.40', 'size': '5'}, {'price': '0.36', 'size': '10'}],
            'last_trade_price': '0.35'}


def context(**values):
    return {'trigger': 'local', 'scheduled_for_utc': None, 'schedule_basis': None,
            'delay_seconds': None, 'collection_key': None, **values}


def make_record(observed=NOW, **values):
    event = make_event()
    with patch.object(c, 'utcnow', return_value=observed), patch.object(
            c, 'get_json', side_effect=lambda url: make_book('101' if '101' in url else '202', observed)):
        record = c.build_record(event, event['markets'][0], observed, context())
    record.update(values)
    return record


class OutcomeTests(unittest.TestCase):
    def setUp(self):
        self.market = make_event()['markets'][0]

    def test_labels_control_mapping_when_source_order_reverses(self):
        self.market.update(outcomes='["Down", "Up"]', outcomePrices='["0.65", "0.35"]',
                           clobTokenIds='["202", "101"]')
        result = c.parse_outcomes(self.market)
        self.assertEqual(result['Up'], {'price': .35, 'token_id': '101'})
        self.assertEqual(result['Down'], {'price': .65, 'token_id': '202'})

    def test_arrays_may_arrive_already_decoded(self):
        self.market.update(outcomes=['Up', 'Down'], outcomePrices=[.35, .65], clobTokenIds=['101', '202'])
        self.assertEqual(c.parse_outcomes(self.market)['Up']['price'], .35)

    def test_invalid_nonfinite_null_boolean_and_out_of_range_prices_fail(self):
        for invalid in (None, True, '', 'NaN', 'Infinity', float('-inf'), -.01, 1.01):
            with self.subTest(price=invalid):
                self.market['outcomePrices'] = [invalid, .65]
                with self.assertRaises(ValueError):
                    c.parse_outcomes(self.market)

    def test_ambiguous_labels_missing_arrays_and_duplicate_tokens_fail(self):
        for field, value in [('outcomes', ['Up', 'Up']), ('outcomes', ['Yes', 'No']),
                             ('outcomes', ['up', 'Down']), ('outcomePrices', [.35]),
                             ('clobTokenIds', ['101', '101']), ('clobTokenIds', ['101', None])]:
            with self.subTest(field=field, value=value):
                market = copy.deepcopy(self.market)
                market[field] = value
                with self.assertRaises(ValueError):
                    c.parse_outcomes(market)

    def test_inconsistent_total_is_rejected_without_normalizing(self):
        self.market['outcomePrices'] = [.3, .6]
        with self.assertRaisesRegex(ValueError, 'refusing to normalize'):
            c.parse_outcomes(self.market)


class TimestampAndDiscoveryTests(unittest.TestCase):
    def test_timestamps_require_timezone_and_reject_future_sources(self):
        for value in (None, '2026-12-05T14:00:00', '2026-12-05T15:06:00Z'):
            with self.subTest(value=value), self.assertRaises(ValueError):
                c.timestamp(value, now=NOW)
        self.assertEqual(c.timestamp('2026-12-05T10:00:00-05:00'), NOW)

    def test_expiry_uses_eastern_dst_not_fixed_utc_hour(self):
        cases = [('2026-03-06', 22), ('2026-03-09', 21), ('2026-10-30', 21), ('2026-11-02', 22)]
        for day, utc_hour in cases:
            with self.subTest(day=day):
                self.assertEqual(c.event_end(make_event(day))[1].hour, utc_hour)

    def test_expiry_inconsistent_with_slug_date_fails(self):
        event = make_event()
        event['endDate'] = '2026-12-07T21:00:00Z'
        with self.assertRaisesRegex(ValueError, 'expiry disagrees'):
            c.event_end(event)

    def discover(self, events, now=NOW, selected=None):
        series = {'id': c.SERIES_ID, 'slug': c.SERIES_SLUG, 'events': events}
        selected = selected or min(events, key=lambda event: event['endDate'])
        with patch.object(c, 'get_json', side_effect=[series, selected]) as fetch:
            result = c.discover_event(now)
        return result, fetch

    def test_weekend_discovers_next_listed_event_from_unsorted_series(self):
        monday, tuesday = make_event(), make_event('2026-12-08', '701')
        friday = make_event('2026-12-04', '699')
        (event, market), fetch = self.discover([tuesday, friday, monday], selected=monday)
        self.assertEqual(event['id'], '700')
        self.assertEqual(market['slug'], monday['slug'])
        self.assertEqual(fetch.call_args_list[1].args[0], c.GAMMA + '/events/700')

    def test_same_day_event_precedes_next_day_and_expired_event_is_excluded(self):
        friday = make_event('2026-12-04', '699')
        monday = make_event()
        (event, _), _ = self.discover([monday, friday],
                                      now=datetime(2026, 12, 4, 21, 59, tzinfo=c.UTC), selected=friday)
        self.assertEqual(event['id'], '699')
        (event, _), _ = self.discover([friday, monday],
                                      now=datetime(2026, 12, 4, 22, 0, tzinfo=c.UTC), selected=monday)
        self.assertEqual(event['id'], '700')

    def test_series_identity_ambiguity_and_changed_event_fail(self):
        event = make_event()
        scenarios = [
            ([{'id': 'wrong', 'slug': c.SERIES_SLUG, 'events': [event]}], 'identity changed'),
            ([{'id': c.SERIES_ID, 'slug': c.SERIES_SLUG, 'events': [event, make_event(event_id='701')]}], 'Ambiguous'),
            ([{'id': c.SERIES_ID, 'slug': c.SERIES_SLUG, 'events': [event]}, make_event(event_id='702')], 'changed during'),
            ([{'id': c.SERIES_ID, 'slug': c.SERIES_SLUG, 'events': []}], 'No current or next'),
        ]
        for responses, error in scenarios:
            with self.subTest(error=error), patch.object(c, 'get_json', side_effect=responses):
                with self.assertRaisesRegex(ValueError, error):
                    c.discover_event(NOW)

    def test_changed_resolution_rules_do_not_silently_collect(self):
        event = make_event()
        event['markets'][0]['description'] = 'Different settlement rule'
        with self.assertRaisesRegex(ValueError, 'rules changed'):
            self.discover([event], selected=event)


class BookAndRecordTests(unittest.TestCase):
    def test_unsorted_book_uses_best_prices_and_ignores_zero_size(self):
        book = make_book()
        book['bids'].append({'price': '.99', 'size': '0'})
        result = c.parse_book(book, '101', CONDITION, NOW)
        self.assertEqual(result['best_bid'], .34)
        self.assertEqual(result['best_ask'], .36)
        self.assertEqual(result['spread'], .02)
        self.assertEqual(c.timestamp(result['timestamp_utc']), NOW)

    def test_book_timestamp_accepts_seconds_and_milliseconds(self):
        for scale in (1, 1000):
            book = make_book()
            book['timestamp'] = str(int(NOW.timestamp() * scale))
            with self.subTest(scale=scale):
                self.assertEqual(c.timestamp(c.parse_book(book, '101', CONDITION, NOW)['timestamp_utc']), NOW)

    def test_book_identity_crossing_and_implausible_timestamp_fail(self):
        for change in ({'asset_id': '999'}, {'market': 'other'}, {'timestamp': '1'},
                       {'timestamp': str(int((NOW + timedelta(minutes=6)).timestamp() * 1000))},
                       {'asks': [{'price': '.2', 'size': '1'}]}):
            book = make_book()
            book.update(change)
            with self.subTest(change=change), self.assertRaises(ValueError):
                c.parse_book(book, '101', CONDITION, NOW)

    def test_missing_side_means_unknown_spread_and_no_invented_midpoint(self):
        book = make_book()
        book['bids'] = []
        result = c.parse_book(book, '101', CONDITION, NOW)
        self.assertIsNone(result['best_bid'])
        self.assertIsNone(result['spread'])
        self.assertEqual(result['best_ask'], .36)

    def test_record_retains_source_time_and_actual_observation_time(self):
        record = make_record()
        self.assertEqual(record['up'], .35)
        self.assertEqual(record['down'], .65)
        self.assertEqual(c.timestamp(record['retrieved_at_utc']), NOW)
        self.assertEqual(c.timestamp(record['source_updated_at_utc']), NOW - timedelta(minutes=10))
        self.assertEqual(record['market_date'], '2026-12-07')

    def test_stale_low_activity_and_missing_book_are_explicit_flags(self):
        event = make_event()
        market = event['markets'][0]
        market.update(updatedAt=c.iso(NOW - timedelta(hours=31)), volumeNum=0,
                      liquidityNum=None, acceptingOrders=False)
        def source(url):
            if '101' in url:
                raise HTTPError(url, 404, 'missing', {}, None)
            return make_book('202', NOW - timedelta(hours=2))
        with patch.object(c, 'utcnow', return_value=NOW), patch.object(c, 'get_json', side_effect=source):
            record = c.build_record(event, market, NOW, context())
        self.assertIsNone(record['orderbooks']['Up'])
        self.assertEqual(record['volume_usd'], 0)
        self.assertIsNone(record['liquidity_usd'])
        flags = ' '.join(record['flags'])
        for expected in ('HTTP 404', 'volume is low', 'Liquidity unavailable', '30 hours old', 'hour old', 'accepting orders'):
            self.assertIn(expected, flags)

    def test_future_source_metadata_and_expiry_during_fetch_are_rejected(self):
        event = make_event()
        event['markets'][0]['updatedAt'] = c.iso(NOW + timedelta(minutes=6))
        with patch.object(c, 'utcnow', return_value=NOW), self.assertRaisesRegex(ValueError, 'future'):
            c.build_record(event, event['markets'][0], NOW, context())
        event = make_event()
        expiry = c.event_end(event)[1]
        with patch.object(c, 'utcnow', return_value=expiry), patch.object(
                c, 'get_json', side_effect=lambda url: make_book('101' if '101' in url else '202', expiry)):
            with self.assertRaisesRegex(ValueError, 'expired during collection'):
                c.build_record(event, event['markets'][0], NOW, context())


class ScheduleAndStorageTests(unittest.TestCase):
    def test_nine_am_uk_target_tracks_both_dst_boundaries(self):
        cases = [('2026-03-28T09:04:00Z', '2026-03-28T09:00:00Z'),
                 ('2026-03-29T08:04:00Z', '2026-03-29T08:00:00Z'),
                 ('2026-10-24T08:04:00Z', '2026-10-24T08:00:00Z'),
                 ('2026-10-25T09:04:00Z', '2026-10-25T09:00:00Z')]
        for created, target in cases:
            with self.subTest(created=created):
                result = c.schedule_context({'GITHUB_EVENT_NAME': 'schedule', 'RUN_CREATED_AT': created},
                                            c.timestamp(created))
                self.assertEqual(c.timestamp(result['scheduled_for_utc']), c.timestamp(target))
                self.assertEqual(result['delay_seconds'], 240)

    def test_overnight_rerun_keeps_original_run_creation_anchor(self):
        environment = {'GITHUB_EVENT_NAME': 'schedule', 'GITHUB_RUN_ID': '12345',
                       'RUN_CREATED_AT': '2026-12-05T09:11:00Z'}
        initial = c.schedule_context(environment, c.timestamp('2026-12-05T09:12:00Z'))
        rerun = c.schedule_context(environment, c.timestamp('2026-12-06T10:00:00Z'))
        self.assertEqual(initial['scheduled_for_utc'], rerun['scheduled_for_utc'])
        self.assertEqual(rerun['collection_key'], 'github-run:12345')
        self.assertEqual(rerun['delay_seconds'], 25 * 3600)

    def test_after_midnight_delay_is_assigned_previous_target_and_never_backdated(self):
        now = c.timestamp('2026-12-06T00:05:00Z')
        result = c.schedule_context({'GITHUB_EVENT_NAME': 'schedule', 'RUN_CREATED_AT': c.iso(now)}, now)
        self.assertEqual(c.timestamp(result['scheduled_for_utc']), c.timestamp('2026-12-05T09:00:00Z'))
        record = make_record(now, **result)
        self.assertEqual(c.timestamp(record['retrieved_at_utc']), now)
        self.assertEqual(c.timestamp(record['scheduled_for_utc']), c.timestamp('2026-12-05T09:00:00Z'))

    def test_manual_runs_do_not_claim_a_scheduled_nine_am_observation(self):
        result = c.schedule_context({'GITHUB_EVENT_NAME': 'workflow_dispatch', 'GITHUB_RUN_ID': '42'}, NOW)
        self.assertIsNone(result['scheduled_for_utc'])
        self.assertIsNone(result['delay_seconds'])
        self.assertEqual(result['collection_key'], 'github-run:42')

    def test_scheduled_run_requires_immutable_creation_time(self):
        with self.assertRaisesRegex(ValueError, 'creation time'):
            c.schedule_context({'GITHUB_EVENT_NAME': 'schedule'}, NOW)

    def test_history_deduplicates_observation_run_and_nominal_schedule(self):
        with tempfile.TemporaryDirectory() as directory:
            data = Path(directory)
            first = make_record(collection_key='github-run:1', scheduled_for_utc='2026-12-05T09:00:00Z')
            c.save(first, data)
            for update in ({}, {'observation_id': 'new-id', 'collection_key': 'github-run:1', 'scheduled_for_utc': None},
                           {'observation_id': 'another-id', 'collection_key': 'github-run:2'}):
                duplicate = dict(first, **update)
                self.assertEqual(c.save(duplicate, data)['observation_id'], first['observation_id'])
            self.assertEqual(len(c.load_history(data)), 1)
            second = make_record(NOW + timedelta(minutes=5), collection_key='github-run:3')
            c.save(second, data)
            self.assertEqual(len(c.load_history(data)), 2)
            self.assertEqual(json.loads((data / 'latest.json').read_text())['observation_id'], second['observation_id'])
            self.assertEqual(len((data / 'history.csv').read_text().splitlines()), 3)

    def test_source_failure_preserves_latest_and_history_and_reports_failure(self):
        with tempfile.TemporaryDirectory() as directory:
            data = Path(directory)
            c.save(make_record(), data)
            before = {name: (data / name).read_bytes() for name in ('latest.json', 'history.jsonl', 'history.csv')}
            with patch.object(c, 'utcnow', return_value=NOW), patch.object(
                    c, 'discover_event', side_effect=URLError('offline')), redirect_stdout(io.StringIO()), redirect_stderr(io.StringIO()):
                result = c.main(data, {})
            self.assertEqual(result, 1)
            self.assertFalse(json.loads((data / 'status.json').read_text())['ok'])
            self.assertEqual(before, {name: (data / name).read_bytes() for name in before})

    def test_rerun_skips_network_and_retains_original_observation(self):
        with tempfile.TemporaryDirectory() as directory:
            data = Path(directory)
            first = make_record(collection_key='github-run:42')
            c.save(first, data)
            with patch.object(c, 'utcnow', return_value=NOW + timedelta(hours=2)), patch.object(
                    c, 'get_json', side_effect=AssertionError('Network must not be called')), redirect_stdout(io.StringIO()):
                result = c.main(data, {'GITHUB_EVENT_NAME': 'workflow_dispatch', 'GITHUB_RUN_ID': '42'})
            self.assertEqual(result, 0)
            self.assertEqual(len(c.load_history(data)), 1)
            self.assertTrue(json.loads((data / 'status.json').read_text())['deduplicated'])
            self.assertEqual(json.loads((data / 'latest.json').read_text())['retrieved_at_utc'], first['retrieved_at_utc'])

    def test_invalid_canonical_history_is_preserved(self):
        with tempfile.TemporaryDirectory() as directory:
            data = Path(directory)
            original = '{"schema_version": 1, "old": "preserve me"}\n'
            (data / 'history.jsonl').write_text(original)
            with patch.object(c, 'utcnow', return_value=NOW), redirect_stdout(io.StringIO()), redirect_stderr(io.StringIO()):
                self.assertEqual(c.main(data, {}), 1)
            self.assertEqual((data / 'history.jsonl').read_text(), original)
            self.assertFalse(json.loads((data / 'status.json').read_text())['ok'])


if __name__ == '__main__':
    unittest.main()
