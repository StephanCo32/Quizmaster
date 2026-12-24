-- The Host can let a removed Player back in, which needs to see who was removed. The order
-- puts them last; Players and the shared screen still never get them.
create or replace function public.host_party_lobby_projection(p_host_id uuid, p_party_id uuid)
returns table (member_id uuid, party_id uuid, nickname text, color text, score integer, ready boolean, access_status text, party_code text, session_state text, joining_open boolean, game_session_id uuid, session_revision bigint)
language sql stable security definer set search_path = ''
as $$
    select member.id, member.party_id, member.nickname, member.color, member.score, member.ready, member.access_status, party.code, session.state, session.joining_open, session.id, session.revision
    from public.parties as party join public.game_sessions as session on session.id = party.current_game_session_id left join public.party_members as member on member.party_id = party.id
    where party.host_id = p_host_id and party.id = p_party_id
    order by member.access_status = 'removed', member.created_at, member.id;
$$;
