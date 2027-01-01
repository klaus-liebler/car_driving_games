# Sperber in Blender

Blender läuft hier ohne Fenster als Python-Modul: `pip install bpy pyfqmr pillow`. Arbeitsordner ist `/tmp/w/bl`.

1. `halb.py`: Grundform als Unterteilungsfläche (Stützpunkte in `form.py`), linke Hälfte
   Feine Formen (Haubendom, Falze, Absätze an Stoßstange und Heck) stehen in `relief.py`
2. `zerlegen.py`: schneidet Scheiben, Türen, Haube, Leuchten und Gitter heraus (Umrisse in `teile.py`)
3. `lack.py`: Lackbild, `wagen.py`: Fugen, Leuchten, Radläufe, Räder und alle Anbauteile
4. `ausgabe.py`: schreibt `sperber.json` für `assets/`; die Lackbilder kommen nach `assets/` und `assets/klein/` als `sperber_lack.webp`
5. `zeig.py schraeg,hinten 16`: Studiobilder mit Cycles
