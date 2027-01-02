# Was ein Spieleabend auf den Gratis-Tarifen verbraucht

Gemessen mit den Durchspiel-Tests (`npm run test:e2e`), Stand Dezember 2026, mit 8 Spielern:

| Durchlauf                              | Datenbankaufrufe | Realtime-Nachrichten | Anfragen an die App | Daten aus der Datenbank |
| -------------------------------------- | ---------------: | -------------------: | ------------------: | ----------------------: |
| Quizmaster: Lobby, 2 Runden, Abschluss |          ca. 510 |              ca. 580 |             ca. 390 |              ca. 1,6 MB |
| Duell: 1 Frage, Einsätze, Finale       |           ca. 70 |               ca. 20 |              ca. 30 |              ca. 0,6 MB |

Die Grenzen pro Monat:

- Supabase Free: API-Aufrufe unbegrenzt, 2 Mio. Realtime-Nachrichten, 200 gleichzeitige
  Verbindungen, 5 GB Datenverkehr ([Preise](https://supabase.com/pricing),
  [Realtime-Grenzen](https://supabase.com/docs/guides/realtime/limits)).
- Vercel Hobby: 1 Mio. Funktionsaufrufe, 100 GB Datenverkehr
  ([Hobby-Tarif](https://vercel.com/docs/plans/hobby)).

Selbst wenn jede Quizmaster-Runde so viel kostete wie der ganze Testdurchlauf, wären bei 20 Runden
pro Abend weit über 100 Abende im Monat möglich. Die Grenzen sind also kein Thema mehr.

Nicht mitgemessen: das Laden der Seiten selbst und Fotos in echter Größe. Ein verkleinertes Foto
hat einige hundert Kilobyte; das bleibt weit unter den 5 GB.

Die Tests haben Obergrenzen (`e2e/usage.ts`) und schlagen fehl, wenn ein Abend deutlich mehr
verbraucht als bisher.
