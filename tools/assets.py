#!/usr/bin/env python3
"""Popeye Bowl görsel üretici.
assets/src/*.png kaynaklarından: atlas.webp + atlas.json (oyun içi parçalar), cover.webp (720x1280 kapak / yükleme),
icon.png (512, saydam arka plan, Popeye + bovling topu), assets/src/logo.png.
Pist, lobutlar ve top kodla çizilir. Logo yazısı yerel Lilita One fontuyla dizilir (harf hatası olmaz).
Kullanım: python3 tools/assets.py   (fontTools + Pillow gerekir: pip install fonttools brotli pillow)
"""
import json, math, os, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from fontTools.ttLib import TTFont

ROOT = os.path.join(os.path.dirname(__file__), '..')
SRC = os.path.join(ROOT, 'assets', 'src')
OUT = os.path.join(ROOT, 'assets')
TITLE = ('POPEYE', 'BOWL')


def font(size):
    p = '/tmp/_lilita.ttf'
    if not os.path.exists(p):
        f = TTFont(os.path.join(OUT, 'lilita-one-latin-400-normal.woff2'))
        f.flavor = None
        f.save(p)
    return ImageFont.truetype(p, size)


def load(name):
    return Image.open(os.path.join(SRC, name)).convert('RGBA')


def trim(im, cut=40):
    a = im.split()[3].point(lambda v: 0 if v < cut else v)
    im.putalpha(a)
    return im.crop(a.getbbox())


def fit(im, m):
    s = min(1, m / max(im.size))
    return im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)


