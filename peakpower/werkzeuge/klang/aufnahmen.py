"""Baut aus freien Aufnahmen (FSD50K/Freesound) die Fahrgeräusche je Untergrund.
Aufruf: python3 -I aufnahmen.py <Ordner mit <id>.wav> <Zielordner>   (braucht ffmpeg, numpy, scipy)
Je Untergrund eine MP3: langsames Rollen, schnelles Rollen (beide nahtlos, mit Vor- und Nachlauf), acht Einzelklänge.
Aufteilung in Sekunden steht in LAGE und genauso in js/ton.js (SCHNITT)."""
import sys, os, subprocess, numpy as np
from scipy.signal import butter, sosfilt, welch
SR = 32000; LOOP = 6.0; ROLLE = 0.2; EINS = 0.5; VOR = 0.05
ein, ziel = sys.argv[1:3]; os.makedirs(ziel, exist_ok=True)
def lade(i, tempo=1.0, von=0, bis=None):
    a = ['ffmpeg', '-v', 'error', '-i', f'{ein}/{i}.wav', '-ac', '1', '-af', f'aresample={SR},asetrate={int(SR*tempo)},aresample={SR}', '-f', 'f32le', '-']
    x = np.frombuffer(subprocess.run(a, capture_output=True, check=True).stdout, np.float32).astype(float)
    x = x[int(von / tempo * SR):int(bis / tempo * SR) if bis else None]; return hoch(x, 70)
hoch = lambda x, f: sosfilt(butter(2, f, 'high', fs=SR, output='sos'), x)
tief = lambda x, f, n=2: sosfilt(butter(n, f, 'low', fs=SR, output='sos'), x)
def rms(x): return np.sqrt((x ** 2).mean()) + 1e-12
def huelle(x, ms=20):
    k = int(SR * ms / 1000); return np.sqrt(np.convolve(x ** 2, np.ones(k) / k, 'same')) + 1e-9
def koerner(quellen, r, ms, dichte, ab, gleich):
    """Lauter überlappende Ausschnitte echter Aufnahmen, im Kreis gelegt: kein Schritttakt, keine Naht.
    ab: nur Stellen lauter als dieses Quantil, gleich: 0 lässt die Lautstärken wie aufgenommen, 1 gleicht sie an."""
    N = int(LOOP * SR); z = np.zeros(N)
    for x, g in quellen:
        h = huelle(x, 60); s = np.quantile(h, ab); m = np.median(h[h >= s]); gut = np.flatnonzero(h >= s); y = np.zeros(N); n = int(LOOP * 1000 / ms * dichte)
        for k in range(n):
            L = int(SR * ms / 1000 * (0.7 + 0.6 * r.random())); c = gut[r.integers(len(gut))] - L // 2
            if c < 0 or c + L > len(x): c = min(max(0, c), max(0, len(x) - L))
            g1 = x[c:c + L]; L = len(g1); f = np.sin(np.pi * (np.arange(L) + .5) / L) ** 1.0
            i = int((k + r.random()) / n * N); y[(i + np.arange(L)) % N] += g1 * f * (m / max(rms(g1), m * .3)) ** gleich
        z += y / rms(y) * g
    return z
def kreis(x, von, gl=0.35):
    """Durchgehende Aufnahme zur Schleife blenden"""
    N = int(LOOP * SR); b = int(gl * SR); i = int(von * SR); s = x[i:i + N + b].copy()
    if len(s) < N + b: raise SystemExit('zu kurz')
    t = np.linspace(0, np.pi / 2, b); s[:b] = s[:b] * np.sin(t) + s[N:N + b] * np.cos(t); return s[:N]
def ruhig(x, staerke, ms=250):
    """Große Lautstärkesprünge glätten, das feine Prasseln bleibt"""
    N = len(x); y = np.concatenate([x, x, x]); h = huelle(y, ms)[N:2 * N]; return x * (np.median(h) / np.maximum(h, np.median(h) * .25)) ** staerke
