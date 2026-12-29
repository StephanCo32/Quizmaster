---
name: spiel-verbessern
description: Ein vorhandenes Spiel ändern, erweitern oder einen Fehler beheben.
---

# Spiel verbessern

1. Steckbrief `docs/spiele/<name>.md` lesen. Nach einem Spieleabend mit Problemen auch die Tabelle
   `client_errors` ansehen.
2. Bei sichtbar neuer Oberfläche zuerst `/prototyp` und auf die Wahl warten. 🛑 Kleine Änderungen
   direkt bauen.
3. Bei einem Fehler zuerst einen Test, der ihn zeigt.
4. Bauen. Die Pflichtliste `docs/neue-spiele.md` darf danach nicht schlechter erfüllt sein.
5. `check` und `test:e2e` wie in `CLAUDE.md`. Geänderte Ansichten mit `npm run screenshots` vorher und
   nachher fotografieren und zeigen.
6. Steckbrief und `docs/spieleabend.md` nachziehen.
7. Fragen, ob gemergt und live gestellt werden soll. 🛑 Danach `/release`.
