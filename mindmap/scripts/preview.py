import json, urllib.request
from PIL import Image, ImageDraw, ImageFont

import os
BASE = (os.environ.get('MM_BASE') or 'http://127.0.0.1:50631').rstrip('/')
MAP = os.environ.get('MM_MAP') or 'main'
doc = json.load(urllib.request.urlopen(BASE + '/mindmap/state?map=' + MAP))['doc']
cards, links = doc['cards'], doc['links']
CW, CH = 232, 150
minx = min([c['x'] for c in cards] or [0]) - 60
miny = min([c['y'] for c in cards] or [0]) - 60
maxx = max([c['x'] + CW for c in cards] or [CW]) + 60
maxy = max([c['y'] + CH for c in cards] or [CH]) + 60
W, H = int(maxx - minx), int(maxy - miny)
COLORS = {'slate':'#64748b','sky':'#0ea5e9','emerald':'#10b981','amber':'#f59e0b','orange':'#f97316','rose':'#f43f5e','violet':'#8b5cf6','pink':'#ec4899'}
THEME = (__import__('os').environ.get('MM_THEME') or 'dark')
BG = '#13161b' if THEME == 'dark' else '#f6f7f9'
CARD_TEXT = '#eef1f7' if THEME == 'dark' else '#1f2328'
CARD_MUTED = '#b6bfcd' if THEME == 'dark' else '#57606a'
img = Image.new('RGB', (W, H), BG)
d = ImageDraw.Draw(img, 'RGBA')
font = ImageFont.truetype('C:/Windows/Fonts/msyh.ttc', 13)
bold = ImageFont.truetype('C:/Windows/Fonts/msyhbd.ttc', 13)
by_id = {c['id']: c for c in cards}

def wrap(text, f, width):
    lines, cur = [], ''
    for ch in text:
        if ch == '\n':
            lines.append(cur); cur = ''; continue
        if d.textlength(cur + ch, font=f) > width:
            lines.append(cur); cur = ch
        else:
            cur += ch
    if cur: lines.append(cur)
    return lines

for link in links:
    a, b = by_id.get(link['from']), by_id.get(link['to'])
    if not a or not b: continue
    x1, y1 = a['x'] - minx + CW, a['y'] - miny + CH / 2
    x2, y2 = b['x'] - minx, b['y'] - miny + CH / 2
    bend = max(36, abs(x2 - x1) * 0.5)
    pts = []
    for i in range(41):
        t = i / 40
        mt = 1 - t
        px = mt**3*x1 + 3*mt*mt*t*(x1+bend) + 3*mt*t*t*(x2-bend) + t**3*x2
        py = mt**3*y1 + 3*mt*mt*t*y1 + 3*mt*t*t*y2 + t**3*y2
        pts.append((px, py))
    d.line(pts, fill=COLORS.get(b['color'], '#64748b') + 'aa', width=2)

for c in cards:
    hexv = COLORS.get(c['color'], '#64748b')
    x, y = c['x'] - minx, c['y'] - miny
    base = Image.new('RGB', (CW, CH), BG)
    d.rounded_rectangle([x, y, x + CW, y + CH], radius=10, fill=hexv + ('2e' if THEME == 'dark' else '1f'), outline=hexv + ('a6' if THEME == 'dark' else '8c'), width=1)
    d.line([x, y + 12, x, y + CH - 12], fill=hexv, width=3)
    tx = x + 12
    ty = y + 10
    for line in wrap(c['title'], bold, CW - 26)[:2]:
        d.text((tx, ty), line, font=bold, fill=CARD_TEXT)
        ty += 18
    ty += 3
    for line in wrap(c['content'], font, CW - 26)[:5]:
        d.text((tx, ty), line, font=font, fill=CARD_MUTED)
        ty += 17

import pathlib
img.save(str(pathlib.Path(__file__).resolve().parent.parent / 'preview.png'))
print('saved', len(cards), 'cards', len(links), 'links')
