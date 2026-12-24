"""Gera as texturas de papel, mesa e capa em src/texturas (só é preciso rodar
de novo se quiser mudar o visual). Uso: python3 ferramentas/gerar_texturas.py"""
import pathlib
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SAIDA = pathlib.Path(__file__).resolve().parent.parent / 'src' / 'texturas'
SAIDA.mkdir(parents=True, exist_ok=True)
R = np.random.default_rng(14)
L, A = 900, 1200


def nuvem(expoente, l=L, a=A):
    """Ruído fractal suave, entre -1 e 1."""
    fy, fx = np.fft.fftfreq(a)[:, None], np.fft.fftfreq(l)[None, :]
    f = np.sqrt(fx**2 + fy**2)
    f[0, 0] = 1
    n = np.fft.ifft2(np.fft.fft2(R.normal(size=(a, l))) / f**expoente).real
    n -= n.mean()
    return np.clip(n / (3 * n.std()), -1, 1)


def fibras(qtd, tam, forca, l=L, a=A):
    im = Image.new('L', (l * 2, a * 2), 128)
    d = ImageDraw.Draw(im)
    for _ in range(qtd):
        x, y, ang = R.uniform(0, l * 2), R.uniform(0, a * 2), R.uniform(0, 6.28)
        pts = [(x, y)]
        for _ in range(6):
            ang += R.normal() * .5
            x += np.cos(ang) * tam / 3
            y += np.sin(ang) * tam / 3
            pts.append((x, y))
        d.line(pts, fill=int(128 + R.choice([-1, 1]) * R.uniform(20, 90)), width=int(R.integers(1, 3)))
    return (np.asarray(im.resize((l, a), Image.LANCZOS), float) - 128) / 128 * forca


def borda(raio, l=L, a=A):
    """0 no miolo, 1 na beirada — irregular, como papel manuseado."""
    y, x = np.mgrid[0:a, 0:l]
    d = np.minimum.reduce([x, y, l - 1 - x, a - 1 - y]).astype(float)
    d += nuvem(1.6, l, a) * raio * .5
    return np.clip(1 - d / raio, 0, 1) ** 2


def montar(nome, cor, luz, mancha=None, qualidade=80):
    im = np.array(cor, float)[None, None, :] * (1 + luz[..., None])
    if mancha is not None:
        c, m = mancha
        im = im * (1 - m[..., None]) + np.array(c, float) * m[..., None]
    Image.fromarray(np.clip(im, 0, 255).astype('uint8')).save(SAIDA / f'{nome}.webp', quality=qualidade, method=6)


def papel(nome, cor, grao=.012, nuv=.03, fib=(900, 14, .05), mancha=None):
    luz = nuvem(1.4) * nuv + R.normal(size=(A, L)) * grao + nuvem(.6) * .02 + fibras(*fib)
    montar(nome, cor, luz, mancha, 90)


papel('creme', (250, 242, 226), mancha=((226, 205, 172), borda(70) * .35))
velho = np.tanh(np.clip(nuvem(1.7) * 1.1, 0, 1) * .4 + borda(190) * (.5 + .22 * nuvem(1.1)))
papel('envelhecido', (240, 222, 187), grao=.018, nuv=.06, fib=(1500, 16, .08), mancha=((176, 128, 78), velho))
papel('rosa', (244, 219, 213), mancha=((222, 176, 170), borda(80) * .4))
papel('kraft', (205, 170, 128), grao=.03, nuv=.05, fib=(5000, 16, .2))
papel('algodao', (252, 248, 240), grao=.01, nuv=.015, fib=(300, 12, .04))

# papel com textura: relevo de aquarela
h = nuvem(.85)
relevo = (np.roll(h, 1, 0) - np.roll(h, -1, 0) + np.roll(h, 1, 1) - np.roll(h, -1, 1)) * .35
montar('texturizado', (247, 239, 226), relevo * .6 + nuvem(1.5) * .02, qualidade=60)

# aquarela rosa
b = nuvem(2.0)
m = np.clip((b + .15) * 1.2, 0, 1)
anel = np.exp(-((b + .12) / .02) ** 2) * .2
montar('aquarela', (253, 246, 239), relevo * .6, ((222, 150, 150), np.clip(m * .6 + anel, 0, .75)), 55)

# trama da capa: cinza neutro, tingida pela cor escolhida no CSS
y, x = np.mgrid[0:A, 0:L]
trama = np.sin(x * 2 * np.pi / 5) * .5 + np.sin(y * 2 * np.pi / 5) * .5
trama = trama * (.7 + .5 * nuvem(.8)) * .1 + nuvem(1.2) * .1 + R.normal(size=(A, L)) * .03
montar('tecido', (200, 200, 200), trama, qualidade=55)

# mesa: tampo de madeira escura, veios ao longo do comprimento
l, a = 1920, 1200
y, x = np.mgrid[0:a, 0:l]
im = np.zeros((a, l, 3))
n_tab = 5
for t in range(n_tab):
    y0, y1 = t * a // n_tab, (t + 1) * a // n_tab
    base = nuvem(1.9, l, a)
    longo = np.asarray(Image.fromarray(((base + 1) * 127).astype('uint8')).resize((l * 6, a)).crop((0, 0, l, a)), float) / 127 - 1
    veio = np.sin((y + longo * 70 + R.uniform(0, 99)) * .16) * .5 + np.sin((y + longo * 60) * .61) * .25
    fino = np.asarray(Image.fromarray(((nuvem(.5, l, a) + 1) * 127).astype('uint8')).resize((l * 14, a)).crop((0, 0, l, a)), float) / 127 - 1
    luz = 1 + veio * .07 + longo * .22 + fino * .16 + R.uniform(-.07, .07)
    d = np.minimum(y - y0, y1 - 1 - y)
    luz *= 1 - .55 * np.exp(-np.clip(d, 0, None) / 1.6)
    faixa = (y >= y0) & (y < y1)
    im[faixa] = (np.array([104, 69, 50.]) * luz[..., None])[faixa]
r = np.hypot((x - l / 2) / (l * .62), (y - a * .42) / (a * .72))
im *= (1.12 - .55 * np.clip(r, 0, 1.3) ** 2)[..., None]
Image.fromarray(np.clip(im, 0, 255).astype('uint8')).filter(ImageFilter.GaussianBlur(.6)).save(SAIDA / 'mesa.webp', quality=78, method=6)
