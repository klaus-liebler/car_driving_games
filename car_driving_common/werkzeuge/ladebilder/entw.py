# python entw.py render.exr konfig netze.json ziel.png : Himmel einsetzen, Luftperspektive, Tonwerte
import OpenEXR, sys, json, math, numpy as np
from PIL import Image
import scipy.ndimage as nd
K = json.load(open(sys.argv[2])); J = json.load(open(sys.argv[3]))['kam']; g = {}
for p in OpenEXR.File(sys.argv[1]).parts:
    for k, v in p.channels.items(): g[(p.name() or '') + '|' + k] = v.pixels
def hol(n):
    L = [(k, v) for k, v in g.items() if n in k]
    if len(L) == 1: return L[0][1]
    e = {k[-1]: v for k, v in L}; return np.stack([e[q] for q in 'RGBA' if q in e], 2)
com = hol('Combined'); mist = hol('Mist'); mist = mist if mist.ndim == 2 else mist[..., 0]
com = com.astype(np.float32); mist = mist.astype(np.float32); H, W = mist.shape; al = np.clip(com[..., 3:4], 0, 1); rgb = com[..., :3]
M = np.array(J['m']).reshape(4, 4).T; th = math.tan(math.radians(J['fov']) / 2); yy, xx = np.mgrid[0:H, 0:W]; u = ((xx + .5) / W * 2 - 1) * th * W / H; v = (1 - (yy + .5) / H * 2) * th; d = np.stack([u, v, -np.ones_like(u)], 2) @ M[:3, :3].T; d /= np.linalg.norm(d, axis=2, keepdims=True)
# Himmel: gleiche Drehung wie in Blender
import cv2
sd = np.array(K['sonne'], float); sd /= np.linalg.norm(sd); h = cv2.imread(K.get('hdr8', K['hdr']), cv2.IMREAD_UNCHANGED)[..., ::-1]; hh, hw = h.shape[:2]; kl = h[::4, ::4].sum(2); yo, xo = np.unravel_index(kl.argmax(), kl.shape); us = (xo * 4 + 2) / hw
# Blickrichtung in Blender-Achsen: x, -z, y; Blender: u = .5 - atan2(y,x)/2pi
az = np.arctan2(-d[..., 2], d[..., 0]); azs = math.atan2(-sd[2], sd[0]); uu = us - (az - azs) / (2 * math.pi) + K.get('hd', 0) / 360; vv = .5 - np.arcsin(np.clip(d[..., 1], -1, 1)) / math.pi
him = cv2.remap(h, ((uu % 1) * hw - .5).astype(np.float32), (vv * hh - .5).astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_WRAP) * K.get('hk', 1) * K.get('himmel', 1); him = np.clip(him, 0, 14)
D = K['dunst']; luft = np.array(D['luft'], np.float32) * D.get('hell', 1); cosS = np.clip((d * sd).sum(2), 0, 1); f = luft + np.array(D.get('glut', [.95, .9, .8])) * (.35 * cosS[..., None] ** 6)
saum = np.clip((.16 - d[..., 1]) / .19, 0, 1)[..., None]; saum = saum * saum * (3 - 2 * saum) * D.get('saum', .6); him = him * (1 - saum) + f * saum
a = np.maximum(al[..., 0], 1e-3); dist = np.clip((mist - (1 - al[..., 0])) / a, 0, 1) * 12000; dist = np.where(al[..., 0] < .02, 0, dist); k = D['abnahme']; dd = d[..., 1] * dist * k; hg = np.where(np.abs(dd) < 1e-3, 1, (1 - np.exp(-np.clip(dd, -20, 20))) / np.where(np.abs(dd) < 1e-3, 1, dd)); t = D['dichte'] * math.exp(-max(J['p'][1] - D['tal'], 0) * k) * dist * hg
e = np.exp(-t[..., None] * np.array([.75, 1, D['blau']])); bild = rgb * e + f * (1 - e) * al + him * (1 - al)
bild = bild * np.array(K.get('ton', [1, 1, 1])); gr = bild.mean(2, keepdims=True); bild = np.maximum(gr + (bild - gr) * K.get('satt', 1), 0); b = bild * 2 ** K.get('belichtung', 0); gl = sum(cv2.GaussianBlur(np.clip(b - 1.2, 0, 6).astype(np.float32), (0, 0), W / q) for q in (400, 120, 40)) / 3; b = b + gl * K.get('glanz', .12)
# ACES wie in Three.js
A = np.array([[.59719, .35458, .04823], [.076, .90834, .01566], [.0284, .13383, .83777]]); B = np.array([[1.60475, -.53108, -.07367], [-.10208, 1.10813, -.00605], [-.00327, -.07276, 1.07602]]); x = (b * K.get('exp', .9) / .6) @ A.T; x = (x * (x + .0245786) - .000090537) / (x * (.983729 * x + .432951) + .238081); x = np.clip(x @ B.T, 0, 1); x = np.where(x <= .0031308, x * 12.92, 1.055 * np.maximum(x, 1e-9) ** (1 / 2.4) - .055)
x = np.clip(x, 0, 1); x = x + (x - cv2.GaussianBlur(x.astype(np.float32), (0, 0), 1.0)) * K.get('scharf', .25); r2 = ((xx / W - .5) ** 2 + (yy / H - .5) ** 2)[..., None]; x = x * (1 - .22 * r2 * 2)
Image.fromarray((np.clip(x, 0, 1) * 255 + .5).astype(np.uint8)).save(sys.argv[4]); print('ok', bild.mean((0, 1)))
