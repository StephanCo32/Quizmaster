# Tiefenblubb

Bunte Blasen von unten nach oben schießen: Drei oder mehr gleiche platzen, und was dann lose hängt, fällt
mit. Die Decke rückt nach; man spielt so lange wie möglich auf den eigenen Punkterekord.

|                                 |                                                                                                                                                                  |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Spieler                         | 1                                                                                                                                                                |
| Host                            | keiner                                                                                                                                                           |
| Spieler-Handy                   | zielen (ziehen), loslassen schießt; nächste Blase tauschen; Power-up antippen                                                                                    |
| Display (Publikum am Fernseher) | keins                                                                                                                                                            |
| Ohne Host / allein              | nur so: Kachel auf der Startseite, `/blubb`; am Laptop mit Maus oder Tastatur (Pfeile, Leertaste, S)                                                             |
| Ton                             | Wasserklänge: Schuss, Platzen (steigt bei Ketten), Fallen, Power-up, Decke rückt nach, Ende, neuer Rekord; Musik; still, sobald Tab oder Fenster nicht vorne ist |
| Code                            | `src/lib/blubb/`, `src/components/blubb/` (nur im Browser, ohne Server)                                                                                          |

## Eine Runde

- Fünf Farben, ab 3000 Punkten sechs.
- Nach 6 Schüssen rückt eine neue Reihe nach, ob Treffer oder nicht; mit der Zeit nach 5 und dann 4. Eine
  Anzeige unten links zählt herunter.
- Eine Ziellinie zeigt die Richtung bis zum ersten Abprall.
- Punkte: geplatzte Blasen einfach, heruntergefallene doppelt, Ketten hintereinander mit Faktor.
- Ende, wenn die Blasen die Schusslinie erreichen. Der Rekord bleibt auf dem Gerät gespeichert.

## Power-ups

Einzelne Blasen im Feld tragen ein Zeichen. Wer sie platzen oder fallen lässt, bekommt das Power-up.
Höchstens drei liegen bereit; eingesetzt wird es statt der nächsten Blase, der Zurück-Knopf links neben dem
Oktopus legt es wieder weg.

| Power-up   | Wirkung                                                             |
| ---------- | ------------------------------------------------------------------- |
| Bombe      | sprengt alles im Umkreis von zwei Blasen                            |
| Regenbogen | passt zu jeder Farbe                                                |
| Blitz      | räumt die ganze Reihe, die er trifft                                |
| Farbsauger | entfernt alle Blasen in der Farbe, die er trifft                    |
| Fernrohr   | die Ziellinie zeigt drei Schüsse lang den ganzen Weg mit Abprallern |

## Aussehen

Unter Wasser: gläserne Blasen, ein Oktopus als Werfer. Gewählt am 29.12.2026 aus acht Entwürfen.

## Startseite

Beitreten bleibt oben (am Laptop links), daneben eine Zeile je sofort spielbarem Spiel mit Bild und Knöpfen.

## Offen gegenüber der Pflichtliste

- Keine Lobby, kein Host, kein Display, keine acht Spieler, keine Inhalte zum Pflegen: reines Solo-Spiel.
