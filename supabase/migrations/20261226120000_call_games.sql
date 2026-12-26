-- "Heiße Leitung": topics with hidden words, and one row per game. Only the server (service role) reads or writes.
create table public.call_topics (
    id uuid primary key default gen_random_uuid(),
    host_id uuid not null references auth.users(id) on delete cascade,
    title text not null check (char_length(title) between 1 and 80),
    terms text[] not null check (cardinality(terms) between 1 and 8),
    source text not null default '' check (char_length(source) <= 500),
    played_at timestamptz,
    created_at timestamptz not null default now()
);
create index call_topics_host on public.call_topics (host_id, created_at);
create table public.call_games (
    id uuid primary key default gen_random_uuid(),
    host_id uuid not null references auth.users(id) on delete cascade,
    title text not null check (char_length(title) between 1 and 80),
    state jsonb not null,
    revision bigint not null default 0,
    created_at timestamptz not null default now()
);
create index call_games_host on public.call_games (host_id, created_at desc);
alter table public.call_topics enable row level security;
alter table public.call_games enable row level security;
revoke all on table public.call_topics, public.call_games from public, anon, authenticated;
grant select, insert, update, delete on table public.call_topics, public.call_games to service_role;

alter table public.party_games drop constraint party_games_kind_check;
alter table public.party_games add constraint party_games_kind_check
    check (kind in ('quizmaster', 'duell', 'zeit', 'leitung'));
alter table public.party_games add column call_game_id uuid references public.call_games(id) on delete set null;
