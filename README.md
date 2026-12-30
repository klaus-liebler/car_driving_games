# car_driving_games

Drei eigenständige Browserspiele mit Elektrofahrzeugen und eine gemeinsame Bibliothek. Entwickelt wird ohne Build-Schritt; Three.js 0.180.0 kommt vom CDN (Internetverbindung nötig).

| Ordner | Inhalt |
|---|---|
| `ueberschlag/` | Stuntrennen mit Streckeneditor |
| `peakpower/` | Offroad den Berg hinauf |
| `weitblick/` | Effizienz-Simulation für Elektroautos |
| `car_driving_common/` | gemeinsame Module, Bilder und Werkzeuge, siehe [README](car_driving_common/README.md) |

## Starten

Node.js installieren, dann im Hauptordner einmalig `npm install`, danach:

    npm start

http://localhost:8080/ueberschlag/, http://localhost:8080/peakpower/ und http://localhost:8080/weitblick/ öffnen. Der Server muss im Hauptordner laufen, sonst finden die Spiele die Bibliothek nicht.

## Prüfen

    npm test

Fährt in etwa einer halben Minute alle Strecken und Berge mit Testfahrern ab und prüft die Energierechnung. Nach jeder Änderung an der Bibliothek ausführen, sie betrifft alle Spiele.

Für die Browsertests in `peakpower/werkzeuge/` und `weitblick/werkzeuge/` (zum Beispiel `spiel.mjs`) ist einmalig `npx playwright install chromium` nötig. Einige Skripte, vor allem zur Aufbereitung von Modellen und Texturen, enthalten noch feste Pfade der früheren Arbeitsumgebung (`/root/...`) und müssen vor Gebrauch angepasst werden.

## Veröffentlichen

    npm run packen

Legt unter `dist/<spiel>/` je einen eigenständigen Ordner samt Bibliothek an.

Auf einen eigenen Server mit nginx bringt sie `.\deploy\server\deploy.ps1`, siehe [deploy/server](deploy/server/README.md).

Fahrzeugmodelle mit ungeklärter Lizenz (`*.glb`) gehören nicht ins Repository.
