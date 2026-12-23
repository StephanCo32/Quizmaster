-- Player commands no longer require the caller to hold the latest session revision.
-- Every Player shares that counter, so simultaneous actions rejected all but one.
-- Row locks, state/phase checks and unique constraints already protect these writes.
-- join_party, change_party_member_nickname, set_party_member_ready and
-- cast_picture_caption_ballot keep p_expected_revision for API compatibility and ignore it.

create or replace function public.join_party(p_player_id uuid, p_party_code text, p_nickname text, p_command_id uuid, p_expected_revision bigint)
returns table (member_id uuid, party_id uuid, nickname text, color text, score integer, ready boolean, access_status text, party_code text, session_state text, joining_open boolean, game_session_id uuid, session_revision bigint)
language plpgsql security definer set search_path = ''
as $$
declare existing_response jsonb; member public.party_members; party_record public.parties; session_record public.game_sessions; command_response jsonb; is_new boolean := false;
begin
    select receipt.response into existing_response from public.command_receipts as receipt where receipt.actor_id = p_player_id and receipt.command_id = p_command_id;
    if found then return query select (existing_response->>'memberId')::uuid, (existing_response->>'partyId')::uuid, existing_response->>'nickname', existing_response->>'color', (existing_response->>'score')::integer, (existing_response->>'ready')::boolean, existing_response->>'accessStatus', existing_response->>'partyCode', existing_response->>'sessionState', (existing_response->>'joiningOpen')::boolean, (existing_response->>'gameSessionId')::uuid, (existing_response->>'sessionRevision')::bigint; return; end if;
    select party.* into party_record from public.parties as party where party.code = upper(trim(p_party_code));
    if not found then raise exception using errcode = 'P0002', message = 'party_not_found'; end if;
    select session.* into session_record from public.game_sessions as session where session.id = party_record.current_game_session_id for update;
    select party_member.* into member from public.party_members as party_member where party_member.party_id = party_record.id and party_member.player_id = p_player_id;
    if found then
        if member.access_status = 'removed' then raise exception using errcode = '42501', message = 'player_removed'; end if;
    elsif session_record.state <> 'lobby' or not session_record.joining_open then
        raise exception using errcode = '42501', message = 'joining_closed';
    else
        if exists (select 1 from public.party_members as other_member where other_member.party_id = party_record.id and lower(other_member.nickname) = lower(trim(p_nickname)) and other_member.access_status = 'joined') then raise exception using errcode = '23505', message = 'nickname_taken'; end if;
        insert into public.party_members (party_id, player_id, nickname, color) values (party_record.id, p_player_id, trim(p_nickname), '#' || substr(md5(p_player_id::text), 1, 6)) returning * into member;
        update public.game_sessions set revision = revision + 1 where id = session_record.id returning revision into session_record.revision;
        is_new := true;
    end if;
    command_response := jsonb_build_object('memberId', member.id, 'partyId', member.party_id, 'nickname', member.nickname, 'color', member.color, 'score', member.score, 'ready', member.ready, 'accessStatus', member.access_status, 'partyCode', party_record.code, 'sessionState', session_record.state, 'joiningOpen', session_record.joining_open, 'gameSessionId', session_record.id, 'sessionRevision', session_record.revision, 'changed', is_new);
    insert into public.command_receipts (actor_id, command_id, command_name, response) values (p_player_id, p_command_id, 'join_party', command_response);
    return query select member.id, member.party_id, member.nickname, member.color, member.score, member.ready, member.access_status, party_record.code, session_record.state, session_record.joining_open, session_record.id, session_record.revision;
end;
$$;

