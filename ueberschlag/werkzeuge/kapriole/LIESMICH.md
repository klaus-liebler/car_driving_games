# Kapriole

Eigener Bau eines großen Viertürers von 1978 (Radstand 2,95 m, Länge 5,39 m, Breite 1,93 m, Höhe 1,41 m), ohne Marke. Braucht `pip install bpy numpy`.

1. `python bau.py`: baut alle Flächen und Anbauteile, schreibt `/tmp/kapriole.pkl`
2. `python zeig.py schraeg,hinten 16`: Studiobilder mit Cycles nach `/tmp`
3. `python ausgabe.py`: Eckenschatten und Farben je Punkt, schreibt `assets/auto_kapriole.json`
4. `node werkzeuge/vorschau.mjs`: Vorschaubild für die Autoauswahl

`schnitt.py` stammt aus `peakpower/werkzeuge/blender/`. Werkstoffe und Kennzeichen stehen in `js/kapriole.js`.
