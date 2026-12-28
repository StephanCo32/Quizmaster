-- "Revier" (the rules of Wall Go): one row per game. Only the server (service role) reads or writes.
create table public.wall_games (
    id uuid primary key default gen_random_uuid(),
    host_id uuid not null references auth.users(id) on delete cascade,
    title text not null check (char_length(title) between 1 and 80),
    state jsonb not null,
    revision bigint not null default 0,
    created_at timestamptz not null default now()
);
create index wall_games_host on public.wall_games (host_id, created_at desc);
alter table public.wall_games enable row level security;
revoke all on table public.wall_games from public, anon, authenticated;
grant select, insert, update, delete on table public.wall_games to service_role;

alter table public.party_games drop constraint party_games_kind_check;
alter table public.party_games add constraint party_games_kind_check
    check (kind in ('quizmaster', 'duell', 'zeit', 'leitung', 'hammer', 'rangelei', 'revier'));
alter table public.party_games add column wall_game_id uuid references public.wall_games(id) on delete set null;
