# Quizmaster: working notes

Seven party games for friends in one room, plus the solo bubble shooter **Tiefenblubb**: **Quizmaster** (picture captions),
**Duell um die Geld** (estimating and betting), **Zeitauktion** (holding a buzzer against a
time budget), **Heiße Leitung** (guessing hidden words in a mock TV phone-in show),
**Unter dem Hammer** (bidding on items whose worth nobody knows), **Rangelei** (putting entries into a ranking) and
**Wall Go** (moving pieces and walling in territory). The whole UI is German; the code and CONTEXT.md use the English domain words (a Party is
"Lobby" on screen). Smooth play matters more than hardening.

Words and rules of the domain: [CONTEXT.md](CONTEXT.md). Decisions: [docs/adr/](docs/adr/).
How an evening is played: [docs/spieleabend.md](docs/spieleabend.md).
**Every game** meets the checklist in [docs/neue-spiele.md](docs/neue-spiele.md); what is special about one
game is in [docs/spiele/](docs/spiele/). Skills: `/neues-spiel`, `/spiel-verbessern`, `/prototyp`, `/release`.

**Stop and ask** before building a new game (profile, then three prototypes) and before every merge and
release.

## Where things are

| Path                                                   | What is in it                                                                                                                                      |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/**/page.tsx`                                  | Loads data on the server, hands it to one component                                                                                                |
| `src/app/api/`                                         | Route handlers; they check who asks, then call `src/lib`                                                                                           |
| `src/components/host/party-setup.tsx`                  | Host view: layout only. `party/use-host-party.ts` holds state and commands, one file per panel next to it                                          |
| `src/components/player/player-lobby.tsx`               | Player's phone: same pattern, in `lobby/`                                                                                                          |
| `src/components/display/display-overview.tsx`          | Shared screen: same pattern, in `overview/`                                                                                                        |
| `src/components/party-game/`, `src/lib/party-game/`    | One Lobby for all games: the Host chooses, phones and TV follow                                                                                    |
| `src/lib/game-store.ts`, `src/lib/party-game/games.ts` | How every one-document game is read and changed; the list of games                                                                                 |
| `src/lib/csv.ts`, `src/lib/realtime/use-time-view.ts`  | Shared by several games: CSV reader, keeping one game's view current                                                                               |
| `src/components/duel/`                                 | Duell: host control, TV screen, question library                                                                                                   |
| `src/components/zeit/`, `src/lib/zeit/`                | Zeitauktion: Host control, TV screen, buzzer phone; rules in `game.ts`                                                                             |
| `src/components/leitung/`, `src/lib/leitung/`          | Heiße Leitung: Host control, TV show, call button, topics with CSV; rules in `game.ts`                                                             |
| `src/components/hammer/`, `src/lib/hammer/`            | Unter dem Hammer: Host control, TV auction, bidding phone, items with CSV and Amazon bookmarklet; rules in `game.ts`, drawings in `public/hammer/` |
| `src/components/rangelei/`, `src/lib/rangelei/`        | Rangelei: Host control, TV ranking, phone, lists with CSV; rules in `game.ts`, starter lists in `starters.ts`                                      |
| `src/components/wall/`, `src/lib/wall/`                | Wall Go: board, phone, TV, a small Host page; rules in `game.ts`                                                                                   |
| `src/components/blubb/`, `src/lib/blubb/`              | Tiefenblubb: solo, browser only (no server, no Lobby), record in `localStorage`; rules in `game.ts`                                                |
| `src/lib/duel/game.ts`                                 | All Duell rules as pure functions; the tests sit next to it                                                                                        |
| `src/lib/report/`, `api/client-errors`                 | Error log of phones and TV, table `client_errors`; read it when an evening went wrong                                                              |
| `src/lib/realtime/`                                    | How pages notice changes and refetch                                                                                                               |
| `src/app/styles/`                                      | CSS, imported in order by `globals.css`; later files win                                                                                           |
| `supabase/migrations/`                                 | Schema and the Quizmaster round logic (SQL functions)                                                                                              |
| `supabase/tests/`                                      | pgTAP tests for that logic                                                                                                                         |
| `e2e/`                                                 | Playwright, all seven games on real browsers ([docs/e2e.md](docs/e2e.md))                                                                          |

## How the games keep state

- **Quizmaster:** the database is the authority. Commands are SQL functions that take a `commandId`
  and the expected session revision. To change a function, add a migration with the whole new body;
  the latest migration that defines it is the current one.
- **Duell:** one JSON document per game (`duel_games.state`). The host's phone applies an action
  from `game.ts` at once, the server applies the same action and checks the revision.
- **Zeitauktion:** one JSON document per game (`time_games.state`). Only the server applies actions, and
  applies them again if another buzzer was faster. Phones measure their own holding time.

- **Heiße Leitung:** one JSON document per game (`call_games.state`), server only, retried like
  Zeitauktion. Who gets through is decided on read (`settle`), so pages refetch at `connectAt`; the API
  stores that decision at once (`getDecidedCallGame`), so a late-saved call cannot draw again.
- **Unter dem Hammer:** one JSON document per game (`hammer_games.state`), server only, retried the same
  way. The hammer falls on read (`settle`), so pages refetch at `endsAt`. The worth of an item reaches
  phones and TV only in the settlement. Items are rows in `hammer_items`; `picture_urls_in_use()` must
  keep naming their photos.
- **Rangelei:** one JSON document per game (`rank_games.state`), server only, retried the same way. The
  clock runs out on read (`settle`), so pages refetch at `endsAt`. Values reach phones and TV only while
  the Host uncovers them. A running round keeps its own copy of the list (`rank_lists`).
- **Wall Go:** one JSON document per game (`wall_games.state`), server only, retried the same way. It runs
  without the Host: a timeout plays for the Player, by chance, so the first read after it stores the result
  (`getSettledWallGame`). A round can also be opened from a phone (`/wall`): no Host, `host_id` null, found
  by its `code`; whoever opened it starts it. Solo (`/wall/solo`) runs only in
  the browser, no server: the computer player is `computer.ts`.

## Checking a change

Needs Docker and a local Supabase (`npx supabase start`, keys in `.env.local`, see README).

```bash
npx supabase db reset && npm run check
```

```bash
npx supabase db reset && npm run test:e2e
```

`npm run screenshots` photographs the Host, TV and phone view of every game into `screenshots/` (same
local Supabase; `-- -g rangelei` for one game).

`check` runs format, lint, types, unit tests, database tests and both builds. Database tests expect an
empty database, so reset after e2e. `npm run format` fixes formatting.

To try a game alone: `npm run dev`, open a new Lobby as Host, then `npm run mitspieler -- ABC123 8`
(the Lobby's code and up to 8 test players, `scripts/test-players.mjs`, local only).

## Working habits

- Answer in the language of the latest message (German or English). Give short updates during long work.
- Before asking to merge: run `check` and the e2e tests, try the change in a browser at phone size, and send
  screenshots of what looks different. Say what was not tried on a real phone.
- The question before a merge is about that change only; a yes does not carry over to the next one.
- After a release: check that the changed page answers and that Vercel shows no new runtime errors.
- A new look or a choice of colours or sounds: show drafts first and let me pick.

### Local checks in a cloud session

Start Docker if it is not running (`dockerd &`), then only what the app needs:

```bash
npx supabase start -x studio,imgproxy,vector,logflare,edge-runtime,mailpit,postgres-meta
```

Put the URL and the two keys it prints into `.env.local`, plus `APP_URL` and `CONTENT_ADMIN_SECRET`
(any local value). Scripts other than Next.js do not read that file, so export it first
(`set -a; . ./.env.local; set +a`). `next dev` writes `AGENTS.md` and may change `next-env.d.ts`; do not
commit either. Run `npx supabase stop` when done.

## Releasing

`.github/workflows/release.yml` applies migrations and deploys to Vercel; Git pushes alone deploy
nothing. Migrations go out before the new code, so they must work with the running version.
If it fails at the Vercel step, the `VERCEL_TOKEN` secret of the GitHub environment `production`
is no longer valid and has to be renewed by the owner.
`vercel.json` holds the region and the daily cron that keeps the free database awake.
