# Spieleabend

**Was das Gerät sich merkt** (nur dort, ohne Cookies): den zuletzt benutzten Namen, die Ton-Schalter und bei
Wall Go die Farbe. War der Ton zuletzt an, kommt er mit dem ersten Tippen wieder, weil Browser vorher nichts
abspielen.

## Eine Lobby für alle Spiele

1. Host: `/host`, „Neue Lobby“. Die Lobby öffnet sich mit QR-Code; „Anzeige öffnen“ für den Fernseher.
2. Alle scannen den QR-Code und geben einmal ihren Namen ein.
3. Spiel wählen: Quizmaster, Duell um die Geld, Zeitauktion, Heiße Leitung,
   Unter dem Hammer, Rangelei oder Wall Go. Handys und Fernseher wechseln mit.
4. „Spiel wechseln“ (bei Quizmaster „Change game“) führt zurück zur Auswahl. Das letzte Duell, die letzte
   Zeitauktion, die letzte Leitung, die letzte Auktion und die letzte Rangelei lassen sich weiterspielen.

Alle Spiele außer Quizmaster gehen mit höchstens 8 Spielern. Neue Leute kommen nur dazu, solange der Beitritt
offen ist und noch keine Quizmaster-Runde läuft.

## Vorbereitung

1. Als Host unter `/host` anmelden (Magic Link).
2. Für das Bildunterschriften-Spiel: unter `/host/templates` eigene Fotos hochladen (oder einen
   Bild-Link einfügen) und je eine offizielle Unterschrift dazu schreiben.
3. Für das Duell um die Geld: unter `/host/duell/fragen` Fragen anlegen, importieren oder die
   Beispielfragen laden. „Alle als CSV sichern“ speichert die Bibliothek. Unter „Kategorien“
   legst du eigene an, benennst sie um oder löschst sie. Zu jeder Frage kannst du eine
   Erklärung und eine Quelle eintragen. Beides siehst nur du während der Runde.
   Für viele Fragen auf einmal: „Vorlage herunterladen“, in Excel ausfüllen (eine Frage pro Zeile,
   Spalten Frage, Antwort, Einheit, Kategorie, Hinweis 1 bis 6), als CSV speichern und
   „CSV importieren“. Bereits vorhandene Fragen werden übersprungen.
   Fertige Schätzfragen liegen in [fragen/schaetzfragen.csv](fragen/schaetzfragen.csv): 200 Stück mit
   zwei Hinweisen und Quelle. Die Antworten habe ich aus den Suchergebnissen zu diesen Seiten übernommen,
   ohne jede Seite selbst zu öffnen, und die Hinweise stammen teils aus Allgemeinwissen. Wirf deshalb
   vor dem Abend trotzdem einen Blick auf die, die du spielst.
4. Fernseher oder Beamer bereitstellen. Für Ton einmal auf der Anzeige „Ton an“
   klicken (Browser erlauben Ton erst nach einem Klick).

**Auf dem Startbildschirm (freiwillig):** Die Seite öffnet sich dann ohne Browserleisten, was vor
allem beim Buzzern hilft. iPhone: in Safari „Teilen“ → „Zum Home-Bildschirm“. Android: in Chrome im
Menü „Zum Startbildschirm hinzufügen“ bzw. „App installieren“. Danach über das Symbol öffnen und
**dort** beitreten; eine Anmeldung im Browser gilt dort nicht (beim iPhone sicher getrennt).

## Bildunterschriften (Quizmaster)

1. In der Lobby „Quizmaster wählen“.
2. Im Browser des Fernsehers (oder des angeschlossenen Rechners) `/display` öffnen, als Host
   anmelden und die Lobby wählen. Dieser Browser ist danach nur noch Anzeige und als Host
   abgemeldet; steuern geht also von einem anderen Gerät oder Browser.
   Hängt der Fernseher an deinem eigenen Rechner: in der Host-Ansicht **Anzeige öffnen** drücken
   und den neuen Tab auf den Fernseher ziehen. Dabei bleibst du als Host angemeldet.
