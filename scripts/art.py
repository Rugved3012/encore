"""Cuts the painted sheets in art-src into web-sized covers.

The third shelf has no painting of its own, so it gets two-tone posters made from details of the sheets:
another crop, a gradient map and a printed dot screen.
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter, ImageOps

root = Path(__file__).resolve().parent.parent
src, out = root / 'art-src', root / 'public' / 'art'
out.mkdir(parents=True, exist_ok=True)
sheets = {n: Image.open(src / f'{n}.png').convert('RGB') for n in ('covers', 'hindi')}


def tile(sheet, n, inset=5):
    im = sheets[sheet]
    w, h = im.width // 3, im.height // 2
    x, y = n % 3 * w, n // 3 * h
    return im.crop((x + inset, y + inset, x + w - inset, y + h - inset))


def save(im, name, size=560, quality=80):
    im.resize((size, size), Image.LANCZOS).save(out / f'{name}.webp', quality=quality, method=6)


def rgb(h):
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], float)


def poster(im, box, stops, flip=False, dots=7, angle=32, contrast=1.0):
    """Gradient map from dark to light plus a halftone screen in the darkest ink."""
    w, h = im.size
    im = im.crop(tuple(int(v * s) for v, s in zip(box, (w, h, w, h)))).resize((1120, 1120), Image.LANCZOS)
    if flip:
        im = ImageOps.mirror(im)
    g = ImageOps.autocontrast(ImageOps.grayscale(im).filter(ImageFilter.GaussianBlur(1.6)), cutoff=1)
    v = np.clip((np.asarray(g, float) / 255 - .5) * contrast + .5, 0, 1)
    pos = np.linspace(0, 1, len(stops))
    cols = np.stack([rgb(c) for c in stops])
    flat = np.stack([np.interp(v, pos, cols[:, k]) for k in range(3)], -1)
    yy, xx = np.mgrid[0:1120, 0:1120]
    a = np.deg2rad(angle)
    u, t = (xx * np.cos(a) + yy * np.sin(a)) / dots, (-xx * np.sin(a) + yy * np.cos(a)) / dots
    screen = (np.cos(u * np.pi) * np.cos(t * np.pi) + 1) / 2
    ink = np.clip((screen - v - .12) * 5, 0, 1)[..., None] * .55
    return Image.fromarray((flat * (1 - ink) + cols[0] * ink).clip(0, 255).astype('uint8'))


for sheet, names in {
    'covers': ['lucid-dreams', 'no-role-modelz', 'tum-hi-ho', 'diamonds', 'cruel-summer', 'lose-yourself'],
    'hindi': ['kesariya', 'channa-mereya', 'apna-bana-le', 'agar-tum-saath-ho', 'raabta', 'phir-le-aya-dil'],
}.items():
    for n, name in enumerate(names):
        save(tile(sheet, n), name)

T = tile
save(poster(T('hindi', 1), (.38, .0, .98, .6), ['1b0320', '7a0f4a', 'ff3d86', 'ffd1dc'], flip=True), 'all-girls-are-the-same')
save(poster(T('covers', 4), (.42, .3, 1, .88), ['1a0e05', '8a3a10', 'f6a02d', 'fff0c9'], flip=True), 'love-yourz')
save(poster(T('hindi', 5), (.2, .36, .84, 1), ['050914', '17335e', '6f9fd0', 'eef5ff']), 'mockingbird')
save(poster(T('covers', 2), (.3, .0, .86, .56), ['150516', '5b1f6e', 'd277c4', 'ffe9f2'], flip=True), 'stay')
save(poster(T('hindi', 4), (.3, .28, .92, .9), ['0c0c10', '4d4a55', 'd9d4d0', 'ffffff'], contrast=1.15), 'blank-space')
save(poster(T('covers', 3), (.1, .08, .92, .9), ['02100f', '0b4b4a', '2fd0b0', 'f2ffd9'], flip=True), 'wishing-well')

hero = Image.open(src / 'hero.png').convert('RGB')
print('hero', hero.size)
hero.save(out / 'hero.webp', quality=80, method=6)
w, h = hero.size
hero.crop((int(w * .34), 0, w, h)).resize((int(h * .66 * w / h * .62), int(h * .62)), Image.LANCZOS).save(out / 'hero-small.webp', quality=74, method=6)
sheet = Image.new('RGB', (6 * 280, 3 * 280))
order = [s for s in '''lucid-dreams no-role-modelz tum-hi-ho diamonds cruel-summer lose-yourself kesariya channa-mereya apna-bana-le
agar-tum-saath-ho raabta phir-le-aya-dil all-girls-are-the-same love-yourz mockingbird stay blank-space wishing-well'''.split()]
for i, n in enumerate(order):
    sheet.paste(Image.open(out / f'{n}.webp').resize((280, 280)), (i % 6 * 280, i // 6 * 280))
sheet.save(root / 'art-src' / 'contact.png')
