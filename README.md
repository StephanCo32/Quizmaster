# Quizmaster

Seven party games for people sharing the same room: Quizmaster (picture captions), Duell um die
Geld (estimating and betting), Zeitauktion (holding a buzzer), Heiße Leitung (guessing hidden
words in a mock TV phone-in show), Unter dem Hammer (bidding on items of unknown worth), Rangelei (putting
entries into a ranking, one after the other) and Wall Go (moving pieces and walling in territory). On the start page there is also Tiefenblubb, a bubble shooter for one. A Host runs the evening on a laptop, a shared screen shows it
and the Players join on their phones. The interface is German.

How to run an evening with friends: [docs/spieleabend.md](docs/spieleabend.md) (German).

The end-to-end tests that play all six games are described in [docs/e2e.md](docs/e2e.md).

## Local development

Requirements: Node.js 24 and npm. Docker is required only for the isolated
local Supabase option used by CI.

### Hosted development without Docker

Create a separate, expendable Supabase Development project and configure this
checkout from Git Bash:

```bash
./scripts/setup-development.sh
```

The wizard configures localhost Auth redirects, writes Development-only API
values to ignored `.env.local`, links the project, previews and applies pending
migrations, runs transactional pgTAP through the Supabase Management API, and
verifies `/api/health`. It does not require Docker and never writes the database
password to disk. Never select or link the Production project in this workflow.

After setup, use the normal application command:

```bash
npm run dev
```

Run the remote database contract independently with:

```bash
npm run test:db:linked
```

### Isolated local development with Docker

```bash
npm install
npx supabase start
cp .env.example .env.local
npm run dev
```

Copy the local API URL, publishable key, and service-role key printed by
`supabase start` into `.env.local`. Then open `http://localhost:3000`.

Application routes:

- `/host`: the Host's Lobbies and the question and topic libraries
- `/play`, `/join/CODE`: the Players' phones
- `/display`: the shared screen
- `/api/health`: application and Supabase connectivity

Where the code lives is listed in [CLAUDE.md](CLAUDE.md).

## Allein ausprobieren

Mit laufender App (`npm run dev`) als Host eine neue Lobby anlegen, dann in einem zweiten Terminal:

```bash
npm run mitspieler -- ABC123 8
```

`ABC123` ist der Code der Lobby, die Zahl (1–8) die Anzahl der Test-Mitspieler. Sie treten bei, sind bereit,
schreiben Bildunterschriften, stimmen ab, drücken in der Zeitauktion den Buzzer und
rufen in der Heißen Leitung an, bieten bei Unter dem Hammer mit, setzen in der Rangelei und ziehen bei Wall Go. Beim Duell trägt der Host
alles ein. Läuft nur gegen `localhost`, nie gegen die Live-Seite.

## Verification

```bash
npm run check
```

`check` needs the local Supabase. CI runs the same checks, the end-to-end tests and all migrations
against a local Supabase.

## Production release

Supabase configuration is split by environment: `supabase/config.toml` is
used for local and Development projects, while `supabase/config.production.toml`
is used only by the production release workflow. Do not run `supabase config push`
against Production from a development checkout.

Content admins sign in with their approved Supabase Auth email address and
`CONTENT_ADMIN_SECRET`; this issues a 12-hour HttpOnly session cookie and does
not send an email. Add each admin's Auth user ID to `content_admin_roles` in
both the Development and Production Supabase projects.

For first-time provisioning, run the interactive wizard from a clean `main`
checkout using Git Bash:

```bash
./scripts/setup-production.sh
```

It creates or links the Supabase and Vercel projects, configures the protected
GitHub `production` Environment, starts the first signed release, and guides
uptime-monitor setup. Secret prompts are hidden; values are sent directly to
Vercel and GitHub and are not written to a local environment file.

Production is deployed only from a verified signed semantic-version tag on the
protected default branch:

```bash
git tag -s v0.1.0 -m "Release v0.1.0"
git push origin v0.1.0
```

Without a computer, release the current `main` by hand: on GitHub open
**Actions → Production release → Run workflow**. This skips the signed tag, so
anyone with write access to the repository can release this way. If the
`production` Environment only allows tags, add `main` under its deployment
branches first.

The protected `production` GitHub Environment must define:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `SUPABASE_ACCESS_TOKEN`
- `SUPABASE_DB_PASSWORD`
- `SUPABASE_PROJECT_ID`
- `VERCEL_TOKEN`
- `VERCEL_ORG_ID`
- `VERCEL_PROJECT_ID`
- `APP_URL` (the canonical production URL, for example `https://quizmaster-ebon-beta.vercel.app`)

The release workflow verifies the tag, runs the full check, applies pending
Supabase migrations, and deploys the exact commit to Vercel Frankfurt. Configure
an external uptime monitor against `/api/health` as soon as the Production URL
exists; alert on any non-200 response. Application failures emit structured JSON
to Vercel logs, while database and Auth events remain available in Supabase logs.

Normal releases accept only backward-compatible, forward-only migrations. Before
an exceptional destructive migration, create and verify a Supabase backup in the
Production project and record its recovery point in the release notes. Do not run
the migration until that manual prerequisite is complete.