def ton(x, hoch_=90, hell=7000, mitte=0, bauch=0):
    """Klangfarbe im Kreis rechnen, damit die Naht bleibt; bauch: eigener Klang eine Oktave tiefer als Gewicht des Autos"""
    N = len(x); y = np.concatenate([x, x, x]); w = tief(hoch(y, hoch_), hell, 1)
    if mitte: w = w + mitte * tief(hoch(y, 250), 1100)
    w = w[N:2 * N]
    if bauch:
        half = np.interp(np.arange(N) / 2, np.arange(N), x); half2 = np.roll(half, N // 2); t = (0.5 - 0.5 * np.cos(2 * np.pi * np.arange(N) / N)); u = half * np.sqrt(t) + half2 * np.sqrt(1 - t); u = np.concatenate([u, u, u]); u = tief(hoch(u, 45), 260)[N:2 * N]; w = w / rms(w) + .75 * bauch * u / rms(u)
    return w
def einzel(quellen, r, zahl=8, hell=9000, dauer=0.42, ab=2.0):
    """Einzelne Knirscher: Stellen, an denen es plötzlich laut wird"""
    L = []
    for x in quellen:
        h = huelle(x, 12); n = int(.01 * SR); d = np.zeros_like(h); d[n * 3:] = h[n * 3:] / np.maximum(h[:-n * 3], np.median(h) * .3); d *= h > np.quantile(h, .7)
        while True:
            i = int(np.argmax(d))
            if d[i] < ab or len(L) > 60: break
            L.append((d[i], x[max(0, i - int(.03 * SR)):i + int(dauer * SR)])); d[max(0, i - int(.25 * SR)):i + int(.25 * SR)] = 0
    L.sort(key=lambda q: -q[0]); L = [q for _, q in L if len(q) > .15 * SR][:zahl]
    if not L: raise SystemExit('keine Einzelklänge')
    aus = []
    for k in range(zahl):
        s = tief(hoch(L[k % len(L)], 110), hell, 1); n = len(s); a = int(.004 * SR); f = np.ones(n); f[:a] = np.linspace(0, 1, a); f *= np.minimum(1, np.exp(-(np.arange(n) / SR - .12) / .09)); aus.append(s * f / np.abs(s * f).max() * .7)
    return aus
R = {}
def rezept(f): R[f.__name__] = f; return f
@rezept
def kies(r):  # echtes Abrollen eines Fahrradreifens auf Schotterwegen, tiefer gespielt
    a, b = lade(218301, .8, 3.2, 24), lade(118996, .85, 2, 24); s = lade(398778, .8)
    lang = ruhig(kreis(a, 4), .6); return ton(lang / rms(lang) + .35 * koerner([(s, 1)], r, 260, 1.6, .5, .5), mitte=.5, bauch=.5), ton(koerner([(a, 1), (b, .6), (s, .5)], r, 170, 5, .4, .8), mitte=.5, bauch=.8, hell=6000), einzel([s, a], r)
@rezept
def geroell(r):  # faustgroße Steine: Schritte auf Steinen und Kiesstrand, deutlich tiefer
    a, b, c = lade(249922, .55), lade(398778, .55), lade(245674, .6, 0, 4)
    return ton(koerner([(a, .7), (b, 1), (c, .5)], r, 330, 1.7, .5, .35), mitte=1.2, bauch=.7, hell=4200), ton(koerner([(a, .8), (b, 1), (c, .6)], r, 210, 4.5, .5, .7), mitte=1.3, bauch=1, hell=4000), einzel([b, a], r, hell=5000)
@rezept
def wiese(r):  # Laufen durch trockenes Gras
    a, b = lade(395564, .8, 3, 24), lade(395562, .8)
    return ton(koerner([(a, .6), (b, 1)], r, 420, 2.4, .35, .7), hell=3800, bauch=.7), ton(koerner([(a, 1), (b, .7)], r, 260, 5, .4, .9), hell=3600, bauch=1.1), einzel([a], r, hell=3500, ab=1.5)
@rezept
def wald(r):  # Laub und Zweige
    a, b, c = lade(259697, .8), lade(264470, .85), lade(421791, .8)
    return ton(koerner([(a, .5), (b, .8), (c, .7)], r, 360, 2, .45, .5), hell=4200, mitte=1, bauch=.7), ton(koerner([(a, .6), (b, .9), (c, .8)], r, 220, 5, .5, .8), hell=3800, mitte=1, bauch=1), einzel([b, c], r, hell=6000)
@rezept
def schnee(r):  # Schritte im Schnee ohne Schritttakt: gleichmäßiges Knirschen
    a, b, c = lade(379207, .75), lade(379212, .75), lade(262699, .75)
    return ton(koerner([(a, 1), (b, .8), (c, .5)], r, 380, 2.2, .45, .6), hell=7000, mitte=.5, bauch=.5), ton(koerner([(a, 1), (b, .9), (c, .6)], r, 240, 5, .5, .85), hell=6500, mitte=.5, bauch=.8), einzel([c, a], r, hell=6000, ab=1.6)
@rezept
def eis(r):  # Eis, das bricht und schabt
    a, b, c = lade(405632, .8), lade(405633, .8), lade(263905, .8, 1.2)
    return ton(koerner([(a, .6), (b, .6), (c, .8)], r, 300, 1.6, .4, .6), hell=5500, bauch=.5), ton(koerner([(a, .6), (b, .6), (c, 1)], r, 200, 5, .4, .9), hell=5000, bauch=1), einzel([a, b], r, ab=1.5)
@rezept
def fels(r):  # harter Boden mit Staub und Steinchen
    a, b = lade(389712, 1, .1, 4.5), lade(218301, .6, 3.2, 24)
    return ton(koerner([(a, 1), (b, .5)], r, 500, 3, .1, .9), hell=2600, bauch=.5), ton(koerner([(a, 1), (b, .45)], r, 420, 6, .1, 1), hell=2600, bauch=.9), einzel([b], r, hell=5000)
@rezept
def schrofen(r):  # Fels mit losem Schutt
    a, b, c = lade(389712, 1, .1, 4.5), lade(249922, .65), lade(398778, .65)
    return ton(koerner([(a, .6), (b, .8), (c, .8)], r, 320, 1.8, .4, .5), hell=3600, mitte=.9, bauch=.6), ton(koerner([(a, .8), (b, .8), (c, .9)], r, 210, 5, .4, .8), hell=3600, mitte=.9, bauch=.9), einzel([c, b], r, hell=6000)
@rezept
def holz(r):  # Räder auf Holzdielen, zwei Oktaven größer
    a, b = lade(420402, .5, 1.2, 5.5), lade(420403, .5, .6, 5)
    return ton(koerner([(a, 1), (b, .6)], r, 700, 2.2, .3, .7), hoch_=60, hell=2500, mitte=.5), ton(koerner([(a, .8), (b, 1)], r, 420, 4.5, .4, .9), hoch_=55, hell=2500, mitte=.5), einzel([lade(349268, .6), lade(349267, .6)], r, hell=3500, ab=1.6)
@rezept
def wasser(r):  # Waten und Spritzen
    a, b, c = lade(109083, .8), lade(164595, .9, .6, 2), lade(404829, .9)
    return ton(koerner([(a, 1), (b, .5)], r, 480, 2.2, .4, .6), hell=5500), ton(koerner([(a, 1), (b, .5), (c, .8)], r, 260, 5, .5, .85), hell=6000, bauch=.5), einzel([b, c, a], r, hell=7000, ab=1.5)
@rezept
def bach(r):  # kleiner Bach, schnell: rauschender Gebirgsbach
    a, b = lade(388733), lade(361309); return ruhig(kreis(a, 3, 1), .5), ruhig(kreis(b, 5, 1), .5), None
def schub(x, von): return np.roll(x, von)
if __name__ == '__main__':
    for n, f in R.items():
        if len(sys.argv) > 3 and n not in sys.argv[3:]: continue
        r = np.random.default_rng(7); A, B, E = f(r); v = int(ROLLE * SR); teile = []
        for x in (A, B):
            x = x / rms(x); x = np.tanh(x / 4.5) * 4.5; x = x / rms(x) * .13; teile.append(np.concatenate([x[-v:], x, x[:v]]))
        if E:
            for e in E: s = np.zeros(int(EINS * SR)); i = int(VOR * SR); e = e[:len(s) - i]; s[i:i + len(e)] = e; teile.append(s)
        y = np.concatenate(teile); p = f'{ziel}/{n}.mp3'
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-codec:a', 'libmp3lame', '-b:a', '56k', p], input=y.astype(np.float32).tobytes(), check=True)
        def m(x):
            F, P = welch(x, SR, nperseg=2048); h = huelle(x, 40); return f"{(F*P).sum()/P.sum():5.0f} Hz, unter 300: {100*P[F<300].sum()/P.sum():3.0f} %, Schwankung {20*np.log10(np.quantile(h,.95)/np.quantile(h,.05)):4.1f} dB, Körnigkeit {(x**4).mean()/(x**2).mean()**2:4.1f}"
        print(f'{n:9s} langsam {m(A)}\n          schnell {m(B)} | Einzelne {len(E) if E else 0} | {os.path.getsize(p)//1024} KB')
