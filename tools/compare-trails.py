"""Pair screenshots captured by tools/ribbon.mjs, never the desktop."""
from pathlib import Path
from PIL import Image, ImageFont, ImageDraw

root = Path(__file__).resolve().parents[1]
source = root / '.temp/ribbon'
report = root / 'report/v1.3.1'
report.mkdir(exist_ok=True)
font = ImageFont.truetype('msyh.ttc', 22)
title = ImageFont.truetype('msyhbd.ttc', 25)
rows = [
    ('水刀', 'waterblade'), ('刀影', 'blade'), ('赤雷', 'redstorm'),
    ('雷电', 'lightning'), ('幻蝶', 'morpho'), ('花开', 'blossom'),
    ('星仪', 'orrery'), ('冰棘', 'frost'), ('火焰', 'flame'),
    ('水波', 'wave'), ('风道', 'wind'), ('水纹', 'ripple'), ('烟花', 'fireworks'),
]


def compare(path, items, rate=1000, width=700, height=235):
    canvas = Image.new('RGB', (110 + 2 * (width + 10), 64 + len(items) * (height + 8)), '#17191e')
    draw = ImageDraw.Draw(canvas)
    for col, (folder, label) in enumerate([('release130', '1.3.0  修复前'), ('after', '1.3.1  修复后')]):
        x = 110 + col * (width + 10)
        draw.text((x + width / 2, 30), label, font=title, anchor='mm', fill='#e5e6ea')
        for i, (name, effect) in enumerate(items):
            y = 64 + i * (height + 8)
            if not col:
                draw.text((55, y + height / 2), name, font=font, anchor='mm', fill='#dde2eb')
            with Image.open(source / folder / f'{effect}-{rate}.png') as shot:
                h = round(870 * height / width)
                top = max(0, 185 - h // 2)
                tile = shot.crop((0, top, 870, top + h)).convert('RGB')
                canvas.paste(tile.resize((width, height), Image.Resampling.LANCZOS), (x, y))
    canvas.save(report / path)


compare('comparison.png', rows[:3])
compare('all-effects.png', rows, width=580, height=248)
compare('field.png', rows[8:11], rate=60, width=870, height=320)