3. Freunde scannen den QR-Code, geben einen Namen ein und drücken „Ich bin bereit“.
4. Runden aus dem Katalog wählen (oder „zufällige Runden hinzufügen“), dann „Schreiben starten“.
5. Alle schreiben, dann wird reihum abgestimmt. Wer getippt, aber nicht abgeschickt hat: kurz
   vor Ablauf wird der Text von selbst gesendet. Das Handy vibriert, wenn man dran ist (nicht auf
   iPhones). Wer noch wartet, kann seinen Buchstaben schon antippen und schickt ihn ab, wenn er
   dran ist. Schickt niemand einen Text, wird die Runde abgebrochen (keine Abstimmung, keine
   Punkte), und es geht mit der nächsten weiter. Nach der letzten Stimme beginnt die Auflösung:
   Karten einzeln antippen, „Ergebnis zeigen“, „Nächste Runde“.
6. „Spiel beenden“ zeigt den Sieger. Punkte lassen sich danach noch korrigieren.

Wer den Tab geschlossen hat, scannt den QR-Code noch einmal und ist wieder drin.
Geht jemand früher, entfernt der Host die Person; die Runde läuft ohne sie weiter.
War es ein Versehen: in der Host-Ansicht unter „Removed“ wieder reinlassen.

## Duell um die Geld

Die Spieler brauchen nur Stift, Zettel oder Tafel und Spielgeld. Kein Handy.

1. Unter `/host/duell` Namen und Startgeld eintragen. Die Namen vom letzten Mal stehen schon da.
   Dort wählst du auch, welche Kategorien dabei sind, welche Chips benutzt werden und was sie
   wert sind. Voreingestellt: Weiß 1, Rot 5, Blau 10, Grün 25, Schwarz 100. Lila (500) und
   Gelb (1000) kannst du dazunehmen. Beides lässt sich im
   Spiel unter „Kategorien und Chips“ ändern.
   Vor jeder Frage sucht der Spieler eine Kategorie aus, oder du drückst **Glücksrad drehen**.
   Die Frage kommt zufällig aus den noch offenen dieser Kategorie.
   Was schon einmal auf der Anzeige war, kommt auch in späteren Spielen nicht wieder, außer du
   erlaubst es unter „Kategorien, Chips und alte Fragen“. „Gespielt zurücksetzen“ in der
   Fragen-Bibliothek macht alles wieder frisch. Gesetzte Chips tippst du am
   Spielerfeld an.
2. „Anzeige öffnen“ und das Fenster auf den Fernseher ziehen.
3. Pro Frage:
    - Frage auswählen und „Frage zeigen“, bei Bedarf „Von allen einziehen“ (Grundeinsatz).
    - Schreibzeit starten (30, 60 oder 90 Sekunden).
    - Hinweise einzeln zeigen und dazwischen setzen lassen: Mitgehen, Chips, All-in, Aufgeben.
    - „Antwort aufdecken“, dann die Schätzungen in die Felder der Spieler tippen. Wer am nächsten
      liegt, ist für den Topf schon ausgewählt.
    - Tippst du mehr ein, als jemand hat, wird vor dem All-in nachgefragt.
    - Side-Pot: Wer All-in ist, gewinnt von jedem höchstens so viel, wie er selbst gesetzt hat. Bleibt
      etwas im Topf, tippst du dafür den nächsten Gewinner an. Kann es nur noch einer bekommen,
      geht es automatisch an ihn.
4. „Spiel beenden“ zeigt die Siegertafel.

Vertippt? „Rückgängig“ nimmt Schritt für Schritt zurück. Ein Klick auf den Kontostand korrigiert ihn.

## Datenbank wachhalten

Kostenlose Supabase-Projekte werden nach längerer Pause angehalten. Deshalb ruft Vercel einmal am Tag
`/api/health` auf, was eine kleine Abfrage an die Datenbank schickt (`crons` in `vercel.json`).

## Abendwertung

