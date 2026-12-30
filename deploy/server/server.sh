#!/usr/bin/env bash
# Auf dem Server mit sudo: Spiele aus /tmp/car-driving-games.tar.gz nach /var/www/<spiel>, je Spiel eine nginx-Einbindung ohne Passwort.
# Muster: matperfekt/deploy/server. Die vorige Fassung bleibt in /var/www/<spiel>.vorher (Rückweg: --zurueck).
# Aufruf (von deploy.ps1): server.sh [--zurueck] [--apps-d <ordner>] [--host <hostname>] <spiel> [<spiel> ...]
set -euo pipefail
WWW=/var/www
APPS_D=/etc/nginx/apps.d          # Ordner, den der TLS-Server-Block per include <ordner>/*.conf einbindet (NGINX_APPS_D)
PAKET=/tmp/car-driving-games.tar.gz
KENNUNG="car_driving_games/deploy/server"   # steht in jeder Einbindung; daran erkennt das Skript seine eigenen Dateien
HOST_NAME=""
ZURUECK=""
SPIELE=()
fehler() { echo "$1" >&2; exit 1; }
while [[ $# -gt 0 ]]; do
    case "$1" in
        --zurueck) ZURUECK=1 ;;
        --apps-d) APPS_D="${2:?--apps-d braucht einen Ordner}"; shift ;;
        --host) HOST_NAME="${2:?--host braucht einen Namen}"; shift ;;
        ueberschlag|peakpower|weitblick) SPIELE+=("$1") ;;
        *) fehler "Unbekannte Option: $1" ;;
    esac
    shift
done
[[ ${#SPIELE[@]} -gt 0 ]] || fehler "Kein Spiel angegeben"
[[ -d "$APPS_D" ]] || fehler "nginx-Ordner $APPS_D fehlt – NGINX_APPS_D in deploy/server/konfiguration.lokal.env setzen"
adresse() { echo "${HOST_NAME:+https://$HOST_NAME}/$1/"; }

# Erst alles prüfen, dann ändern: Ordner und Einbindungen anderer Anwendungen bleiben unberührt
for s in "${SPIELE[@]}"; do
    if [[ -e "$APPS_D/$s.conf" ]]; then
        grep -qF "$KENNUNG" "$APPS_D/$s.conf" || fehler "$APPS_D/$s.conf gehört nicht zu diesen Spielen – nichts geändert"
    elif [[ -e "$WWW/$s" ]]; then
        fehler "$WWW/$s gibt es schon, aber ohne Einbindung dieser Spiele – nichts geändert"
    fi
done

if [[ -n "$ZURUECK" ]]; then
    for s in "${SPIELE[@]}"; do [[ -d "$WWW/$s" && -d "$WWW/$s.vorher" ]] || fehler "Keine vorige Fassung in $WWW/$s.vorher – nichts geändert"; done
    for s in "${SPIELE[@]}"; do
        rm -rf "${WWW:?}/${s:?}.defekt"; mv "$WWW/$s" "$WWW/$s.defekt"; mv "$WWW/$s.vorher" "$WWW/$s"
        echo "Vorige Fassung wieder aktiv (die zurückgenommene liegt in $WWW/$s.defekt): $(adresse "$s")"
    done
    exit 0
fi

# Neben dem Ziel auspacken, damit der Wechsel nur ein Umbenennen ist
neu=$(mktemp -d "$WWW/.car-driving-games.XXXXXX")
trap 'rm -rf "${neu:?}"' EXIT
tar -xzf "$PAKET" -C "$neu" --no-same-owner
for s in "${SPIELE[@]}"; do
    [[ -f "$neu/$s/index.html" && -f "$neu/$s/js/main.js" && -d "$neu/$s/common/js" ]] || fehler "Paket unvollständig ($s: index.html, js/main.js oder common/js fehlt) – nichts geändert"
done
[[ -z "$(find "$neu" -iname '*.glb' -print -quit)" ]] || fehler "Paket enthält ein Fahrzeugmodell (.glb), das nicht veröffentlicht werden darf – nichts geändert"
chown -R root:root "$neu"; find "$neu" -type d -exec chmod 755 {} +; find "$neu" -type f -exec chmod 644 {} +

mkdir "$neu/.conf"
for s in "${SPIELE[@]}"; do
    if [[ -e "$APPS_D/$s.conf" ]]; then cp -p "$APPS_D/$s.conf" "$neu/.conf/$s.conf"; fi
    # Die Dateinamen tragen keine Fassung: alles per ETag abgleichen (304), damit eine neue Fassung sofort und vollständig ankommt
    cat > "$APPS_D/$s.conf" <<NGINX
# $s – statisches Browserspiel, öffentlich, ohne Zugangspasswort ($KENNUNG)
location = /$s { return 301 /$s/; }
location ^~ /$s/ {
    alias $WWW/$s/;
    index index.html;
    gzip on;
    gzip_types text/css application/javascript text/javascript application/json;
    add_header Cache-Control "no-cache" always;
    add_header X-Content-Type-Options nosniff always;
    add_header X-Robots-Tag "noindex, nofollow" always;
}
NGINX
done

# Die Dateien wechseln erst, wenn nginx die Einbindungen annimmt; sonst stehen die vorigen Einbindungen wieder da
if ! nginx -t; then
    for s in "${SPIELE[@]}"; do
        if [[ -e "$neu/.conf/$s.conf" ]]; then cp -p "$neu/.conf/$s.conf" "$APPS_D/$s.conf"; else rm -f "${APPS_D:?}/${s:?}.conf"; fi
    done
    fehler "nginx -t fehlgeschlagen – vorige Einbindungen wiederhergestellt, Spiele unverändert"
fi
for s in "${SPIELE[@]}"; do
    if [[ -d "$WWW/$s" ]]; then rm -rf "${WWW:?}/${s:?}.vorher"; mv "$WWW/$s" "$WWW/$s.vorher"; fi
    mv "$neu/$s" "$WWW/$s"
done
systemctl reload nginx
rm -f "${PAKET:?}"
for s in "${SPIELE[@]}"; do echo "Fertig: $(adresse "$s")"; done
