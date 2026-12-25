-- Which game a Party's Lobby is playing right now. Only the server (service role) reads or writes.
create table public.party_games (
    party_id uuid primary key references public.parties(id) on delete cascade,
    -- null: the Host is choosing.
    kind text check (kind in ('quizmaster', 'duell', 'zeit')),
    duel_game_id uuid references public.duel_games(id) on delete set null,
    time_game_id uuid references public.time_games(id) on delete set null,
    revision bigint not null default 1
);
alter table public.party_games enable row level security;
revoke all on table public.party_games from public, anon, authenticated;
grant select, insert, update, delete on table public.party_games to service_role;
grant select on table public.parties, public.game_sessions, public.party_members to service_role;