`/host/abend` (auch als Knopf auf der Startseite) zählt alle Spiele der letzten 18 Stunden
zusammen: Quizmaster-Räume, Duelle, Zeitauktionen (dort zählen die gewonnenen Runden), Heiße Leitungen (dort zählt
das Geld), abgerechnete Auktionen (Restgeld plus Wert der Stücke) Wall-Go-Spiele (das letzte zu Ende gespielte: die eroberten Felder), Rangeleien (die letzte beendete Runde:
nur wer gewonnen hat, liegt vorn). Für jeden Gegner, den man in einem Spiel hinter sich lässt,
gibt es einen Punkt. Wer in mehreren Spielen mitmacht, sollte überall denselben Namen verwenden.
Leg dafür an jedem Abend eine neue Lobby an: Gezählt werden nur Räume, die in diesem Zeitraum
erstellt wurden, und innerhalb einer Lobby laufen die Punkte von Runde zu Runde weiter.

Den aktuellen Stand zeigen auch die Host-Lobby und das Wartebild der Anzeige („Abendstand“). Ist in der
Zeitauktion „Rundensieger zeigen“ aus, zählt sie dort erst, wenn sie beendet ist.

**Siegerehrung:** In der Host-Lobby „Siegerehrung zeigen“. Anzeige und Handys zeigen das Podest und
je einen Champion pro Spiel. Verlangt der Browser für Ton erst einen Klick, erscheint auf der Anzeige
„Fanfare abspielen“. „Siegerehrung beenden“ führt zurück.

## Wenn etwas gehakt hat

Handys und Anzeige schreiben Abstürze, unbeantwortete Anfragen und Verbindungsabbrüche mit Uhrzeit,
Seite und Gerätetyp in die Tabelle `client_errors` (ohne Namen oder Eingaben, 30 Tage). Nach dem Abend
Claude bitten: „Schau ins Fehlerprotokoll.“

## Zeitauktion

Alle haben gleich viel Zeit (Standard: 10 Minuten) für 16 Runden. Pro Runde gewinnt, wer den Buzzer am
längsten hält; jede und jeder bezahlt die eigene gehaltene Zeit. Am Ende zählen die gewonnenen Runden.

1. Host: `/host/zeit`, Spiel anlegen, „Anzeige öffnen“.
2. Alle scannen den QR-Code (auf der Anzeige oder beim Host) und geben ihren Namen ein. Ein neues Handy
   mit demselben Namen übernimmt den Platz.
3. „Runde starten“: 5 Sekunden Countdown. Nur wer beim Start drückt, ist dabei; vorher loslassen kostet
   nichts. Die Anzeige zeigt nur die laufende Zeit. Auf dem Handy steht **keine** eigene Zeit: Restzeit
   und Einsatz sieht nur der Host.
4. Wenn alle losgelassen haben, stehen die längste Zeit und (abschaltbar) der Name da.

Drückt niemand, zählt die Runde nicht. Gleiche Zeit: kein Rundensieger. Gleich viele Siege am Ende:
gemeinsamer Sieg. Der Host kann eine laufende Runde abbrechen, ein hängendes Handy „Loslassen“, die letzte
Runde zurücknehmen und Restzeit oder Siege von Hand ändern.

## Heiße Leitung

Die Anrufsendung aus dem Nachtprogramm: Ein Thema („Vogel mit 2 H im Namen“), darunter verdeckte Begriffe
unter Geldscheinen. Wer eine Idee hat, „ruft an“. Am Ende gewinnt, wer das meiste Spielgeld hat.

1. In der Lobby „Leitung öffnen“, dann „Anzeige öffnen“ und das Fenster auf den Fernseher ziehen.
2. Thema aussuchen oder „Zufällig“ lassen und „Thema 1 starten“.
3. Alle drücken auf dem Handy „ANRUFEN!“. Eine halbe Sekunde nach dem ersten Anruf steht die Leitung zu
   **einer** der anrufenden Personen. Wer in dieser halben Sekunde drückt, hat die gleiche Chance.
4. Die Person sagt ihre Antwort laut. Du tippst beim passenden Begriff auf „… € an …“: Der Schein klappt
   weg und das Geld ist gebucht. Passt nichts, „Falsch“ (die Person ist dann gesperrt). „Auflegen ohne Sperre“,
   wenn jemand versehentlich angerufen hat.
