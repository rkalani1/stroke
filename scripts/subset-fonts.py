#!/usr/bin/env python3
"""Write the smaller Public Sans and Bricolage Grotesque files in assets/fonts/.

    python3 -m venv /tmp/fonts && /tmp/fonts/bin/pip install fonttools==4.69.1 brotli==1.2.1
    /tmp/fonts/bin/python scripts/subset-fonts.py

The complete files come from Git (SOURCE is the last release that shipped them). Of each font the
characters in KEEP are kept, with every OpenType feature, name record and metric. The same tool
versions write the same bytes. IBM Plex Mono stays complete: "Plex" is a reserved font name, which a
changed font may not carry (assets/fonts/OFL.txt).

tests/font-subset.test.js fails when a shipped file contains a character that is missing here. Add
its range to KEEP, run this again and rebuild: the service worker checks the bytes of every font.
"""
import io
import subprocess
from pathlib import Path

from fontTools import subset

ROOT = Path(__file__).resolve().parent.parent
SOURCE = '7ba855252c9efddafd178955fec0edb025193b08'  # 7.15.3
FILES = ['bricolage-700', 'publicsans-italic-400', 'publicsans-normal-400',
         'publicsans-normal-500', 'publicsans-normal-600', 'publicsans-normal-700']
KEEP = ','.join([
    'U+0000-00FF',  # Basic Latin and Latin-1
    'U+0300-036F',  # combining marks: the ccmp, mark and mkmk features consist of them
    'U+0370-03FF',  # Greek
    'U+2000-209F',  # punctuation, superscripts and subscripts
    'U+20AC',       # euro sign
    'U+2100-22FF',  # letterlike symbols, fractions, arrows and math
    'U+2300-27BF',  # technical symbols, shapes and check marks
    'U+FB01-FB02',  # fi and fl, common in text pasted from a PDF
])


def features(font):
    return {record.FeatureTag for tag in ('GSUB', 'GPOS') for record in font[tag].table.FeatureList.FeatureRecord}


def shrink(data):
    options = subset.Options(flavor='woff2', layout_features=['*'], name_IDs=['*'], name_languages=['*'],
                             name_legacy=True, notdef_outline=True)
    font = subset.load_font(io.BytesIO(data), options)
    before = features(font)
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=set(subset.parse_unicodes(KEEP)) & set(font.getBestCmap()))
    subsetter.subset(font)
    if features(font) != before:
        raise SystemExit(f'OpenType features lost: {sorted(before - features(font))}')
    out = io.BytesIO()
    subset.save_font(font, out, options)
    return out.getvalue()


for name in FILES:
    path = f'assets/fonts/{name}.woff2'
    complete = subprocess.run(['git', 'show', f'{SOURCE}:{path}'], cwd=ROOT, check=True, capture_output=True).stdout
    small = shrink(complete)
    (ROOT / path).write_bytes(small)
    print(f'{path}: {len(complete):,} -> {len(small):,} B')
