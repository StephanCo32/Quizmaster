# Durchspiel-Tests

Zwei Tests spielen beide Spiele so durch wie an einem Abend, mit acht Spielern, Fernseher und
Admin in echten Browsern:

- `e2e/quizmaster.e2e.ts`: Foto-Upload, Lobby, Beitritt, zwei Runden mit Schreiben, Abstimmen,
  Auflösung und Ergebnis, Abschluss und nächstes Spiel.
- `e2e/duel.e2e.ts`: CSV-Import, Einsätze, Aufgeben, Schätzungen, Auflösung, Topf, Geld ändern,
  Wiedereinstieg und Finale.

Sie schlagen auch fehl, wenn eine Seite abstürzt, der Server mit einem Fehler antwortet oder etwas
nicht mehr auf einen 720p-Fernseher passt. In der CI laufen sie bei jedem Pull Request.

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
