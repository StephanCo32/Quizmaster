---
name: neues-spiel
description: Ein neues Partyspiel für Quizmaster von der Idee bis live bauen. Nutzen, wenn ein neues Spiel gewünscht wird.
---

# Neues Spiel

Maßstab ist `docs/neue-spiele.md`. Lies sie ganz, bevor du anfängst. Mit dem Nutzer Deutsch sprechen.
Lege die Schritte als Aufgabenliste an. An jedem 🛑 endet dein Zug mit einer Frage.

1. **Steckbrief** nach `docs/spiele/_vorlage.md` schreiben. Kopiert die Idee ein fremdes Spiel, gib ihm
   eigenen Namen, eigene Grafiken und Inhalte. 🛑
2. **Drei Prototypen** mit dem Befehl `/prototyp`. 🛑
3. **Regeln** als reine Funktionen in `src/lib/<spiel>/game.ts`, Tests daneben.
4. **Ansichten** nach dem Muster eines vorhandenen Spiels, Einhängepunkte laut Abschnitt 7 der
   Pflichtliste. **Ton** nach dem Abschnitt „Ton und Spielgefühl“.
5. **Prüfen:** `npx supabase db reset && npm run check`, dann `npx supabase db reset && npm run test:e2e`.
   Jede neue Ansicht in `shots/views.shots.ts` aufnehmen, `npm run screenshots` und die Bilder ansehen.
6. **Doku:** `docs/spieleabend.md`, Steckbrief, Tabelle in `CLAUDE.md`.
7. Screenshots zeigen und fragen, ob gemergt und live gestellt werden soll. 🛑 Danach `/release`.
