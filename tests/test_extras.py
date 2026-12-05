import copy
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from datetime import datetime, timezone
import collect_extras as extras


class ExcerptTests(unittest.TestCase):
    def setUp(self):
        self.now = datetime(2026, 12, 5, 16, tzinfo=timezone.utc)
        self.payload = {'meta': {'sourceAttribution': 'Source <credit>'}, 'data': {'data': [
            {'slug': 'gold', 'kind': 'commodity', 'timestamp': '2026-12-05T15:55:00Z',
             'compositeScore': -0.2, 'crowdLayer': {'score': None}},
            {'slug': 'btc', 'private_unpublished_field': 'must-not-be-published'}]}}

    def test_only_attributed_gold_figure_is_published(self):
        output = extras.render(self.payload, self.now)
        self.assertIn('-0.200', output)
        self.assertIn('Source &lt;credit&gt;', output)
        self.assertIn('No crowd-positioning reading', output)
        self.assertIn('2026-12-05T15:55:00', output)
        self.assertIn('Data: XOOMAR', output)
        self.assertNotIn('must-not-be-published', output)
        self.assertNotIn('compositeScore', output)

    def test_invalid_scores_do_not_become_zero(self):
        for value in (None, True, float('nan'), float('inf'), 1.1, '0.2'):
            with self.subTest(value=value):
                payload = copy.deepcopy(self.payload)
                payload['data']['data'][0]['compositeScore'] = value
                with self.assertRaises(ValueError):
                    extras.render(payload, self.now)

    def test_identity_and_timestamp_and_attribution_required(self):
        changes = [('slug', 'silver'), ('kind', 'crypto'), ('timestamp', '2026-12-06T16:00:00Z')]
        for key, value in changes:
            payload = copy.deepcopy(self.payload)
            payload['data']['data'][0][key] = value
            with self.assertRaises(ValueError):
                extras.render(payload, self.now)
        payload = copy.deepcopy(self.payload)
        payload['meta'] = {}
        with self.assertRaises(ValueError):
            extras.render(payload, self.now)

    def test_failure_preserves_prior_figure_and_reports_status(self):
        with tempfile.TemporaryDirectory() as tmp:
            data = Path(tmp)
            (data/'xoomar.html').write_text('prior successful excerpt')
            with patch.object(extras, 'get_json', side_effect=TimeoutError), patch.object(extras, 'utcnow', return_value=self.now):
                self.assertEqual(extras.main(data), 1)
            self.assertEqual((data/'xoomar.html').read_text(), 'prior successful excerpt')
            self.assertFalse(json.loads((data/'xoomar-status.json').read_text())['ok'])

    def test_success_saves_no_raw_response_or_history(self):
        with tempfile.TemporaryDirectory() as tmp:
            data = Path(tmp)
            with patch.object(extras, 'get_json', return_value=self.payload), patch.object(extras, 'utcnow', return_value=self.now):
                self.assertEqual(extras.main(data), 0)
            self.assertEqual({p.name for p in data.iterdir()}, {'xoomar.html','xoomar-status.json'})
            self.assertTrue(json.loads((data/'xoomar-status.json').read_text())['ok'])