5. Ein Thema läuft, bis du das nächste startest. Vorher „Alle aufdecken“, wenn alle die Lösung sehen
   sollen. Der Regler „Sperre nach Falsch“ geht von 0 bis 120 Sekunden (Start: 10) und lässt sich jederzeit
   verstellen; stellst du ihn herunter, kommen auch schon Gesperrte früher frei.
   Hängt ein Begriff, zeigt „Tipp“ daneben jedes Mal einen weiteren Buchstaben („H _ _ _ _ _ _“).
6. „Sendung beenden“ zeigt, wer gewonnen hat.

Vertippt? „Zurück“ verdeckt den Begriff wieder und nimmt das Geld zurück. „Thema abbrechen“ zieht alles aus
diesem Thema wieder ab. Der Stift ändert den Kontostand von Hand; das Personen-Symbol daneben nimmt
jemanden raus oder holt die Person wieder rein. Unter „Einstellungen“: Geldwerte und ob schon
gespielte Themen wiederkommen dürfen.

**Töne:** Auf der Anzeige „Ton an“ klicken. Es klingelt wie ein altes Telefon (laut und dreimal), die Kasse klingelt, bei „Falsch“ brummt es.
Unter „Eigene Töne“ wählst du für jeden Moment eigene Audiodateien (bei mehreren wird zufällig eine
gespielt). Sie bleiben nur im Browser des Fernsehers, also dort einmal einrichten.

**Themen** verwaltest du unter `/host/leitung` (in der Lobby „Themen verwalten“). 40 sind zum Start dabei.
Jedes Thema hat bis zu 8 Begriffe, von oben nach unten steigt der Geldwert. Für viele auf einmal:
„CSV herunterladen“ als Vorlage, in Excel ergänzen (Spalten Thema, Begriff 1 bis 8, Quelle) und die neuen
Zeilen „CSV importieren“. Importiert wird, was in der Datei steht, auch Themen, die es schon gibt.
Es zählt nur, was verdeckt auf der Liste steht; ob eine andere richtige Antwort trotzdem Geld bringt,
entscheidest du (Kontostand von Hand).

## Unter dem Hammer

Alle bieten mit Spielgeld auf Gegenstände, deren wahren Wert keiner kennt. Am Ende zählt das Restgeld plus
der wahre Wert aller ersteigerten Stücke.

1. In der Lobby das Startgeld eintragen (voreingestellt: 1.000 €), „Auktion eröffnen“, dann „Anzeige öffnen“ und das Fenster auf
   den Fernseher ziehen.
2. Einen Gegenstand aussuchen und „Aufrufen“. Name, Bild, Sterne und Beschreibung sehen alle, den Wert nur du
   („Werte anzeigen“, Vorsicht, wenn jemand auf deinen Bildschirm schaut).
3. Alle bieten am Handy: +1 €, +5 €, +10 € oder ein eigener Betrag. Mit dem ersten Gebot läuft der Countdown
   (Start: 9 Sekunden) und beginnt mit jedem Gebot neu. Läuft er ab, ist verkauft. „Zuschlag jetzt“,
   „Pause“ und „Abbrechen“ liegen beim Host. Ohne Gebot passiert nichts, bis du abbrichst.
4. „Zur Abrechnung“: Stück für Stück aufdecken, was bezahlt wurde und was es wert ist. Mit dem letzten Stück
   steht der Sieger fest.

Vertippt? „Letzten Zuschlag zurücknehmen“ gibt das Geld zurück. Der Stift ändert einen Kontostand, das
Personen-Symbol nimmt jemanden raus oder holt die Person wieder rein. Unter „Einstellungen“: Startgeld,
Countdown, kleinster Schritt und ob früher versteigerte Gegenstände wiederkommen dürfen. Das Geld der anderen
sehen die Spieler nicht.

