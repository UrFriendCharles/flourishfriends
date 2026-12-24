"""Paints the four original cloud pictures in public/school-art. Needs numpy and pillow.
python3 scripts/generateSchoolClouds.py"""
import numpy as np
from pathlib import Path
from PIL import Image, ImageFilter
W, H = 1200, 750
OUT = Path(__file__).resolve().parent.parent / 'public/school-art'
rng = np.random.default_rng(7)
Y, X = np.mgrid[0:H, 0:W].astype(float)

def noise(sx, sy, octaves=5):
    total = np.zeros((H, W)); amp = 1.0; norm = 0
    for _ in range(octaves):
        w, h = max(2, int(W / sx) + 2), max(2, int(H / sy) + 2)
        grid = Image.fromarray((rng.random((h, w)) * 255).astype('uint8')).resize((W, H), Image.BICUBIC)
        total += np.asarray(grid, float) / 255 * amp; norm += amp; amp *= .55; sx = max(3, sx / 2); sy = max(3, sy / 2)
    return total / norm
def sky(top, bottom):
    t = (Y / H)[..., None]; return np.array(top) * (1 - t) + np.array(bottom) * t
def blend(img, color, a): a = np.clip(a, 0, 1)[..., None]; return img * (1 - a) + np.asarray(color, float) * a
def ground(img, y, color):
    line = y + 14 * np.sin(X / 170) + 9 * np.sin(X / 61 + 2); return blend(img, np.array(color) * (1 - .35 * np.clip((Y - y) / (H - y), 0, 1))[..., None], Y - line)
def puffs(img, balls, base, light, shade):
    """Stacks lit, noise-edged spheres; everything below `base` is cut flat."""
    n = noise(46, 46, 5) - .5; height = np.full((H, W), -1e9); tone = np.zeros((H, W)); alpha = np.zeros((H, W))
    for cx, cy, r in balls:
        d = np.hypot(X - cx, Y - cy) / r + n * .75; z = np.sqrt(np.clip(1 - d ** 2, 0, 1)) * r
        lit = .56 + .30 * -(Y - cy) / r + .16 * -(X - cx) / r + n * .55; top = (z + r * .15 > height) & (d < 1)
        height = np.where(top, z + r * .15, height); tone = np.where(top, lit, tone); alpha = np.maximum(alpha, np.clip((1 - d) * 7, 0, 1))
    soft = lambda a, k: np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(k)), float) / 255
    tone = soft(tone, 7) * .65 + soft(tone, 2) * .35 + (noise(14, 14, 3) - .5) * .10
    alpha = soft(alpha, 1.6) * np.clip((base + n * 26 - Y) / 14, 0, 1)
    tone = np.clip(tone - np.clip((Y - base + 90) / 90, 0, 1) * .3, 0, 1)[..., None]
    return blend(img, np.array(shade) * (1 - tone) + np.array(light) * tone, alpha)
def save(img, n): Image.fromarray(np.clip(img, 0, 255).astype('uint8')).save(OUT / f'cloud-{n}.jpg', quality=84, optimize=True)

def heap(cx, base, w, h, count):
    out = []
    for _ in range(count):
        u = rng.uniform(-1, 1); top = h * (1 - abs(u) ** 1.7); r = rng.uniform(.13, .24) * w * (1 - .4 * abs(u)); out.append((cx + u * w * .8, base - rng.uniform(0, max(12, top - r * .6)), r))
    return sorted(out, key=lambda b: b[1])
OUT.mkdir(exist_ok=True)
img = sky((58, 128, 205), (178, 214, 238))
for args in [(990, 250, 95, 80, 16), (170, 205, 80, 60, 14)]: img = puffs(img, heap(*args), args[1], (255, 255, 255), (168, 184, 206))
img = puffs(img, heap(570, 470, 300, 300, 60), 470, (255, 255, 255), (142, 160, 188)); save(ground(img, 660, (92, 140, 78)), 1)

img = sky((168, 174, 181), (206, 209, 212)); img += ((noise(620, 60, 4) - .5) * 62)[..., None]
img = ground(img, 590, (112, 124, 122)); img = ground(img, 655, (78, 94, 80)); mist = np.exp(-((Y - 585) / 62) ** 2) * .85; save(blend(img, (204, 208, 211), mist), 2)

img = sky((28, 88, 172), (128, 184, 226)); sweep = Y + 60 * np.sin(X / 330) - X * .22
def streak(scale, thick):
    base = noise(420, 13, 4); rows = np.clip(sweep + 260, 0, H - 1).astype(int); return np.clip((base[rows, X.astype(int)] - .5) * scale, 0, 1) * np.clip((noise(330, 170, 3) - .45) * thick, 0, 1)
wisps = streak(4.6, 5) * .8 + streak(3.6, 6) * .55
hooks = np.zeros((H, W))
for cx, cy, s in [(330, 190, 1.0), (640, 300, 1.25), (930, 170, .9), (470, 450, .8)]:
    for k in range(26):
        t = np.linspace(0, 1, 260); px = cx + s * (-40 + 330 * t); py = cy + s * (k * 2.6 - 95 * np.exp(-t * (5 + k * .12)) + 36 * t ** 2 + 5 * np.sin(k)); keep = (px > 1) & (px < W - 2) & (py > 1) & (py < H - 2)
        np.maximum.at(hooks, (py[keep].astype(int), px[keep].astype(int)), ((1 - t) ** 1.3 * rng.uniform(.35, 1))[keep])
hooks = np.asarray(Image.fromarray((hooks * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(2.4)), float) / 255 * 2.1
save(ground(blend(img, (252, 253, 255), wisps + hooks), 700, (70, 112, 74)), 3)

img = sky((66, 96, 142), (196, 186, 172))
anvil = [(600 + u * 470, 128 + abs(u) * 26 + rng.uniform(-14, 14), 74 * (1 - .55 * abs(u))) for u in np.linspace(-1, 1, 46)]
tower = [(600 + rng.uniform(-1, 1) * (190 + 60 * v), 560 - v * 0 - (1 - v) * 400, rng.uniform(58, 100)) for v in np.linspace(0, 1, 74)]
img = puffs(img, sorted(anvil + tower, key=lambda b: b[1]), 575, (250, 246, 240), (84, 94, 120))
rain = np.clip((noise(9, 420, 3) - .3) * 1.5, 0, 1) * np.clip((Y - 560) / 30, 0, 1) * np.clip(1 - np.abs(X - 600) / 270, 0, 1) ** .5; img = blend(img, (74, 84, 106), rain * .85); img = ground(img, 672, (58, 82, 60))
points = [(560, 572), (585, 604), (566, 612), (597, 650), (580, 655), (606, 690)]; glow = np.zeros((H, W))
for (ax, ay), (bx, by) in zip(points, points[1:]):
    t = np.clip(((X - ax) * (bx - ax) + (Y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2), 0, 1); d = np.hypot(X - ax - t * (bx - ax), Y - ay - t * (by - ay)); glow = np.maximum(glow, np.clip(3.2 - d, 0, 1) + .5 * np.exp(-d / 9))
save(blend(img, (255, 247, 200), glow), 4)
