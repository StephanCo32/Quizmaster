# Durchspiel-Tests

Pictures of every view, for showing a change: `npm run screenshots` (`shots/views.shots.ts`, output in
`screenshots/`, not part of the tests).

Die Tests in `e2e/` spielen alle sieben Spiele so durch wie an einem Abend, mit bis zu acht Spielern,
Fernseher und Host in echten Browsern. Je Spiel gibt es eine ganze Runde und Störfälle wie
Netzausfall, Neuladen und Doppeltipps:

| Spiel             | Ganzer Abend         | Störfälle und Randfälle                                                         |
| ----------------- | -------------------- | ------------------------------------------------------------------------------- |
| Quizmaster        | `quizmaster.e2e.ts`  | `comeback-`, `draft-`, `edge-`, `empty-`, `flaky-`, `odd-`, `stress-quizmaster` |
| Duell um die Geld | `duel.e2e.ts`        | `edge-`, `laptop-`, `lost-answer-`, `phone-`, `side-pot-`, `stress-duel`        |
| Zeitauktion       | `zeitauktion.e2e.ts` | im selben Test                                                                  |
| Heiße Leitung     | `leitung.e2e.ts`     | im selben Test                                                                  |
| Unter dem Hammer  | `hammer.e2e.ts`      | im selben Test                                                                  |
| Rangelei          | `rangelei.e2e.ts`    | zweiter Test in derselben Datei                                                 |
| Wall Go            | `wall.e2e.ts`        | zweiter Test in derselben Datei                                                 |

Dazu kommen die gemeinsame Lobby (`lobby`), die Test-Mitspieler (`test-players`), das App-Symbol
(`app-icon`) und das Fehlerprotokoll (`error-log`).

Sie schlagen auch fehl, wenn eine Seite abstürzt oder der Server mit einem Fehler antwortet. In der
CI laufen sie bei jedem Pull Request, auf drei Maschinen verteilt (`--shard`), jede mit eigener
Datenbank.

Drei Testdateien laufen gleichzeitig auf demselben Server. Eine Datei darf sich deshalb nicht darauf
verlassen, was eine andere angelegt hat, und muss sich einen eigenen Host anlegen. Ausnahme sind
`quizmaster.e2e.ts` und `duel.e2e.ts`: Sie zählen alle Datenbankzugriffe des Servers und laufen zuerst
und allein (Projekt `counted` in `playwright.config.ts`). Wer nur eine Datei prüfen will, spart sie mit
`--no-deps`:

```bash
npm run test:e2e -- hammer --no-deps
```

## Lokal ausführen

```bash
npx supabase start
```

```bash
npx playwright install chromium
```

```bash
npm run test:e2e
```

Die Tests bauen und starten die App selbst. Sie laufen nur gegen ein lokales Supabase und brechen
sonst ab. Ein schon laufender Server auf Port 3000 wird wiederverwendet; er muss dann gegen dasselbe
lokale Supabase gebaut sein und `CONTENT_ADMIN_SECRET=local-e2e-secret` gesetzt haben.

Danach liegen ihre Spiele noch in der lokalen Datenbank, und die Datenbanktests in `npm run check`
erwarten eine leere. Vorher also zurücksetzen:

```bash
npx supabase db reset
```