**Gegenstände** verwaltest du unter `/host/hammer` (in der Lobby „Gegenstände verwalten“). 19 sind zum Start
dabei, genug für etwa zwei Abende. Ihre Preise (Stand Dezember 2026) stammen aus Suchergebnissen, die ich
nicht auf den Seiten selbst geprüft habe; die Sterne und Bewertungszahlen sind für die Show erfunden.

- **Von Hand:** Foto hochladen oder Bild-Link einfügen, Name, Beschreibung, Sterne, Anzahl Bewertungen, Wert
  und Quelle.
- **Von Amazon:** Unter „Von Amazon übernehmen“ den Knopf „Zum Hammer“ einmal in die Lesezeichenleiste
  ziehen. Auf einer Amazon-Produktseite anklicken: Das Formular füllt sich, du prüfst und speicherst. Das geht
  am Rechner, und wenn Amazon seine Seite umbaut, kann Feld für Feld etwas fehlen.
- **Viele auf einmal:** „CSV herunterladen“ als Vorlage (Spalten Name, Beschreibung, Sterne, Bewertungen,
  Wert, Bild-Link, Quelle; nötig sind nur Name und Wert), ergänzen und die neuen Zeilen „CSV importieren“.

## Rangelei

Reihum setzt jede Person einen Eintrag aus der gemeinsamen Auswahl in eine Rangliste: darüber, darunter oder
dazwischen. Stimmt es, bleibt sie heil; liegt sie falsch, kostet es ein Leben, und der Eintrag geht zurück in
die Auswahl. Wer am Ende die meisten Leben hat, gewinnt.

1. In der Lobby Leben eintragen (Start: 3), „Rangelei starten“, dann „Anzeige öffnen“ und das Fenster auf den
   Fernseher ziehen.
2. Eine Liste aussuchen und „Spielen“. Ein Eintrag liegt schon in der Rangliste, 8 stehen zur Auswahl, der Rest
   wartet in der Reserve und rückt nach.
3. Wer dran ist, tippt am Handy den Eintrag und die Stelle an und drückt „Festlegen“. Der Fernseher zeigt
   mit, was angetippt ist. Läuft die Bedenkzeit (Start: 1 Minute) ab, zählt das Angetippte; ist noch nichts
   an seinem Platz, ist ein Leben weg.
4. Du drückst „Auflösen“, dann „Weiter“.

Die Werte siehst nur du. „Werte im Ranking: Verdeckt“ deckt sie für alle auf; ein falsch gesetzter Eintrag
zeigt seinen Wert auch dann nicht.

Vertippt? „Doch zurücknehmen“ vor dem Auflösen, „Zug zurück“ danach (das Leben kommt wieder). „Für … setzen“
hilft, wenn ein Handy fehlt, „Überspringen“, wenn jemand gerade weg ist. „Pause“ und „± 15 s“ ändern die Uhr,
die Plus- und Minus-Knöpfe die Leben, das Personen-Symbol nimmt jemanden raus oder holt die Person wieder rein.
Wer mitten in einer Runde dazukommt, schaut zu und spielt ab der nächsten.

**Listen** verwaltest du unter `/host/rangelei` (in der Lobby „Listen verwalten“). 6 sind zum Start dabei:
Filme, deutsche Städte, Länder nach Fläche, Berge, Gebäude, Ereignisse nach Jahr. Ihre Werte sind gerundet und
wurden im Dezember 2026 per Websuche nachgeschlagen. Filmeinnahmen und Einwohnerzahlen ändern sich.

- **Von Hand:** Name, was oben und unten steht, Einheit, Quelle und mindestens 3 Einträge mit Zahl.
- **Viele auf einmal:** „CSV herunterladen“ als Vorlage (Spalten Liste, Eintrag, Wert, Einheit, Oben, Unten,
  Quelle; eine Zeile pro Eintrag), ergänzen und die neuen Zeilen „CSV importieren“.

## Wall Go

Bekannt aus „The Devil's Plan“: 7×7 Felder, 2 bis 4 spielen am Handy, wer
sonst noch in der Lobby ist, schaut zu und kommt im nächsten Spiel zuerst dran.

