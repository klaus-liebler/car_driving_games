// Markante Punkte im Gelände für die Wanderkarte: Hütten, Brücken, Furten, Lifte, Windräder, große Felsen. Von unten nach oben nummeriert.
// Dieselbe Nummer steht auf der Karte und als Schild vor Ort. Ohne Grafik, läuft auch in Node.
export function wegpunkte(b) {
  const L = [], weit = (x, z, d) => L.every(q => Math.hypot(q.x - x, q.z - z) > d), neu = (n, art, x, z, y = b.hoehe(x, z), d = 0) => { if (weit(x, z, d)) L.push({ n, art, x, z, y }); }, gross = b.region && !b.strasse, p = b.leben?.plan;
  for (const q of b.punkte || []) neu(q.n, 'punkt', q.x, q.z);
  if (!gross) { neu(b.teil > 1 ? 'Zwischenzeit ' + (b.teil - 1) : 'Start', 'start', b.start.x, b.start.z); neu(b.torName || 'Gipfel', 'gipfel', b.gipfel.x, b.gipfel.z); for (const l of b.lader) neu('Ladestation', 'lade', l.x, l.z); }
  for (const q of b.bruecken) neu(q.stein ? 'Steinplatten' : 'Brücke', 'bau', q.x, q.z, q.y);
  for (const q of b.schanzen || []) neu('Sprungschanze', 'fels', q.x + q.nx * q.K, q.z + q.nz * q.K);
  if (p) {
    for (const q of p.huetten) neu(q.v === 1 ? 'Heustadel' : 'Berghütte', 'bau', q.x, q.z);
    for (const l of p.lifte) { const s = l.st, a = s[0], e = s[s.length - 1]; neu(a.y < e.y ? 'Talstation' : 'Bergstation', 'bau', a.x, a.z); neu(a.y < e.y ? 'Bergstation' : 'Talstation', 'bau', e.x, e.z); }
    for (const q of p.raeder) neu('Windrad', 'bau', q.x, q.z); for (const q of p.pv) { const t = q.t; if (t.length) neu('Solarfeld', 'bau', t.reduce((s, e) => s + e.x, 0) / t.length, t.reduce((s, e) => s + e.z, 0) / t.length); }
  }
  // Furten dort, wo der Weg einen flachen Bach quert
  if (b.weg?.length) { let drin = false; for (const [x, z] of b.weg) { const t = b.tiefe(x, z), n = !!t && t.d > 0.05 && !b.brueckeBei(x, z, 2); if (n && !drin) neu('Furt', 'wasser', x, z, undefined, 30); drin = n; } }
  { const S = b.steine.filter(s => s.tex !== 'stamm' && s.tex !== 'stumpf' && s.H > 1.6).sort((p, q) => q.R * q.H - p.R * p.H), max = gross ? 10 : 6, d = gross ? 170 : 100; let n = 0; for (const s of S) { if (n >= max) break; if (Math.abs(s.x) > b.hx - 25 || s.z < b.z0 + 40 || s.z > b.Z1 - 40 || !weit(s.x, s.z, d)) continue; neu('Felsblock', 'fels', s.x, s.z, s.y + s.H); n++; } }
  L.sort((p, q) => p.y - q.y); L.forEach((q, i) => { q.nr = i + 1; }); return L;
}
