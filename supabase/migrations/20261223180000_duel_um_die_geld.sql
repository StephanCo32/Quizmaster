-- "Duell um die Geld": the question library and one row per game. Only the server (service role) reads or writes.
create table public.duel_questions (
    id uuid primary key default gen_random_uuid(),
    host_id uuid not null references auth.users(id) on delete cascade,
    prompt text not null check (char_length(prompt) between 1 and 500),
    answer text not null check (char_length(answer) between 1 and 100),
    unit text not null default '' check (char_length(unit) <= 40),
    hints text[] not null default '{}' check (cardinality(hints) <= 6),
    category text not null default '' check (char_length(category) <= 60),
    created_at timestamptz not null default now()
);
create index duel_questions_host on public.duel_questions (host_id, created_at);

create table public.duel_games (
    id uuid primary key default gen_random_uuid(),
    host_id uuid not null references auth.users(id) on delete cascade,
    title text not null check (char_length(title) between 1 and 80),
    state jsonb not null,
    revision bigint not null default 0,
    created_at timestamptz not null default now()
);
create index duel_games_host on public.duel_games (host_id, created_at desc);

alter table public.duel_questions enable row level security;
alter table public.duel_games enable row level security;
revoke all on table public.duel_questions, public.duel_games from public, anon, authenticated;
grant select, insert, update, delete on table public.duel_questions, public.duel_games to service_role;