1. In der Lobby „Wall Go starten“. Mehr musst du nicht tun. „Anzeige öffnen“ zeigt das Brett auf dem Fernseher.
2. **Aufstellen:** reihum ein freies Feld antippen, erst vorwärts, dann rückwärts. Bei 3 oder 4 hat jede Person
   2 Figuren. Bei 2 sind es 4: zwei stehen schon über Kreuz, zwei stellt ihr selbst.
3. **Zug:** eigene Figur antippen, höchstens 2 Felder weit ziehen (auch um die Ecke, nie durch Mauern oder
   Figuren) oder stehen bleiben (Figur noch einmal antippen), dann eine Seite für die Mauer wählen und
   „Mauer bauen“. Wer darf, kann vor dem Ziehen eine Mauer neben der Figur einreißen. Wie oft,
   stellst du unter „Mauer einreißen“ ein (Lobby und Host-Seite, gilt ab dem nächsten Spiel): wie in der Show
   (ab 3 Spielern 1×), aus oder 1–3× für alle.
4. **Ende:** sobald kein Gebiet mehr zwei Leuten gehört. Jedes Feld in deinen Gebieten zählt. Bei Gleichstand
   gewinnt das größte einzelne Gebiet, sonst teilt ihr euch den Sieg.

Jeder Zug hat 90 Sekunden. Läuft die Zeit ab, wird zufällig aufgestellt oder an einer eigenen Figur gebaut;
tut eine ganze Runde lang niemand etwas, wird das Spiel abgebrochen. „Noch eine Runde“ geht von jedem
Mitspieler-Handy. Hakt es, hilfst du am Laptop mit „Zug überspringen“, „Pause“, „Raus“ / „Wieder rein“ oder
änderst die Sekunden. Punkte von Hand ändern gibt es hier nicht: Die Felder ergeben sich aus dem Brett.

Der letzte Zug ist vier Sekunden lang auf dem Brett markiert: ein Pfeil zeigt den Weg der Figur (blieb sie stehen, hat sie
einen goldenen Ring), die neue Mauer leuchtet, auf einer eingerissenen liegt ⚒. **Ton:** auf der Anzeige „Ton an“
für die Geräusche und „Musik an“ für die Spannungsmusik (eigene Komposition), am Handy „Ton aus“ und
„Musik aus“ antippen.

**Ohne Host (zu zweit unterwegs):** Auf der Startseite bei Wall Go „Mit Freunden“, Namen eingeben, „Runde öffnen“.
Die anderen öffnen den geteilten Link oder tippen den Code auf der Startseite ein. Wer die Runde geöffnet
hat, drückt „Start“; danach reicht „Noch eine Runde“. 2 bis 4 Personen,
ein Fernseher ist freiwillig. Mit „Runde schließen“ (vor dem Start oder nach einem Spiel) endet die Runde:
Alle Handys landen auf der Startseite und der Code gilt nicht mehr.

**Allein gegen den Computer:** Auf der Startseite bei Wall Go „Gegen Computer“, den Namen eingeben, dann eine Stufe von
1 (ganz leicht) bis 10 oder eine Meister-Stufe (11 bis 14, deutlich schwerer) wählen. Der Computer überlegt jedes Mal ein paar Sekunden. Ohne Zeitlimit und ohne „Mauer einreißen“ (wie immer zu zweit). Die Runde läuft nur auf
diesem Handy; Neuladen beginnt von vorn.

## Tiefenblubb (allein)

Der Bubble Shooter braucht weder Lobby noch Fernseher: auf der Startseite „Tiefenblubb spielen“, dann
„Losblubbern“. Am Handy ziehen zum Zielen und loslassen, am Laptop mit der Maus oder mit Pfeiltasten und
Leertaste (S tauscht die Blase). Drei gleiche platzen; was dann lose hängt, fällt mit. Blasen mit Zeichen
bringen ein Power-up, höchstens drei liegen bereit. Die Runde endet, wenn die Blasen die Linie erreichen.
Rekord und Ton-Einstellungen bleiben auf dem Gerät. Eine angefangene Runde wird nicht gespeichert.
