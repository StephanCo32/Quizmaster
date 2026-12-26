-- "Unter dem Hammer": the Host's items, and one row per game. Only the server (service role) reads or writes.
create table public.hammer_items (
    id uuid primary key default gen_random_uuid(),
    host_id uuid not null references auth.users(id) on delete cascade,
    title text not null check (char_length(title) between 1 and 120),
    description text not null default '' check (char_length(description) <= 500),
    picture text not null default '' check (char_length(picture) <= 1000),
    stars numeric(2, 1) not null default 0 check (stars between 0 and 5 and stars * 2 = trunc(stars * 2)),
    ratings integer not null default 0 check (ratings between 0 and 100000000),
    value integer not null check (value between 0 and 10000000),
    source text not null default '' check (char_length(source) <= 500),
    played_at timestamptz,
    created_at timestamptz not null default now()
);
create index hammer_items_host on public.hammer_items (host_id, created_at);
create table public.hammer_games (
    id uuid primary key default gen_random_uuid(),
    host_id uuid not null references auth.users(id) on delete cascade,
    title text not null check (char_length(title) between 1 and 80),
    state jsonb not null,
    revision bigint not null default 0,
    created_at timestamptz not null default now()
);
create index hammer_games_host on public.hammer_games (host_id, created_at desc);
alter table public.hammer_items enable row level security;
alter table public.hammer_games enable row level security;
revoke all on table public.hammer_items, public.hammer_games from public, anon, authenticated;
grant select, insert, update, delete on table public.hammer_items, public.hammer_games to service_role;

alter table public.party_games drop constraint party_games_kind_check;
alter table public.party_games add constraint party_games_kind_check
    check (kind in ('quizmaster', 'duell', 'zeit', 'leitung', 'hammer'));
alter table public.party_games add column hammer_game_id uuid references public.hammer_games(id) on delete set null;

-- Photos of items live in the same bucket as caption pictures, so the clean-up has to see them.
-- A game keeps its own copy of an item: uncovered goods must keep their picture.
create or replace function public.picture_urls_in_use()
returns setof text language sql stable security definer set search_path = ''
as $$
    select template.picture_url from public.picture_caption_templates as template
    union
    -- A running round keeps showing its picture even after the template changed or went away.
    select round.snapshot_picture_url
    from public.picture_caption_rounds as round
    join public.game_sessions as session on session.id = round.game_session_id
    where round.state = 'active' and session.state <> 'finished' and round.snapshot_picture_url is not null
    union
    select item.picture from public.hammer_items as item where item.picture <> ''
    union
    select sale.value ->> 'picture'
    from public.hammer_games as game, jsonb_array_elements(game.state -> 'sold') as sale
    where game.created_at > now() - interval '2 days'
    union
    select game.state -> 'lot' ->> 'picture' from public.hammer_games as game
    where game.created_at > now() - interval '2 days' and game.state -> 'lot' ->> 'picture' is not null;
$$;
