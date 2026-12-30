// Rechenhelfer für alle Spiele. Ohne Grafik, läuft im Browser, in Web-Workern und in Node.
export const klemm = (v, a, b) => v < a ? a : v > b ? b : v;
export const mix = (a, b, t) => a + (b - a) * t;
// Weiche Stufe: 0 bei a, 1 bei b. Funktioniert auch mit fallenden Grenzen (a > b).
export const glatt = (a, b, x) => { const t = a === b ? (x < a ? 0 : 1) : klemm((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// Zufallsgenerator mit Startwert (mulberry32): gleicher Startwert, gleiche Folge. Strecken und Berge hängen daran, nicht ändern.
export const rand = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