create or replace function public.change_party_member_nickname(p_player_id uuid, p_member_id uuid, p_command_id uuid, p_nickname text, p_expected_revision bigint)
returns table (member_id uuid, party_id uuid, nickname text, color text, score integer, ready boolean, access_status text, game_session_id uuid, session_revision bigint)
language plpgsql security definer set search_path = ''
as $$
declare existing_response jsonb; member public.party_members; session_record public.game_sessions; command_response jsonb;
begin
    select receipt.response into existing_response from public.command_receipts as receipt where receipt.actor_id = p_player_id and receipt.command_id = p_command_id;
    if found then return query select (existing_response->>'memberId')::uuid, (existing_response->>'partyId')::uuid, existing_response->>'nickname', existing_response->>'color', (existing_response->>'score')::integer, (existing_response->>'ready')::boolean, existing_response->>'accessStatus', (existing_response->>'gameSessionId')::uuid, (existing_response->>'sessionRevision')::bigint; return; end if;
    select party_member.* into member from public.party_members as party_member where party_member.id = p_member_id and party_member.player_id = p_player_id and party_member.access_status = 'joined';
    if not found then raise exception using errcode = 'P0002', message = 'member_not_found'; end if;
    select session.* into session_record from public.game_sessions as session join public.parties as party on party.current_game_session_id = session.id where party.id = member.party_id for update of session;
    if session_record.state <> 'lobby' then raise exception using errcode = '40001', message = 'stale_revision'; end if;
    if exists (select 1 from public.party_members as other_member where other_member.party_id = member.party_id and other_member.id <> member.id and lower(other_member.nickname) = lower(trim(p_nickname)) and other_member.access_status = 'joined') then raise exception using errcode = '23505', message = 'nickname_taken'; end if;
    update public.party_members set nickname = trim(p_nickname) where id = member.id returning * into member;
    update public.game_sessions set revision = revision + 1 where id = session_record.id returning revision into session_record.revision;
    command_response := jsonb_build_object('memberId', member.id, 'partyId', member.party_id, 'nickname', member.nickname, 'color', member.color, 'score', member.score, 'ready', member.ready, 'accessStatus', member.access_status, 'gameSessionId', session_record.id, 'sessionRevision', session_record.revision);
    insert into public.command_receipts (actor_id, command_id, command_name, response) values (p_player_id, p_command_id, 'change_party_member_nickname', command_response);
    return query select member.id, member.party_id, member.nickname, member.color, member.score, member.ready, member.access_status, session_record.id, session_record.revision;
end;
$$;

create or replace function public.set_party_member_ready(p_player_id uuid, p_member_id uuid, p_command_id uuid, p_ready boolean, p_expected_revision bigint)
returns table (member_id uuid, party_id uuid, nickname text, color text, score integer, ready boolean, access_status text, game_session_id uuid, session_revision bigint)
language plpgsql security definer set search_path = ''
as $$
declare existing_response jsonb; member public.party_members; session_record public.game_sessions; command_response jsonb;
begin
    select receipt.response into existing_response from public.command_receipts as receipt where receipt.actor_id = p_player_id and receipt.command_id = p_command_id;
    if found then return query select (existing_response->>'memberId')::uuid, (existing_response->>'partyId')::uuid, existing_response->>'nickname', existing_response->>'color', (existing_response->>'score')::integer, (existing_response->>'ready')::boolean, existing_response->>'accessStatus', (existing_response->>'gameSessionId')::uuid, (existing_response->>'sessionRevision')::bigint; return; end if;
    select party_member.* into member from public.party_members as party_member where party_member.id = p_member_id and party_member.player_id = p_player_id and party_member.access_status = 'joined';
    if not found then raise exception using errcode = 'P0002', message = 'member_not_found'; end if;
    select session.* into session_record from public.game_sessions as session join public.parties as party on party.current_game_session_id = session.id where party.id = member.party_id for update of session;
    if session_record.state <> 'lobby' then raise exception using errcode = '40001', message = 'stale_revision'; end if;
    update public.party_members set ready = p_ready where id = member.id returning * into member;
    update public.game_sessions set revision = revision + 1 where id = session_record.id returning revision into session_record.revision;
    command_response := jsonb_build_object('memberId', member.id, 'partyId', member.party_id, 'nickname', member.nickname, 'color', member.color, 'score', member.score, 'ready', member.ready, 'accessStatus', member.access_status, 'gameSessionId', session_record.id, 'sessionRevision', session_record.revision);
    insert into public.command_receipts (actor_id, command_id, command_name, response) values (p_player_id, p_command_id, 'set_party_member_ready', command_response);
    return query select member.id, member.party_id, member.nickname, member.color, member.score, member.ready, member.access_status, session_record.id, session_record.revision;
