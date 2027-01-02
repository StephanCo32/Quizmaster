# Quizmaster

Alle schreiben Bildunterschriften zu einem Foto und stimmen ab; die meisten Punkte gewinnen.

|                                 |                                                                                |
| ------------------------------- | ------------------------------------------------------------------------------ |
| Spieler                         | über die gemeinsame Lobby                                                      |
| Host                            | Runden wählen, auflösen, Punkte korrigieren                                    |
| Spieler-Handy                   | schreiben, abstimmen                                                           |
| Display (Publikum am Fernseher) | Foto, Texte, Ergebnis                                                          |
| Ohne Host / allein              | nein                                                                           |
| Ton                             | Effekte am Display, Fanfare bei der Siegerehrung                               |
| Code                            | `src/components/{host,player,display}/`, Rundenlogik in `supabase/migrations/` |

Bedienung: [spieleabend.md](../spieleabend.md).

## Offen gegenüber der Pflichtliste

- Handy ohne Ton.
- Oberfläche stellenweise englisch („Change game“, „Removed“).
