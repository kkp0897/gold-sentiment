"""Publish one attributed XOOMAR gold excerpt, not an API mirror or history feed."""
import html
import math
import os
import sys
from datetime import timedelta
from collector import DATA, get_json, iso, timestamp, utcnow, atomic_write, write_json

URL = 'https://xoomar.com/api/markets/sentiment'


def render(payload, captured):
    rows = payload.get('data', {}).get('data')
    if not isinstance(rows, list):
        raise ValueError('XOOMAR response has no asset list')
    gold = [row for row in rows if row.get('slug') == 'gold']
    if len(gold) != 1 or gold[0].get('kind') != 'commodity':
        raise ValueError('Expected exactly one gold commodity reading')
    gold = gold[0]
    score = gold.get('compositeScore')
    if isinstance(score, bool) or not isinstance(score, (int, float)) or not math.isfinite(score) or not -1 <= score <= 1:
        raise ValueError('Invalid XOOMAR gold composite score')
    source = timestamp(gold.get('timestamp'), 'XOOMAR gold timestamp', captured)
    if source.year < 2020:
        raise ValueError('Implausible XOOMAR timestamp')
    attribution = payload.get('meta', {}).get('sourceAttribution')
    if not isinstance(attribution, str) or not attribution.strip() or len(attribution) > 3000:
        raise ValueError('XOOMAR source attribution is missing or invalid')
    esc = html.escape
    direction = 'Positive' if score > 0 else 'Negative' if score < 0 else 'Neutral'
    crowd = gold.get('crowdLayer', {}).get('score')
    note = 'No crowd-positioning reading was supplied for gold.' if crowd is None else 'Crowd positioning is one component of this composite.'
    # This small, attributed figure is the only data excerpt published. Never save the full response.
    return f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>:root{{color-scheme:dark;font:16px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#f3f5fa;background:#1b2535}}body{{margin:0;padding:2px}}p{{margin:10px 0}}.score{{font-size:2.5rem;font-weight:750;color:#efcb77;margin:0}}.secondary,details{{font-size:.875rem;color:#b8c5d8}}a{{color:#b4d0ff}}.warning{{color:#ffdfa9}}time{{font-variant-numeric:tabular-nums}}summary{{cursor:pointer}}</style></head>
<body data-source-time="{esc(iso(source))}" data-observed-time="{esc(iso(captured))}">
<figure style="margin:0"><figcaption>Gold composite · {direction.lower()} score</figcaption><p class="score">{score:+.3f}</p>
<p class="secondary">Scale −1 to +1. This is a composite indicator, not an Up probability or a percentage of traders.</p>
<p class="secondary">Source time: <time datetime="{esc(iso(source))}">{source.strftime('%d %b %Y, %H:%M:%S')} UTC</time><br>Collected: <time>{captured.strftime('%d %b %Y, %H:%M:%S')} UTC</time></p>
<p id="age" class="warning" role="status"></p><p class="secondary">{esc(note)} News and positioning inputs can have different ages; a refreshed score does not refresh weekly COT data.</p>
<p class="secondary"><a href="https://xoomar.com/markets/sentiment/gold" target="_blank" rel="noopener noreferrer">Data: XOOMAR</a> · Attributed excerpt for personal research.</p>
<details><summary>Underlying source credit</summary><p>{esc(attribution)}</p></details></figure>
<script>function age(){{const n=Date.now(),s=Date.parse(document.body.dataset.sourceTime),o=Date.parse(document.body.dataset.observedTime);document.getElementById('age').textContent=n-s>30*3600000||n-o>30*3600000?'Stale: source or collection time is over 30 hours old.':s>n+300000||o>n+300000?'Timestamp is in the future; check the record and device clock.':'';}}age();setInterval(age,60000);</script>
</body></html>'''


def main(data=DATA):
    started = utcnow()
    try:
        payload = get_json(URL)
        captured = utcnow()
        excerpt = render(payload, captured)
        atomic_write(data / 'xoomar.html', excerpt)
        write_json(data / 'xoomar-status.json', {'ok': True, 'attempted_at_utc': iso(started),
                   'completed_at_utc': iso(captured), 'error': None,
                   'collection_key': 'github-run:' + os.environ['GITHUB_RUN_ID'] if os.environ.get('GITHUB_RUN_ID') else None})
        print('Published validated attributed gold excerpt from XOOMAR; raw response discarded.')
        return 0
    except Exception as exc:
        message = str(exc) if isinstance(exc, ValueError) else type(exc).__name__ + ': XOOMAR collection failed'
        write_json(data / 'xoomar-status.json', {'ok': False, 'attempted_at_utc': iso(started),
                   'completed_at_utc': iso(utcnow()), 'error': message[:300],
                   'collection_key': 'github-run:' + os.environ['GITHUB_RUN_ID'] if os.environ.get('GITHUB_RUN_ID') else None})
        print('XOOMAR failed; previous excerpt retained: ' + message[:300], file=sys.stderr)
        return 1


if __name__ == '__main__':
    sys.exit(main())
