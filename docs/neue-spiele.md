# Pflichtliste für Spiele

Diese Bedingungen erfüllt jedes neue Spiel, bevor es live geht; Verbesserungen dürfen sie nicht
verletzen. **★** heißt: ausdrücklich so gewünscht. Ohne Stern: hat sich beim Bau bewährt.

Den Ablauf führen die Befehle `/neues-spiel` und `/spiel-verbessern`. Was für ein einzelnes Spiel
gilt, steht in seinem Steckbrief unter [spiele/](spiele/).

Die Spiele sind für private Abende mit Freunden. ★ Flüssiges Spielen ist das Wichtigste; Schutz gegen
absichtliches Ausnutzen ist nicht nötig.

## 0. Steckbrief

Vor dem ersten Code gibt es `docs/spiele/<name>.md` nach der [Vorlage](spiele/_vorlage.md): Ziel, eine
Runde, Eingaben, Sieg, Spielerzahl, Ansichten, Ton, ohne Host oder allein. Wo ein Spiel von dieser Liste
abweicht, steht das dort mit Grund.

## 1. Ansichten

★ Für jedes Spiel werden **Host, Spieler und Display (Publikum am Fernseher)** einzeln entworfen.

| Ansicht                             | Gerät         | Aufgabe                             | Pflicht?                               |
| ----------------------------------- | ------------- | ----------------------------------- | -------------------------------------- |
| **Host**                            | Laptop        | Spiel anlegen, steuern, korrigieren | ★ immer                                |
| **Display** (Publikum am Fernseher) | Fernseher     | Zeigt allen den Stand               | ★ immer                                |
| **Spieler**                         | eigenes Handy | Tippen, abstimmen, bereit melden    | nur wenn Spieler selbst etwas eingeben |
| **Ohne Host / allein**              | eigenes Handy | Von der Startseite aus spielen      | nur wenn es für das Spiel Sinn ergibt  |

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
- ★ Was sich nicht zurücknehmen lässt (etwa eine Figur setzen), wird erst gewählt und dann bestätigt.

**Ohne Host / allein** (falls im Steckbrief)

- Start über eine sichtbare Kachel auf der Startseite, nicht über einen Textlink.
- Wer eine Runde öffnet, kann sie auch wieder schließen; alle landen auf der Startseite.
- ★ Ein Computergegner lässt sich ein paar Sekunden Zeit, mit Zufall, damit man mitkommt.
- Schwierigkeitsstufen sind gegeneinander nachgemessen, nicht nur benannt.

## Ton und Spielgefühl

- ★ Effekte für: du bist dran, eigene Aktion, Zeit läuft ab, Auflösung, Sieg.
- Ton und Musik lassen sich auf Fernseher **und** Handy getrennt schalten; auf dem iPhone geprüft
  (`src/lib/ui/audio.ts`). Kein Ton ohne vorheriges Antippen.
- ★ Neue Klänge zuerst als 3–4 Hörproben zur Auswahl. Nur eigene Kompositionen und Aufnahmen.
- ★ Der letzte Zug ist einige Sekunden sichtbar markiert.
- Die Regeln stehen kurz im Spiel selbst.

## 2. Spielregeln, die immer gelten

- ★ Das Spiel startet aus der gemeinsamen **Lobby**: Der Host wählt es dort aus, niemand tritt neu bei.
- ★ Bis zu **8 Spieler** (weniger nur, wenn der Steckbrief es begründet), und alles passt auch mit der Höchstzahl auf Display und Handy.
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
- ★ Bei neuen Spielen und größeren Oberflächen zuerst **drei Prototypen zum Anschauen**, dann der Einbau.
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

- `src/lib/party-game/games.ts`: Name, Beschreibung, Spielerzahl, Knopftexte, ID-Spalte. Danach zeigt
  die Typprüfung, was noch fehlt.
- eine Migration: neue Art und ID-Spalte in `party_games`, dazu `database.types.ts`
- `src/lib/<spiel>/store.ts`: auf `gameStore` aus `src/lib/game-store.ts` aufsetzen, Tabelle dort eintragen
- `src/app/api/host/parties/[partyId]/game/route.ts`: starten und die Lobby-Spieler setzen
- `src/components/party-game/`: Karte in `lobby-hub.tsx`, Handy in `phones.ts`, Fernseher in `screens.tsx`,
  Kopf der Host-Seiten in `game-shell.tsx`
- `src/lib/evening-store.ts`: Siegerehrung
- `scripts/test-players.mjs`: Test-Mitspieler

## 8. Fertig ist ein Spiel, wenn …

- [ ] ein Browser-Test ein ganzes Spiel mit der Höchstzahl an Spielern, Host und Display durchspielt
- [ ] ein zweiter Test Netzausfall, Neuladen und Doppeltipps durchspielt
- [ ] die Randfälle der Regeln Unit-Tests haben (niemand, nur einer, Gleichstand, All-in)
- [ ] der Host bei 1366×768 und 390 px, Spieler bei 390 px und das Display bei 720p geprüft sind, mit
      Screenshots zur Abnahme
- [ ] Effekte und Schalter vorhanden sind
- [ ] `npm run check` und `npm run test:e2e` grün sind
- [ ] die Bedienung in `docs/spieleabend.md` beschrieben ist
- [ ] eine Proberunde mit echten Geräten gelaufen ist

## Ablauf für ein neues Spiel

🛑 heißt: ohne dein Ja geht es nicht weiter.

1. Steckbrief. 🛑
2. Drei Prototypen der Ansichten, als Bilder für Handy und Laptop. 🛑
3. Regeln als reine Funktionen mit Tests.
4. Ansichten, Ton, Inhalte.
5. Prüfen nach Abschnitt 8.
6. Screenshots zeigen. 🛑 ★ Mergen und live stellen erst nach deinem Ja.
7. Nach dem ersten echten Abend: Rückschau, offene Punkte in den Steckbrief.
