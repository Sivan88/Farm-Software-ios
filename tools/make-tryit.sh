#!/bin/sh
# Makes the try-it page from the real app: same files, sample farm only, nothing kept.
# Use: sh tools/make-tryit.sh <new folder>
set -e
cd "$(dirname "$0")/.."
out="$1"; [ -n "$out" ] && [ ! -e "$out" ] || { echo "Give the name of a folder that does not exist yet."; exit 1; }
mkdir -p "$out"; cp -r www/app.css www/js "$out/"
python3 - "$out" <<'P'
import sys, re
s = open('www/index.html', encoding='utf8').read()
s = re.sub(r'<!-- The app may only.*?>\n<meta http-equiv.*?>\n', '', s, flags=re.S)
s = re.sub(r'<link rel="(manifest|apple-touch-icon|icon)".*?>\n', '', s)
s = s.replace('<title>Farm Manager</title>', '<title>Farm manager try-it</title>\n<meta name="claude:search" content="A phone-sized farm management app with a sample vegetable farm. A person adds sales, expenses, picking, sprays and tasks, and sees each crop\'s profit and which beds are safe to pick. Made-up weather shows rain, wind, and advice on spraying and watering. Red soil beds with growing plants, green buttons, five tabs. Also: farm accounts, crop diary, farm to-do list, farm weather.">')
s = s.replace('<script src="js/core.js">', '<script>window.FARM_DEMO = true;</script>\n<script src="js/core.js">')
assert 'FARM_DEMO' in s and 'Content-Security' not in s and 'manifest' not in s
open(sys.argv[1] + '/index.html', 'w', encoding='utf8').write(s)
P
