// Eigene Strecken als Teileketten. "auto" sucht den Rückweg zum Start.
import { chain, LN } from './pieces.js';
const def = (id, name, info, theme, laps, start, ids, land) => {
  let p; return { id, name, info, theme, laps, ...(land && { land }), get pieces() { return p ||= chain(start, ids, land); } };
};
// Hochebenen: [Ecke i0, j0, i1, j1, Etage], ringsum fällt das Gelände um eine Etage je Feld
const mesa = (...r) => Array.from({ length: LN * LN }, (_, k) => Math.max(0, ...r.map(([a, b, c, d, l]) => l - Math.max(a - k % LN, k % LN - c, b - (k / LN | 0), (k / LN | 0) - d, 0)))).join('');
export const TRACKS = [
  def('heideblick', 'Heideblick', 'Zum Warmwerden: weite Kurven, eine Kuppe, ein Sprung.', 'heide', 2, [23, 6, 0],
    's3 s3 br3 s3 hill s br3 s j1 s br2 l2 r2 auto'),
  def('erstesmal', 'Kopfüber', 'Zwei Loopings und eine Steilkurve mit viel Anlauf.', 'heide', 2, [4, 6, 0],
    's3 s loop s bl3 loop s br2 s3 br2 s3 el r1 s l1 auto'),
  def('salzwind', 'Salzwind', 'Vollgas über die Salzebene. Wer lupft, springt zu kurz.', 'salz', 2, [25, 5, 0],
    's3 s3 j1 s3 br3 s3 j2 s3 s br3 s3 hill s3 s br2 l2 auto'),
  def('hochbau', 'Hochbau', 'Rampen, Brücken und eine Kreuzung unter der eigenen Fahrbahn.', 'salz', 1, [21, 5, 0],
    's3 up s3 r2 s3 up s r2 s3 r3 s l3 s dn s l2 s dn s auto'),
  def('nachtschicht', 'Nachtschicht', 'Enge Kurven, Tunnel und Neon. Bremsen lohnt sich.', 'nacht', 2, [22, 6, 0],
    's3 tun r2 l1 s r1 tun s r2 s cork s br2 er l1 r1 auto'),
  def('ueberschlag', 'Großer Überschlag', 'Alles auf einmal. Für Fortgeschrittene.', 'nacht', 1, [24, 4, 0],
    's3 loop s cork s br3 s j2 s3 br3 s loop s r2 s l2 up l2 s dn s auto'),
  def('tafelberg', 'Tafelberg', 'Zwei Hochebenen übereinander, mit Sprung auf der oberen.', 'heide', 2, [22, 4, 0],
    's3 up s3 s up r3 s j1 s3 s dn r3 s hill s3 dn auto',
    mesa([3, 5, 12, 12, 1], [6, 8, 11, 11, 2], [11, 8, 12, 11, 2], [8, 2, 8, 2, 1], [1, 11, 1, 11, 1], [1, 3, 1, 3, 1])),
  def('talbruecke', 'Talbrücke', 'Drei Etagen hinauf, über die Schlucht und wieder hinab.', 'salz', 2, [21, 3, 0],
    'up s s up s s up s loop r3 s s3 s3 s s r3 s hill s dn s s dn s s dn s r3 s3 j1 s3 auto',
    mesa([3, 3, 11, 11, 1], [3, 5, 11, 6, 2], [3, 7, 5, 11, 3], [9, 7, 11, 11, 3]))
];
