## Agent skills

### Issue tracker

Issues are tracked in this repository's GitHub Issues via `gh`. See `docs/agents/issue-tracker.md`.

### Triage labels

The canonical triage roles use their default GitHub label names. See `docs/agents/triage-labels.md`.

### Domain docs

Domain documentation follows the single-context layout. See `docs/agents/domain.md`.

### Next.js

This repository uses Next.js 16. Read the relevant local guide under `node_modules/next/dist/docs/` before changing framework APIs or conventions, and heed deprecation notices.

### Environment parity

Local (`supabase/config.toml`) and Production (`supabase/config.production.toml`, Vercel/GitHub Environments) are configured separately; see [0002](../docs/adr/0002-tagged-vercel-production-releases.md). When a change touches config, environment variables, or a Supabase migration, check whether it needs to apply to both environments before considering it complete.

### Supabase CLI

Read `CLAUDE.md` first; it says where things are and how to check a change. There are two ways to
develop (see `README.md`): with Docker, a local Supabase (`npx supabase start`, as CI does), and
without Docker, a hosted Development project (`scripts/setup-development.sh`). Without Docker, do not
run commands that assume a local instance (`start`, `stop`, `status`, `test db --local`, `db reset`);
leave the database checks to CI. Never link or change the Production project from a checkout.

### Git workflow

Implement each issue on its own branch, named after the issue. Once the change is complete and verified, open the pull request yourself.