def ball(r, base=(58, 123, 213), dark=(11, 31, 77), glow=False):
    """Bovling topu: parlak küre, mermer damar, 3 parmak deliği (saydam)"""
    S = 4
    R = r * S
    im = Image.new('RGBA', (2 * R + 8 * S, 2 * R + 8 * S), (0, 0, 0, 0))
    c = R + 4 * S
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            dx, dy = (x - c) / R, (y - c) / R
            d2 = dx * dx + dy * dy
            if d2 > 1:
                continue
            l = max(0, 1 - math.hypot(dx + 0.38, dy + 0.42) / 1.25)
            col = [int(dark[i] + (base[i] - dark[i]) * (0.35 + 0.65 * l)) for i in range(3)]
            v = math.sin(dx * 7 + math.sin(dy * 5) * 1.6)
            if v > 0.85:
                col = [min(255, k + 40) for k in col]
            h = max(0, 1 - math.hypot(dx + 0.42, dy + 0.48) / 0.32)
            col = [int(k + (255 - k) * h * 0.9) for k in col]
            px[x, y] = tuple(col) + (255,)
    d = ImageDraw.Draw(im)
    for ox, oy, rr in ((-0.22, -0.18, 0.11), (0.14, -0.3, 0.11), (0.06, 0.12, 0.13)):
        x, y, q = c + ox * R, c + oy * R, rr * R
        d.ellipse((x - q, y - q, x + q, y + q), fill=(6, 8, 14, 255))
    d.ellipse((c - R, c - R, c + R, c + R), outline=(10, 8, 20, 255), width=3 * S)
    im = im.resize((im.width // S, im.height // S), Image.LANCZOS)
    if glow:
        g = Image.new('RGBA', (im.width + 80, im.height + 80), (0, 0, 0, 0))
        ImageDraw.Draw(g).ellipse((10, 10, g.width - 10, g.height - 10), fill=(120, 255, 110, 150))
        g = g.filter(ImageFilter.GaussianBlur(18))
        g.alpha_composite(im, (40, 40))
        im = g
    return im


PROF = [(0, 1.0), (1.2, 1.7), (3, 2.3), (4.5, 2.39), (6.2, 2.2), (8.2, 1.45), (9.6, 0.92), (10.6, 0.9), (12, 1.15), (13.4, 1.25), (14.5, 1.0), (15, 0.45), (15.2, 0)]


def pin(h):
    """Lobut (yükseklik h px), saydam"""
    k = h / 15.2
    S = 3
    W, H = int(5.2 * k * S) + 8, int(h * S) + 8
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    cx = W / 2
    # profili yumuşat
    pts = []
    for i in range(len(PROF) - 1):
        (y0, r0), (y1, r1) = PROF[i], PROF[i + 1]
        for t in range(8):
            u = t / 8
            pts.append((y0 + (y1 - y0) * u, r0 + (r1 - r0) * (0.5 - math.cos(u * math.pi) / 2)))
    pts.append(PROF[-1])
    right = [(cx + r * k * S, H - 4 - y * k * S) for y, r in pts]
    left = [(cx - r * k * S, H - 4 - y * k * S) for y, r in reversed(pts)]
    poly = right + left
    mask = Image.new('L', (W, H), 0)
    ImageDraw.Draw(mask).polygon(poly, fill=255)
    shade = Image.new('RGBA', (W, H))
    sd = ImageDraw.Draw(shade)
    for x in range(W):
        u = (x - (cx - 2.4 * k * S)) / (4.8 * k * S)
        l = 1 - abs(u - 0.3) * 0.9
        v = int(150 + 105 * max(0, min(1, l)))
        sd.line((x, 0, x, H), fill=(v, v, min(255, v + 4), 255))
    # kırmızı boyun şeritleri
    for y0 in (9.35, 9.9 + 0.4):
        yy = H - 4 - y0 * k * S
        sd.rectangle((0, yy - 0.55 * k * S, W, yy), fill=(214, 35, 42, 255))
    im.paste(shade, (0, 0), mask)
    ImageDraw.Draw(im).polygon(poly, outline=(27, 34, 48, 255), width=max(2, int(k * S * 0.22)))
    return im.resize((W // S, H // S), Image.LANCZOS)


def logo_image(scale=1.0):
    f1, f2 = font(int(170 * scale)), font(int(206 * scale))
    W, H = int(720 * scale), int(370 * scale)
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    for word, f, y in ((TITLE[0], f1, 150 * scale), (TITLE[1], f2, 332 * scale)):
        d = ImageDraw.Draw(im)
        for col, sw, dy in (((40, 14, 6, 255), int(30 * scale), 12 * scale), ((255, 236, 149, 255), int(24 * scale), 0), ((60, 20, 8, 255), int(16 * scale), 0)):
            d.text((W / 2, y + dy), word, font=f, anchor='ms', fill=col, stroke_width=sw, stroke_fill=col)
        mask = Image.new('L', (W, H), 0)
        ImageDraw.Draw(mask).text((W / 2, y), word, font=f, anchor='ms', fill=255)
        top = y - f.size * 0.72
        grad = Image.new('RGBA', (W, H))
        gd = ImageDraw.Draw(grad)
        for j in range(H):
            t = min(1, max(0, (j - top) / (y - top)))
            if word == TITLE[1]:
                c = [int(a + (b - a) * t) for a, b in zip((255, 214, 200), (226, 40, 40))]
            else:
                c = [int(a + (b - a) * t) for a, b in zip((255, 253, 214), (255, 147, 33))] if t > 0.42 else [int(a + (b - a) * t / 0.42) for a, b in zip((255, 253, 214), (255, 223, 73))]
            gd.line((0, j, W, j), fill=tuple(c) + (255,))
        im.paste(grad, (0, 0), mask)
    return im


def hero(size=640, glow=False):
    """Simge ve kapak için: kaslı Popeye, kaldırdığı yumruğun üstünde bovling topu (saydam)"""
    flex = trim(load('flex.png'))
    c = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    s = size * 0.86 / max(flex.size)
    f = flex.resize((int(flex.width * s), int(flex.height * s)), Image.LANCZOS)
    ox, oy = int(size * 0.02), int(size * 0.24)
    c.alpha_composite(f, (ox, oy))
    # yumruğun yeri (flex.png içinde ~ %62, %12): top avucunda
    b = ball(int(size * 0.17), glow=glow)
    fx, fy = ox + f.width * 0.63, oy + f.height * 0.06
    c.alpha_composite(b, (int(fx - b.width / 2), int(fy - b.height * 0.78)))
    return c


def atlas():
    tiles = {}
    poses = load('poses.png')
    for i in range(5):
        tiles['p%d' % i] = fit(trim(poses.crop((i * 300, 0, i * 300 + 300, 300))), 300)
    tiles['flex'] = fit(trim(load('flex.png')), 300)
    tiles['hero'] = fit(trim(hero(640)), 320)
    tiles['can'] = fit(trim(load('spinach.png')), 110)
    tiles['logo'] = fit(trim(logo_image(0.6)), 420)
    W, x, y, rowh, pos = 1024, 2, 2, 0, {}
    order = sorted(tiles, key=lambda k: -tiles[k].height)
    for k in order:
        t = tiles[k]
        if x + t.width + 2 > W:
            x, y, rowh = 2, y + rowh + 2, 0
        pos[k] = [x, y, t.width, t.height]
        x += t.width + 2
        rowh = max(rowh, t.height)
    H = y + rowh + 2
    sheet = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    for k, (x, y, w, h) in pos.items():
        sheet.paste(tiles[k], (x, y))
    sheet.save(os.path.join(OUT, 'atlas.webp'), 'WEBP', quality=88, method=6)
    json.dump(pos, open(os.path.join(OUT, 'atlas.json'), 'w'), separators=(',', ':'))
    print('atlas', W, H, len(pos))


def cover():
    W, H = 720, 1280
    R = random.Random(5)
    im = Image.new('RGBA', (W, H))
    d = ImageDraw.Draw(im)
    for j in range(H):
        t = min(1, j / 700)
        c = [int(a + (b - a) * t) for a, b in zip((44, 20, 10), (96, 54, 30))]
        d.line((0, j, W, j), fill=tuple(c) + (255,))
    # gün batımı pencereleri
    wy, wh = 300, 170
    for i in range(4):
        x0 = 14 + i * 178
        g = Image.new('RGBA', (160, wh))
        gd = ImageDraw.Draw(g)
        for j in range(wh):
            t = j / wh
            if t < 0.6:
                c = [int(a + (b - a) * t / 0.6) for a, b in zip((255, 190, 110), (255, 110, 80))]
            else:
                c = [int(a + (b - a) * (t - 0.6) / 0.4) for a, b in zip((40, 110, 170), (20, 60, 110))]
            gd.line((0, j, 160, j), fill=tuple(c) + (255,))
        for k in range(10):
            yy = int(wh * 0.64 + R.random() * wh * 0.33)
            xx = R.randint(0, 130)
            gd.line((xx, yy, xx + 14 + R.randint(0, 16), yy), fill=(255, 220, 170, 110), width=2)
        d.rectangle((x0 - 8, wy - 8, x0 + 168, wy + wh + 8), fill=(30, 15, 8, 255))
        im.alpha_composite(g, (x0, wy))
        d.rectangle((x0 + 78, wy, x0 + 82, wy + wh), fill=(30, 15, 8, 255))
    sun = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(sun).ellipse((430, 320, 560, 450), fill=(255, 236, 170, 200))
    im.alpha_composite(sun.filter(ImageFilter.GaussianBlur(14)))
    # perspektifli pist
    vx, vy = 360, 420
    def sc(z):
        return 1 / (0.25 + z * 0.55)
    def lp(x, z):  # x inç, z 0..1 (0 yakın)
        s = sc(z)
        return (vx + x * s * 3.1, vy + 215 * s)
    def poly(x0, x1, z0, z1, fill):
        d.polygon([lp(x0, z0), lp(x1, z0), lp(x1, z1), lp(x0, z1)], fill=fill)
    poly(-260, 260, -0.05, 1.2, (40, 22, 12, 255))
    for sx in (-1, 1):
        poly(sx * 20.75, sx * 30, -0.05, 1.05, (18, 18, 22, 255))
        poly(sx * 30, sx * 36, -0.05, 1.05, (70, 40, 22, 255))
    for k in range(39):
        x0 = -20.75 + k * 41.5 / 39
        col = (226, 172, 98, 255) if k % 2 else (214, 160, 88, 255)
        poly(x0, x0 + 41.5 / 39, -0.05, 0.95, col)
    poly(-20.75, 20.75, 0.95, 1.05, (240, 206, 150, 255))
    poly(-30, 30, 1.05, 1.25, (8, 5, 3, 255))
    # oklar
    for b in (5, 10, 15, 20, 25, 30, 35):
        x = -20.75 + (b - 0.5) * 41.5 / 39
        z = 0.2 + abs(b - 20) * 0.004
        d.polygon([lp(x, z + 0.025), lp(x - 0.6, z), lp(x + 0.6, z)], fill=(60, 26, 10, 255))
    # parlaklık
    gl = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(gl).polygon([lp(-11, 0), lp(11, 0), lp(5, 0.9), lp(-5, 0.9)], fill=(255, 255, 255, 50))
    im.alpha_composite(gl.filter(ImageFilter.GaussianBlur(10)))
    # masking pano
    a, b = lp(-36, 1.12), lp(36, 1.12)
    d.rectangle((a[0], a[1] - 150, b[0], a[1] - 64), fill=(122, 29, 24, 255), outline=(255, 211, 106, 255), width=4)
    d.text(((a[0] + b[0]) / 2, a[1] - 107), 'POPEYE BOWL', font=font(40), anchor='mm', fill=(255, 229, 138, 255), stroke_width=4, stroke_fill=(40, 10, 5, 255))
    # lobutlar: strike anı (bazıları havada)
    spots = [(0, 0), (-6, 10.4), (6, 10.4), (-12, 20.8), (0, 20.8), (12, 20.8), (-18, 31.2), (-6, 31.2), (6, 31.2), (18, 31.2)]
    flying = {0: (-30, -90, 35), 2: (40, -120, -55), 4: (10, -170, 80), 1: (-60, -70, -30)}
    items = []
    for i, (x, z) in enumerate(spots):
        zz = 0.95 + z / 600
        items.append((zz, i, x))
    items.sort(reverse=True)
    for zz, i, x in items:
        px, py = lp(x, zz)
        s = sc(zz)
        pi = pin(int(15.2 * s * 3.1))
        if i in flying:
            dx, dy, rot = flying[i]
            pi = pi.rotate(rot, expand=True, resample=Image.BICUBIC)
            im.alpha_composite(pi, (int(px + dx - pi.width / 2), int(py + dy - pi.height)))
        else:
            im.alpha_composite(pi, (int(px - pi.width / 2), int(py - pi.height)))
    # top (ıspanak gücüyle parlayan) pinlerin önünde
    bpx, bpy = lp(3, 0.9)
    bl = ball(24, glow=True)
    im.alpha_composite(bl, (int(bpx - bl.width / 2), int(bpy - bl.height / 2 - 18)))
    # Popeye
    hro = hero(640)
    im.alpha_composite(hro, (-150, 720))
    lg = logo_image(0.95)
    im.alpha_composite(lg, (int((W - lg.width) / 2), 50))
    out = im.convert('RGB')
    out.save(os.path.join(OUT, 'cover.webp'), 'WEBP', quality=86, method=6)
    lg.save(os.path.join(SRC, 'logo.png'))
    print('cover ok')


def icon():
    c = Image.new('RGBA', (512, 512), (0, 0, 0, 0))
    h = trim(hero(640))
    h = fit(h, 500)
    c.alpha_composite(h, ((512 - h.width) // 2, (512 - h.height) // 2))
    c.save(os.path.join(OUT, 'icon.png'))
    print('icon ok')


if __name__ == '__main__':
    atlas()
    cover()
    icon()