end;
$$;

-- A caption names its round instead, so a stale screen cannot write into the next round.
drop function public.submit_picture_caption(uuid,text,uuid,bigint,text);
create function public.submit_picture_caption(p_player_id uuid,p_party_code text,p_command_id uuid,p_round_id uuid,p_caption text)
returns table (game_session_id uuid, session_revision bigint)
language plpgsql security definer set search_path='' as $$
declare existing jsonb; session_record public.game_sessions; active_round public.picture_caption_rounds; member_id uuid; normalized text; next_revision bigint; eligible_count integer; submission_count integer;
begin
 select response into existing from public.command_receipts where actor_id=p_player_id and command_id=p_command_id;
 if found then return query select (existing->>'gameSessionId')::uuid,(existing->>'sessionRevision')::bigint; return; end if;
 select session.* into session_record from public.parties party join public.game_sessions session on session.id=party.current_game_session_id where party.code=upper(trim(p_party_code)) for update of session;
 if not found then raise exception using errcode='P0002',message='party_not_found'; end if;
 perform public.resolve_picture_caption_deadline(session_record.id);
 select round.* into active_round from public.picture_caption_rounds round where round.id=p_round_id and round.game_session_id=session_record.id and round.state='active' and round.phase='captioning' and round.captioning_deadline is not null and round.captioning_deadline>now() for update;
 if not found then raise exception using errcode='40001',message='captioning_closed'; end if;
 select member.id into member_id from public.party_members member join public.picture_caption_round_members eligible on eligible.party_member_id=member.id and eligible.round_id=active_round.id where member.player_id=p_player_id and member.party_id=(select party.id from public.parties party where party.code=upper(trim(p_party_code))) and member.access_status='joined';
 if not found then raise exception using errcode='P0002',message='eligible_member_not_found'; end if;
 normalized := public.normalize_picture_caption(p_caption, active_round.caption_grapheme_limit);
 insert into public.picture_caption_submissions(round_id,party_member_id,caption) values(active_round.id,member_id,normalized) on conflict(round_id,party_member_id) do update set caption=excluded.caption,updated_at=now();
 select count(*) into eligible_count from public.picture_caption_round_members where round_id=active_round.id;
 select count(*) into submission_count from public.picture_caption_submissions where round_id=active_round.id;
 if eligible_count>0 and eligible_count=submission_count then update public.picture_caption_rounds set captioning_deadline=least(captioning_deadline,now()+interval '5 seconds') where id=active_round.id; end if;
 update public.game_sessions set revision=revision+1 where id=session_record.id returning revision into next_revision;
 insert into public.command_receipts values(p_player_id,p_command_id,'submit_picture_caption',jsonb_build_object('gameSessionId',session_record.id,'sessionRevision',next_revision));
 return query select session_record.id,next_revision;
end; $$;

