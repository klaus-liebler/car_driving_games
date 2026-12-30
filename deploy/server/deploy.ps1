<#
.SYNOPSIS
  Packt Überschlag, Peak Power und Weitblick aus dem lokalen Arbeitsverzeichnis und stellt sie auf einem Linux-Server mit nginx
  unter /ueberschlag/, /peakpower/ und /weitblick/ bereit. Ziel: SERVER="admin@host" (bzw. Name aus .ssh\config) in
  deploy\server\konfiguration.lokal.env (nicht im Repository, Vorlage konfiguration.lokal.env.beispiel); -Server überschreibt es.
.DESCRIPTION
  Die Spiele sind rein statisch, alle Pfade relativ. Das Skript
    1. stellt den lokalen Stand mit packen.mjs unter dist\<spiel>\ zusammen (braucht nur Node.js, kein npm install),
    2. packt das nach spiele.tar.gz; Fahrzeugmodelle (*.glb) führen zum Abbruch,
    3. lädt Paket und server.sh per scp hoch und ruft server.sh mit sudo auf (fragt nach dem sudo-Passwort):
       Dateien nach /var/www/<spiel> (vorige Fassung: /var/www/<spiel>.vorher),
       nginx-Einbindung <NGINX_APPS_D>/<spiel>.conf ohne Zugangspasswort (Standard /etc/nginx/apps.d).
.EXAMPLE
  .\deploy\server\deploy.ps1                      # alle drei Spiele packen und ausrollen
  .\deploy\server\deploy.ps1 -Spiel peakpower     # nur ein Spiel (mehrere: -Spiel peakpower,weitblick)
  .\deploy\server\deploy.ps1 -OhneBauen           # dist\ genau so ausrollen, wie es gerade liegt
  .\deploy\server\deploy.ps1 -NurPaket            # nur spiele.tar.gz bauen, nichts hochladen
  .\deploy\server\deploy.ps1 -Zurueck             # vorige Fassung auf dem Server wieder aktivieren (auch mit -Spiel)
  .\deploy\server\deploy.ps1 -Server admin@test.example.org   # einmalig ein anderes Ziel
#>
param(
    [ValidateSet("ueberschlag", "peakpower", "weitblick")]
    [string[]]$Spiel = @("ueberschlag", "peakpower", "weitblick"),
    # SSH-Ziel benutzer@host bzw. Name aus .ssh\config (Standard: SERVER aus konfiguration.lokal.env)
    [string]$Server = "",
    [switch]$OhneBauen,
    [switch]$NurPaket,
    [switch]$Zurueck
)
$ErrorActionPreference = "Stop"
$wurzel = (Resolve-Path (Join-Path $PSScriptRoot "../..")).Path
$paket = Join-Path $PSScriptRoot "spiele.tar.gz"
$serverSkript = Join-Path $PSScriptRoot "server.sh"
$Spiel = @($Spiel | ForEach-Object { $_.ToLowerInvariant() } | Select-Object -Unique)

# Vorgaben des eigenen Servers (konfiguration.lokal.env, nicht im Repository) – gleiche Datei und Schlüssel wie bei MatPerfekt
$lokal = @{}
$lokalPfad = Join-Path $PSScriptRoot "konfiguration.lokal.env"
if (Test-Path $lokalPfad) {
    [IO.File]::ReadAllLines($lokalPfad, [Text.Encoding]::UTF8) |
        ForEach-Object { if ($_ -match '^\s*([A-Z_]+)="([^"]*)"') { $lokal[$Matches[1]] = $Matches[2] } }
}
if (-not $Server) { $Server = $lokal["SERVER"] }
# Ein Satzzeichen am Ende des Befehls bindet PowerShell als Ziel: vor dem Bauen und Hochladen prüfen
if ($Server -and $Server -notmatch '^([A-Za-z0-9._-]+@)?[A-Za-z0-9][A-Za-z0-9.-]*$') {
    throw "Ziel '$Server' ist kein SSH-Ziel (benutzer@host oder Name aus .ssh\config). Steht ein Punkt oder anderes Zeichen am Ende des Befehls?"
}
if (-not $Server -and -not $NurPaket) { throw "Ziel fehlt: SERVER=`"admin@host`" in deploy\server\konfiguration.lokal.env eintragen (nicht im Repository) oder -Server admin@host angeben." }
$optionen = @()
if ($lokal["NGINX_APPS_D"]) {
    if ($lokal["NGINX_APPS_D"] -notmatch '^/[A-Za-z0-9._/-]+$') { throw "NGINX_APPS_D: absoluter Pfad erwartet, nicht '$($lokal["NGINX_APPS_D"])'." }
    $optionen += "--apps-d", $lokal["NGINX_APPS_D"]
}
if ($lokal["HOST"]) {
    if ($lokal["HOST"] -notmatch '^[A-Za-z0-9.-]+$') { throw "HOST: Hostname erwartet, nicht '$($lokal["HOST"])'." }
    $optionen += "--host", $lokal["HOST"]
}

function Auf-Server([string]$argumente) {
    $argumente = (@($argumente) + $optionen + $Spiel | Where-Object { $_ }) -join ' '
    scp $serverSkript "${Server}:/tmp/car-driving-games-server.sh"
    if ($LASTEXITCODE) { throw "Hochladen fehlgeschlagen (VPN verbunden?)" }
    ssh -t $Server "sed -i 's/\r$//' /tmp/car-driving-games-server.sh && sudo bash /tmp/car-driving-games-server.sh $argumente; rc=`$?; rm -f /tmp/car-driving-games-server.sh; exit `$rc"
    if ($LASTEXITCODE) { throw "Auf dem Server fehlgeschlagen" }
}

if ($Zurueck) { Auf-Server "--zurueck"; return }

$dist = Join-Path $wurzel "dist"
if (-not $OhneBauen) {
    node (Join-Path $wurzel "car_driving_common/werkzeuge/packen.mjs") $Spiel
    if ($LASTEXITCODE) { throw "Packen fehlgeschlagen" }
}
foreach ($s in $Spiel) {
    $ordner = Join-Path $dist $s
    if (-not (Test-Path (Join-Path $ordner "index.html"))) { throw "dist\$s fehlt – ohne -OhneBauen aufrufen" }
    if (Get-ChildItem $ordner -Recurse -File -Filter *.glb) { throw "dist\$s enthält ein Fahrzeugmodell (.glb), das nicht veröffentlicht werden darf" }
}

# Relativer Paketname: ein "C:" im Archivnamen hielte ein GNU-tar (Git für Windows) für einen Rechnernamen
Push-Location $dist
try {
    tar -czf "../deploy/server/spiele.tar.gz" $Spiel
    if ($LASTEXITCODE) { throw "tar fehlgeschlagen" }
} finally { Pop-Location }
Write-Host "Paket: $paket ($([math]::Round((Get-Item $paket).Length / 1MB, 1)) MB)"
if ($NurPaket) { return }

scp $paket "${Server}:/tmp/car-driving-games.tar.gz"
if ($LASTEXITCODE) { throw "Hochladen fehlgeschlagen (VPN verbunden?)" }
Auf-Server ""
Remove-Item $paket
