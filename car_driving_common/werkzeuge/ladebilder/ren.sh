#!/bin/bash
# ren.sh ordner konfig breite samples name
cd /root/w; /root/bl/bin/python -W ignore bl.py r/$1 $2 $3 $4 o/$5.exr 2>&1 | grep -v "^Fra\|Warn\|WARN\|^$\|  m = \|  w = \|Saved" | tail -${6:-3}; /root/bl/bin/python entw.py o/$5.exr $2 r/$1/netze.json o/$5.png
