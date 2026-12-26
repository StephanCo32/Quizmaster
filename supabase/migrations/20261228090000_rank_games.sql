-- "Rangelei": the Host's ranking lists, and one row per game. Only the server (service role) reads or writes.
create table public.rank_lists (
    id uuid primary key default gen_random_uuid(),
    host_id uuid not null references auth.users(id) on delete cascade,
    title text not null check (char_length(title) between 1 and 120),
    top text not null default 'mehr' check (char_length(top) <= 30),
    bottom text not null default 'weniger' check (char_length(bottom) <= 30),
    unit text not null default '' check (char_length(unit) <= 20),
    source text not null default '' check (char_length(source) <= 500),
    entries jsonb not null check (jsonb_array_length(entries) between 3 and 200),
    played_at timestamptz,
    created_at timestamptz not null default now()
);
create index rank_lists_host on public.rank_lists (host_id, created_at);
create table public.rank_games (
    id uuid primary key default gen_random_uuid(),
    host_id uuid not null references auth.users(id) on delete cascade,
    title text not null check (char_length(title) between 1 and 80),
    state jsonb not null,
    revision bigint not null default 0,
    created_at timestamptz not null default now()
);
create index rank_games_host on public.rank_games (host_id, created_at desc);
alter table public.rank_lists enable row level security;
alter table public.rank_games enable row level security;
revoke all on table public.rank_lists, public.rank_games from public, anon, authenticated;
grant select, insert, update, delete on table public.rank_lists, public.rank_games to service_role;

alter table public.party_games drop constraint party_games_kind_check;
alter table public.party_games add constraint party_games_kind_check
    check (kind in ('quizmaster', 'duell', 'zeit', 'leitung', 'hammer', 'rangelei'));
alter table public.party_games add column rank_game_id uuid references public.rank_games(id) on delete set null;
