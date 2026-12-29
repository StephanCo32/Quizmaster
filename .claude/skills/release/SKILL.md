---
name: release
description: Eine geprüfte Änderung mergen und live stellen. Nur nach ausdrücklichem Ja des Nutzers.
---

# Release

Nur wenn der Nutzer für genau diese Änderung ja gesagt hat.

1. `npm run check` und `npm run test:e2e` waren auf diesem Stand grün.
2. Pull Request nach `main`, auf alle Check-Läufe warten. Bei Rot beheben, nicht umgehen.
3. Squash-Merge.
4. **Migrationen zuerst** (nur wenn `supabase/migrations/` neue Dateien hat). Sie müssen mit der noch
   laufenden Version funktionieren.
5. **Deploy.** Erster Weg ist der Workflow „Production release“ (`.github/workflows/release.yml`), er
   erledigt auch die Migrationen. Scheitert er am `VERCEL_TOKEN`, muss der Besitzer das Secret erneuern.
   Bis dahin über den Vercel-Connector, sofern der Nutzer das erlaubt:
   - Migrationen über den Supabase-Connector, mit Eintrag in `supabase_migrations.schema_migrations`
     in derselben Transaktion.
   - Deployment aus zwei Dateien: eine `package.json` (Abhängigkeit `next` in der Version des Repos,
     Skript `build`) und eine `vercel.json` mit `framework`, `regions` und `crons` wie im Repo, deren
     `installCommand` das Tarball genau dieses Commits von codeload.github.com auspackt und `npm ci` ausführt.
6. **Prüfen:** Deployment `READY` mit der Produktionsdomain, `node scripts/check-release.mjs <URL>` (oder
   dieselben zwei Seiten über den Connector: `/api/health` meldet ok, die Startseite zeigt „Mitspielen“),
   keine neuen Laufzeitfehler, eine geänderte Seite antwortet. Geht etwas nicht, auf das vorige Deployment
   zurückstellen; Migrationen bleiben stehen. Der Workflow tut beides selbst.
7. Arbeitsbranch neu von `origin/main` aufsetzen.
8. Sagen, was live ist und was nicht auf echten Geräten geprüft wurde.
