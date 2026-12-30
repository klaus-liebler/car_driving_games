# car_driving_common

Gemeinsamer Code der drei Spiele. Fahrphysik, Gelände, Fahrzeuge, Anzeigen und Gestaltung bleiben in den Spielen.

| Modul | Inhalt | Genutzt von |
|---|---|---|
| `js/mathe.js` | Begrenzen, Mischen, weiche Stufe, Zufall mit Startwert | alle |
| `js/speicher.js` | Einstellungen und Bestzeiten (localStorage) | alle |
| `js/vollbild.js` | Vollbild, Querformat | alle |
| `js/gamepad.js` | Gamepad finden, Stick mit toter Zone | alle |
| `js/daumen.js` | Handysteuerung; Aussehen in der `style.css` jedes Spiels | alle |
| `js/klang.js` | Tonwerk, Rauschen, Filter, Tonfolgen | alle |
| `js/texturen.js` | Bilder laden, Bodenstapel, Fortschritt | alle |
| `js/modell-datei.js` | eigene GLB-Datei lesen und im Browser merken | Peak Power, Weitblick |
| `js/himmel.js` | Himmel mit Sonne, Dunst in der Ferne | Peak Power, Weitblick |
| `assets/` | gemeinsame Bilder, in `klein/` halb so groß | alle |
| `werkzeuge/` | `test.mjs`, `packen.mjs`, `browser.mjs` (Testserver) | |

## Regeln

- **Einbinden über relative Pfade:** `../../car_driving_common/js/mathe.js`. Kurznamen über die Importmap gelten nicht in Web-Workern, und Weitblick rechnet sein Gelände in Workern. `packen.mjs` ersetzt genau diesen Pfadanfang.
- **Gemeinsame Bilder** stehen in jedem Spiel in der Liste `GEMEINSAM` als einfache Namen in Hochkommas; `packen.mjs` liest sie dort aus. Überschlag hat ein eigenes, anderes `fels.webp`.
- **Nie ändern:** die Zufallsfolge in `mathe.js` (Berge und Landschaften hängen daran) sowie die Vorsilben in `speicher()` und `modellspeicher()` (sonst sind Bestzeiten und gemerkte Modelle weg).
- `mathe.js` bleibt ohne Browserfunktionen, es läuft auch in Node und in Workern.
