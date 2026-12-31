# Wall Go

Figuren ziehen und Mauern bauen; das größte eigene Gebiet gewinnt.

| | |
| --- | --- |
| Spieler | 2–4 (Brett mit 7×7 Feldern) |
| Host | nur starten; bei Hängern eingreifen |
| Spieler-Handy | aufstellen (wählen, bestätigen), ziehen, bauen |
| Display (Publikum am Fernseher) | Brett |
| Ohne Host / allein | „Mit Freunden“ (`/wall`) und „Gegen Computer“ (`/wall/solo`, Stufe 1–10) |
| Farbe | Sand, Weiß, Ziegelrot, Taubenblau, Moosgrün, Senfgelb, Pflaume, Rosé; im Warteraum und zwischen den Spielen wählbar |
| Ton | Effekte und Musik an Display und Handy, die Schalter bleiben wie zuletzt |
| Code | `src/components/wall/`, `src/lib/wall/` |

Bedienung: [spieleabend.md](../spieleabend.md).

## Farben

Ohne eigene Wahl gilt die Sitzreihenfolge. Eine gewählte Farbe ist für die anderen gesperrt: wer zuerst
wählt, behält sie. Wessen gemerkte Farbe schon vergeben ist, bekommt die erste freie und kann eine andere
nehmen. Sobald die erste Figur gesetzt ist, ändert sich bis zum Spielende nichts. Bei einer Runde aus der
Lobby startet das Spiel sofort; die gemerkte Farbe gilt dort, wenn das Handy vor der ersten Figur da ist.

## Gruß nach dem Spiel

Hat der eingegebene Name eine Zeile in `greetings` (klein geschrieben), erscheint nach jedem Spiel (auch zu
mehreren, nur auf dem eigenen Handy) ein Gruß mit einem Foto aus `greeting_photos`, abwechselnd als Polaroid und als Vollbild. Namen,
Texte und Fotos stehen nur in der Datenbank. `until` beendet den Gruß; ganz weg ist er, wenn die Zeilen
gelöscht sind.

## Offen gegenüber der Pflichtliste

- Proberunde auf einem echten iPhone steht aus.
- Ob die Computerstufen sich richtig anfühlen, ist nur Computer gegen Computer gemessen.
