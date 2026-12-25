-- "Zeitauktion": one row per game, the whole state as one document. Only the server (service role) reads or writes.
create table public.time_games (
    id uuid primary key default gen_random_uuid(),
    host_id uuid not null references auth.users(id) on delete cascade,
    title text not null check (char_length(title) between 1 and 80),
    state jsonb not null,
    revision bigint not null default 0,
    created_at timestamptz not null default now()
);
create index time_games_host on public.time_games (host_id, created_at desc);
alter table public.time_games enable row level security;
revoke all on table public.time_games from public, anon, authenticated;
grant select, insert, update, delete on table public.time_games to service_role;
