# Bereitstellung auf einem Linux-Server

Ziel: **`https://<host>/ueberschlag/`**, **`/peakpower/`** und **`/weitblick/`**, öffentlich, ohne Zugangspasswort, als `location` im vorhandenen TLS-Server-Block von nginx. Aufbau wie bei MatPerfekt.

Einmalig `deploy/server/konfiguration.lokal.env` anlegen (Vorlage `konfiguration.lokal.env.beispiel`). Die Datei steht in `.gitignore`: Dieses Repository ist öffentlich, Serverdaten gehören nicht hinein.

```powershell
.\deploy\server\deploy.ps1                   # alle drei Spiele packen und ausrollen
.\deploy\server\deploy.ps1 -Spiel peakpower  # nur ein Spiel (mehrere: -Spiel peakpower,weitblick)
.\deploy\server\deploy.ps1 -OhneBauen        # dist\ so ausrollen, wie es gerade liegt
.\deploy\server\deploy.ps1 -NurPaket         # nur spiele.tar.gz bauen, nichts hochladen
.\deploy\server\deploy.ps1 -Zurueck          # vorige Fassung wieder aktivieren (auch mit -Spiel)
```

Voraussetzungen: Node.js, `ssh`, `scp` und `tar` (in Windows enthalten). Ausgerollt wird, was lokal im Verzeichnis liegt, auch ohne Commit. Das Skript fragt nach dem sudo-Passwort. `npm test` ruft es nicht auf.

| | |
|---|---|
| Dateien | `/var/www/<spiel>`, vorige Fassung `/var/www/<spiel>.vorher`, nach `-Zurueck` die zurückgenommene in `/var/www/<spiel>.defekt` |
| nginx | `<NGINX_APPS_D>/<spiel>.conf` (Standard `/etc/nginx/apps.d`), geschrieben von `server.sh` |
| Cache | `no-cache`: Der Browser gleicht jede Datei per ETag ab, eine neue Fassung kommt sofort an |
| Suchmaschinen | `X-Robots-Tag: noindex, nofollow` |

- Gehört ein Ordner oder eine Einbindung gleichen Namens zu einer anderen Anwendung, bricht `server.sh` ab, bevor es etwas ändert.
- Lehnt `nginx -t` die Einbindungen ab, stehen die vorigen wieder da und die Spiele bleiben unverändert.
- Fahrzeugmodelle (`*.glb`) werden nie ausgerollt: `packen.mjs`, `deploy.ps1` und `server.sh` brechen dann ab.
- Three.js (jsDelivr) und die Schriften (Google Fonts) lädt der Browser der Spielenden weiterhin von dort.