create or replace function public.cast_picture_caption_ballot(p_player_id uuid,p_party_code text,p_command_id uuid,p_expected_revision bigint,p_candidate_id uuid) returns table(game_session_id uuid,session_revision bigint) language plpgsql security definer set search_path='' as $$
declare existing jsonb; session_record public.game_sessions; active_round public.picture_caption_rounds; member_id uuid; next_revision bigint; current_turn_member_id uuid;
begin
 select response into existing from public.command_receipts where actor_id=p_player_id and command_id=p_command_id; if found then return query select(existing->>'gameSessionId')::uuid,(existing->>'sessionRevision')::bigint; return; end if;
 select session.* into session_record from public.parties party join public.game_sessions session on session.id=party.current_game_session_id where party.code=upper(trim(p_party_code)) for update of session; if not found then raise exception using errcode='P0002',message='party_not_found'; end if;
 select round.* into active_round from public.picture_caption_rounds round where round.game_session_id=session_record.id and round.state='active' and round.phase='voting' for update; if not found then raise exception using errcode='40001',message='voting_closed'; end if;
 if active_round.turn_deadline<=now() then perform public.advance_picture_caption_turn(active_round.id); update public.game_sessions set revision=revision+1 where id=session_record.id; raise exception using errcode='40001',message='turn_expired'; end if;
 select member.id into member_id from public.party_members member join public.picture_caption_round_members eligible on eligible.party_member_id=member.id and eligible.round_id=active_round.id where member.player_id=p_player_id and member.party_id=(select id from public.parties where code=upper(trim(p_party_code))); if not found then raise exception using errcode='P0002',message='eligible_member_not_found'; end if;
 select party_member_id into current_turn_member_id from public.picture_caption_turn_order where round_id=active_round.id and position=active_round.turn_index;
 if member_id is distinct from current_turn_member_id then raise exception using errcode='40001',message='not_your_turn'; end if;
 if not exists(select 1 from public.picture_caption_candidates candidate where candidate.id=p_candidate_id and candidate.round_id=active_round.id) then raise exception using errcode='P0002',message='candidate_not_found'; end if;
 insert into public.picture_caption_ballots(round_id,party_member_id,candidate_id) values(active_round.id,member_id,p_candidate_id);
 perform public.advance_picture_caption_turn(active_round.id);
 update public.game_sessions set revision=revision+1 where id=session_record.id returning revision into next_revision; insert into public.command_receipts values(p_player_id,p_command_id,'cast_picture_caption_ballot',jsonb_build_object('gameSessionId',session_record.id,'sessionRevision',next_revision)); return query select session_record.id,next_revision;
exception when unique_violation then raise exception using errcode='40001',message='ballot_already_cast'; end; $$;

-- Returns the new session revision when it advanced the round, so the caller can notify other screens.
drop function public.resolve_picture_caption_deadline(uuid);
create function public.resolve_picture_caption_deadline(p_game_session_id uuid)
returns bigint language plpgsql security definer set search_path='' as $$
declare round_record public.picture_caption_rounds; next_revision bigint;
begin
    -- Same lock order as the Player commands (session, then round) so they cannot deadlock.
    perform 1 from public.game_sessions where id=p_game_session_id for update;
    select round.* into round_record
    from public.picture_caption_rounds round
    where round.game_session_id=p_game_session_id and round.state='active'
      and ((round.phase='captioning' and round.captioning_deadline is not null and round.captioning_deadline<=now())
        or (round.phase='voting' and round.turn_deadline is not null and round.turn_deadline<=now()))
    for update;
    if not found then return null; end if;

    if round_record.phase='captioning' then
        perform public.materialize_picture_caption_candidates(round_record.id);
        perform public.start_picture_caption_turn_order(round_record.id);
        update public.picture_caption_rounds set phase='voting',captioning_deadline=null,captioning_hard_deadline=null,paused_remaining_seconds=null,turn_index=0,turn_deadline=now()+make_interval(secs=>voting_seconds) where id=round_record.id;
    else
        perform public.advance_picture_caption_turn(round_record.id);
    end if;
    update public.game_sessions set revision=revision+1 where id=p_game_session_id returning revision into next_revision;
    return next_revision;
end;
$$;

revoke all on function public.submit_picture_caption(uuid,text,uuid,uuid,text), public.resolve_picture_caption_deadline(uuid) from public, anon, authenticated;
grant execute on function public.submit_picture_caption(uuid,text,uuid,uuid,text), public.resolve_picture_caption_deadline(uuid) to service_role;
