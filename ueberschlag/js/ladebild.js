// Streckenbild beim Start eines Rennens: Die Strecke zeichnet sich schräg von oben selbst, samt Loopings und Stützen, vorneweg das Auto.
// Tippen oder eine Taste überspringt es. Aufruf: const b = streckenbild(name, zeile); ... laden ...; await b.zeichne(world.route, '#farbe');
const $ = i => document.getElementById(i), ruhig = matchMedia('(prefers-reduced-motion:reduce)').matches;
export function streckenbild(name, zeile) {
  const box = $('sbild'), C = $('sbildC'), c = C.getContext('2d'); $('sbildN').textContent = name; $('sbildT').textContent = zeile; c.clearRect(0, 0, C.width, C.height); box.classList.remove('weg', 'da'); box.hidden = false;
  let fertig, ende = false; const schluss = new Promise(r => fertig = r), halt = e => { e.stopImmediatePropagation(); e.preventDefault(); ende = true; }; box.addEventListener('pointerdown', halt); addEventListener('keydown', halt, true);
  const zu = () => { box.removeEventListener('pointerdown', halt); removeEventListener('keydown', halt, true); box.classList.add('weg'); setTimeout(() => { if (box.classList.contains('weg')) box.hidden = true; }, 260); fertig(); };
  return { zu, zeichne(route, farbe) {
    const n = Math.max(2, Math.min(700, route.P.length)), P = Array.from({ length: n }, (_, i) => route.P[Math.round(i * (route.P.length - 1) / (n - 1))]); if (route.loop) P.push(P[0]); if (P.length < 3) { zu(); return schluss; }
    const lo = [0, 1, 2].map(k => Math.min(...P.map(p => p[k]))), hi = [0, 1, 2].map(k => Math.max(...P.map(p => p[k]))), m = lo.map((v, k) => (v + hi[k]) / 2), W = C.clientWidth, H = C.clientHeight, f = Math.min(2, devicePixelRatio || 1); C.width = W * f; C.height = H * f; c.setTransform(f, 0, 0, f, 0, 0); c.lineJoin = c.lineCap = 'round';
    const fest = (hi[0] - lo[0] > hi[2] - lo[2]) === (H > W) ? Math.PI / 2 : 0; /* lange Seite an die lange Bildseite */ const dreh = b => { const a = b + fest; const s = Math.sin(a), k = Math.cos(a); return (p, y = p[1]) => { const x = p[0] - m[0], z = p[2] - m[2]; return [-(x * k + z * s), -(z * k - x * s) * 0.62 - (y - lo[1]) * 1.5]; }; };
    // Ausschnitt so wählen, dass die Strecke über die ganze kleine Drehung hineinpasst
    let g = [1e9, 1e9, -1e9, -1e9]; for (const a of [-0.3, 0, 0.12]) { const q = dreh(a); for (const p of P) { const [x, y] = q(p); g = [Math.min(g[0], x), Math.min(g[1], y), Math.max(g[2], x), Math.max(g[3], y)]; } }
    const s = Math.min((W - 48) / (g[2] - g[0]), (H - 40) / (g[3] - g[1]), 6), ox = W / 2 - (g[0] + g[2]) / 2 * s, oy = H / 2 - (g[1] + g[3]) / 2 * s, br = Math.max(3.5, Math.min(11, 9 * s)), DAUER = ruhig ? 700 : 1900; box.classList.add('da'); let lz = 0, zeit = 0; // eigene Uhr: Ruckler beim ersten Bild der neuen Strecke überspringen nichts
    const linie = (Q, a, b) => { c.beginPath(); for (let i = a; i <= b; i++) c.lineTo(Q[i][0], Q[i][1]); c.stroke(); };
    const bild = t => {
      zeit += lz ? Math.min(100, Math.max(0, t - lz)) : 0; lz = t;
      const u = Math.min(1, zeit / DAUER), e = ruhig ? 1 : u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u), q = dreh(ruhig ? 0 : -0.3 + 0.42 * u), pos = e * (P.length - 1), k = Math.floor(pos), Q = P.map(p => { const [x, y] = q(p); return [ox + x * s, oy + y * s]; });
      c.clearRect(0, 0, W, H); c.strokeStyle = '#ffffff1f'; c.lineWidth = br * 0.5; linie(Q, 0, P.length - 1);
      c.strokeStyle = '#35e0c066'; c.lineWidth = 1.5; c.beginPath(); for (let i = 0; i <= k; i += 4) if (P[i][1] - lo[1] > 2.5) { const [x, y] = q(P[i], lo[1]); c.moveTo(Q[i][0], Q[i][1]); c.lineTo(ox + x * s, oy + y * s); } c.stroke();
      c.strokeStyle = '#04161c'; c.lineWidth = br + 4; linie(Q, 0, k); c.strokeStyle = '#ff5a3c'; c.lineWidth = br; linie(Q, 0, k); c.strokeStyle = '#fff6ea'; c.lineWidth = Math.max(1, br * 0.14); c.setLineDash([br, br * 1.2]); linie(Q, 0, k); c.setLineDash([]);
      { const [x, y] = Q[0], z = Math.max(4, br * 0.6); for (let i = 0; i < 6; i++) { c.fillStyle = (i + (i / 3 | 0)) & 1 ? '#04161c' : '#fff6ea'; c.fillRect(x - z * 1.5 + i % 3 * z, y - z + (i / 3 | 0) * z, z, z); } }
      const A = Q[k], B = Q[Math.min(k + 1, P.length - 1)], w = pos - k, x = A[0] + (B[0] - A[0]) * w, y = A[1] + (B[1] - A[1]) * w, r = Math.max(6, br * 0.95); if (u < 1) { c.fillStyle = '#ffc93c55'; c.beginPath(); c.arc(x, y, r * 2, 0, 7); c.fill(); c.fillStyle = farbe; c.strokeStyle = '#fff6ea'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.stroke(); }
      if (ende || zeit > DAUER + 250) zu(); else requestAnimationFrame(bild);
    }; requestAnimationFrame(bild); return schluss;
  } };
}
