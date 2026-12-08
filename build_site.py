"""Package only explicitly public assets. Repository/config files stay out of Pages."""
from pathlib import Path
import shutil

ROOT = Path(__file__).resolve().parent
SITE = ROOT / 'site'
SITE.mkdir(exist_ok=True)
for name in ('index.html', 'app.js', 'source-model.js', 'kitco-survey.js', 'source-schema.json', 'style.css', 'icon.svg', 'manifest.webmanifest'):
    shutil.copyfile(ROOT / name, SITE / name)
(SITE / 'data').mkdir(exist_ok=True)
for name in ('latest.json', 'status.json', 'history.jsonl', 'history.csv', 'xoomar.html', 'xoomar-status.json', 'verified-snapshots.json', 'myfxbook-snapshot.json', 'kitco-survey.json', 'snapshot-history.jsonl', 'refresh-status.json'):
    source = ROOT / 'data' / name
    if source.exists():
        shutil.copyfile(source, SITE / 'data' / name)
(SITE / '.nojekyll').touch()
print('Public dashboard packaged in site/')
