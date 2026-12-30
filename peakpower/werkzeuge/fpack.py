# Fernbilder der Tannen packen: python3 fpack.py tannen_fern.png  ->  ../assets/tannen_fern.webp und klein/
import sys, os, numpy as np
from PIL import Image, ImageFilter
Z = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets'); i = Image.open(sys.argv[1]).convert('RGBA')
# Farbe in die durchsichtigen Flächen auslaufen lassen, sonst entstehen dunkle Säume
a = np.asarray(i).astype(np.float32); al = a[..., 3:] / 255; f = a[..., :3].copy(); da = al[..., 0] > .5; g = np.array([44, 56, 32], np.float32)
for r in (3, 12):
    m = Image.fromarray((da * 255).astype(np.uint8)).filter(ImageFilter.BoxBlur(r)); w = np.asarray(m).astype(np.float32)[..., None] / 255
    c = np.dstack([np.asarray(Image.fromarray((f[..., k] * da).clip(0, 255).astype(np.uint8)).filter(ImageFilter.BoxBlur(r))) for k in range(3)]).astype(np.float32)
    neu = (w[..., 0] > .06) & ~da; f[neu] = (c / np.maximum(w, .01))[neu]; da = da | neu
f[~da] = g; b = Image.fromarray(np.dstack([f, a[..., 3]]).clip(0, 255).astype(np.uint8))
b.save(os.path.join(Z, 'tannen_fern.webp'), quality=80, method=6, exact=True)
h = np.asarray(b).reshape(b.height // 2, 2, b.width // 2, 2, 4).astype(np.float32).mean((1, 3)); Image.fromarray(h.astype(np.uint8)).save(os.path.join(Z, 'klein', 'tannen_fern.webp'), quality=80, method=6, exact=True)
