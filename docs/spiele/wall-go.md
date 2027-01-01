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

## Computerstufen

Alle Stufen schauen gleich weit voraus (eigener Zug, Antwort, nächster eigener Zug). Sie unterscheiden sich
nur darin, wie stark sie sich beim Bewerten irren (`MISTAKE` in `computer.ts`); große Fehler sind seltener als
kleine. Gemessen Computer gegen Computer, je 600 Partien, Anfang abwechselnd: Jede Stufe gewinnt 70–77 %
gegen die Stufe darunter (149–208 Elo), egal wer anfängt. Stufe 1 und 10 sind etwa so stark wie vor dieser
Eichung. Wer Bewertung (`judge` in `engine.ts`) oder Suche ändert, muss die Fehler neu eichen.

`engine.ts` bildet die Regeln aus `game.ts` als Bitmasken nach, damit der Computer schnell rechnet. Ändern
sich die Regeln, müssen beide mit; `engine.test.ts` vergleicht sie.

## Offen gegenüber der Pflichtliste

- Proberunde auf einem echten iPhone steht aus.
- Ob die Computerstufen sich richtig anfühlen, ist nur Computer gegen Computer gemessen.
