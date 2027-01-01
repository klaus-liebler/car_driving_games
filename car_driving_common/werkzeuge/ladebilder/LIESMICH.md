# Ladebilder (Raytracing mit Blender Cycles)

Motive: Gämse am Aussichtspunkt (Peak Power), Habicht hinter dem Riesenlooping (Überschlag), Mauersegler auf der Passstraße (Weitblick).
Die Bilder entstehen aus den echten Spielszenen: Ein Browser exportiert Netze, Texturen und Gelände aus Sicht der Kamera, Blender rechnet Licht, Gras und Bäume.

Die Skripte erwarten einen Arbeitsordner `/root/w` mit den Spielen unter `/root/w/cdg`, Blender als Python-Paket (`pip install bpy`) in `/root/bl` und zwei Himmel von Poly Haven (CC0) in `/root/w/hdr`: kloofendal_48d_partly_cloudy_puresky und kloppenheim_06_puresky, je 4k.

1. `CHROMIUM=... node halte.mjs peakpower 9301` hält das Spiel offen (ueberschlag 9302, weitblick 9303).
2. Kamerahilfen laden: `node js.mjs 9301 s1.mjs`, `node js.mjs 9302 u1.mjs achterbahn`, dann `u2.mjs`, `node js.mjs 9303 w2.mjs`.
3. Export: `node js.mjs 9301 pp.mjs quer 1` (auch `hoch`; `ue.mjs`, `wb.mjs` entsprechend) nach `r/<pp|ue|wb>_<quer|hoch>/`.
4. Rechnen: `./ren.sh pp_quer pp.json 2560 56 PQ`, Hochformat mit Breite 1440. Etwa 3 bis 7 Minuten je Bild auf vier Kernen. Vorschau: Breite 800, 16 Strahlen.
5. `python webp.py o/PQ.png <groß.webp> <klein.webp> 2560 1280` (hoch: 1440 720).

Ziele: `peakpower/assets/start_*.webp` und `assets/klein/`; `ueberschlag/assets/` und `weitblick/assets/` als `start_*.webp` und `start_*_klein.webp` (kein Ordner `klein`, sonst sucht `packen.mjs` dort die kleinen Bibliotheksbilder).
Keine Fahrzeugmodelle echter Marken als Motiv.
