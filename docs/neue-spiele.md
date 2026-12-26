# Anleitung für neue Spiele

Diese Bedingungen erfüllt jedes neue Spiel, bevor es live geht. **★** heißt: ausdrücklich so
gewünscht. Ohne Stern: hat sich beim Bau von Quizmaster und Duell um die Geld bewährt.

Die Spiele sind für private Abende mit Freunden. ★ Flüssiges Spielen ist das Wichtigste; Schutz gegen
absichtliches Ausnutzen ist nicht nötig.

## 1. Ansichten

| Ansicht | Gerät | Aufgabe | Pflicht? |
| --- | --- | --- | --- |
| **Host** | Laptop | Spiel anlegen, steuern, korrigieren | ★ immer |
| **Display** | Fernseher | Zeigt allen den Stand | ★ immer |
| **Spieler** | eigenes Handy | Tippen, abstimmen, bereit melden | nur wenn Spieler selbst etwas eingeben |

Quizmaster hat alle drei. Beim Duell führt der Host alles, die Spieler brauchen kein eigenes Gerät.

**Host**
- ★ Zuerst für den **Laptop** gebaut: Was in einer Runde gebraucht wird, passt ohne Scrollen auf
  1366×768, auch mit 8 Spielern. Die Breite wird genutzt (Steuerung neben den Spielern).
- Auf dem Handy bleibt alles bedienbar, ohne seitliches Scrollen (Notfall und Vorbereitung).
- ★ So einfach und intuitiv wie möglich. Der nächste Schritt steht oben.
- ★ Das Display lässt sich direkt aus der Host-Ansicht öffnen, ohne dass der Host abgemeldet wird.
- Vor allem, was sich nicht zurücknehmen lässt, kommt eine Nachfrage.

**Display**
- Aus dem ganzen Raum lesbar, passt ohne Scrollen auf einen 720p-Fernseher.
- Zeigt nie Geheimes: keine Lösungen, Stimmen oder Punkte vor der Auflösung. Es bekommt diese Daten
  gar nicht erst geschickt.
- Schalter für Ton und Vollbild, der Bildschirm bleibt wach.

**Spieler**
- Ein Blick, eine Aktion: groß, was jetzt zu tun ist.
- Beitritt per QR-Code oder Code, ohne Konto.
- Wer wartet, sieht, worauf, und kann wenn möglich schon vorwählen.

## 2. Spielregeln, die immer gelten

- ★ Das Spiel startet aus der gemeinsamen **Lobby**: Der Host wählt es dort aus, niemand tritt neu bei.
- ★ Bis zu **8 Spieler**, und alles passt auch mit 8 auf Display und Handy.
- ★ Der Host kann einen Spieler **jederzeit wieder einsteigen lassen**.
- ★ Der Host kann Geld oder Punkte jedes Spielers **von Hand ändern**.
- Kein Zustand, aus dem es nicht weitergeht: Jede Phase kann der Host beenden oder überspringen.
- Fehlgriffe lassen sich zurücknehmen oder korrigieren.
- ★ Macht in einer Runde **niemand** eine Eingabe, wird die Runde abgebrochen, ohne Punkte.
- Fällt nur ein Teil aus (keine Eingabe, Handy weg, Spieler entfernt), läuft die Runde weiter.
- Läuft eine Zeit ab, zählt, was schon getippt war. Zeiten lassen sich pausieren.
- ★ Einstellungen (Werte, Zeiten, was mitspielt) kann der Host ändern, mit sinnvollem Standard.

## 3. Fragen und Inhalte

- ★ Der Host kann Inhalte selbst anlegen, ändern und löschen.
- ★ Massenimport per CSV.
- ★ Zu jeder Frage gibt es ein Feld für Quelle bzw. Beschreibung.
- ★ Einstellbar, ob bereits gespielte Fragen noch einmal drankommen.
- Zum Start liegt genug Inhalt für mehrere Abende bei.

## 4. Robustheit

- Neu laden oder kurz kein Netz: Jede Ansicht findet zurück, ohne dass etwas verloren geht.
- Doppeltes Tippen oder eine verlorene Antwort bucht nichts zweimal.
- Gleichzeitige Aktionen (alle stimmen auf einmal) stören sich nicht.
- Fehlermeldungen sagen, was zu tun ist.

## 5. Aussehen

- ★ Die gemeinsame Gestaltung der App (lila Showbühne), mit Animationen an den wichtigen Momenten.
- ★ Bei größeren neuen Oberflächen zuerst ein **Prototyp zum Anschauen**, dann der Einbau.
- Wer Bewegung im Gerät abgeschaltet hat, bekommt keine Animationen.
- Die Oberfläche ist komplett deutsch.
- Eigene Namen, Grafiken und Inhalte, keine Kopie eines fremden Spiels.

## 6. Kosten (kostenlose Tarife)

- ★ Sparsam mit Anfragen an die Datenbank: nur laden, wenn sich etwas geändert hat.
- ★ Wenig Speicher: Bilder klein halten und alte wieder löschen.
- Der tägliche Aufruf von `/api/health` hält die Datenbank wach.

## 7. Technik

- Die Regeln stehen als reine Funktionen in `src/lib/<spiel>/`, mit Tests daneben.
- Der Server entscheidet. Befehle so bauen, dass doppelt Senden nichts doppelt bucht (erwartete
  Revision, Rundennummer oder Zielwert mitschicken).
- Ansichten wie in `CLAUDE.md`: eine Datei für Daten und Befehle, eine je Bereich.
- Migrationen funktionieren auch mit der noch laufenden alten Version.

### Wo ein neues Spiel eingehängt wird

- `src/lib/party-game/types.ts`: Art, Name (`GAME_NAMES`) und Spiel-ID (`gameIdOf`)
- eine Migration: neue Art und ID-Spalte in `party_games`, dazu `database.types.ts`
- `src/lib/party-game/store.ts`: Spalte lesen und schreiben
- `src/app/api/host/parties/[partyId]/game/route.ts`: starten und die Lobby-Spieler setzen
- `src/components/party-game/lobby-hub.tsx`: Auswahl für den Host
- `src/app/play/[partyCode]/page.tsx` und `src/app/display/[partyCode]/page.tsx`: Handy und Fernseher
- `src/lib/evening-store.ts`: Siegerehrung
- `scripts/test-players.mjs`: Test-Mitspieler

## 8. Fertig ist ein Spiel, wenn …

- [ ] ein Browser-Test ein ganzes Spiel mit 8 Spielern, Host und Display durchspielt
- [ ] ein zweiter Test Netzausfall, Neuladen und Doppeltipps durchspielt
- [ ] die Randfälle der Regeln Unit-Tests haben (niemand, nur einer, Gleichstand, All-in)
- [ ] der Host bei 1366×768 und 390 px, Spieler bei 390 px und das Display bei 720p geprüft sind
- [ ] `npm run check` und `npm run test:e2e` grün sind
- [ ] die Bedienung in `docs/spieleabend.md` beschrieben ist
- [ ] eine Proberunde mit echten Geräten gelaufen ist

## Ablauf für ein neues Spiel

1. Idee in wenigen Sätzen: Ziel, Ablauf einer Runde, wer was eingibt, wie man gewinnt.
2. Phasen aufschreiben, und je Phase, was Host, Spieler und Display zeigen.
3. Prototyp der Ansichten zeigen und abnehmen lassen.
4. Regeln mit Tests, dann die Ansichten.
5. Prüfen nach Abschnitt 8.
6. ★ Mergen und live stellen erst nach deinem Ja.
