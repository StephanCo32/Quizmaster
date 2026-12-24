-- One database call per screen refresh, composed from the existing role-safe projections.

create function public.player_party_snapshot(p_player_id uuid, p_party_code text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare canonical_code text; round_record record; advanced jsonb; next_revision bigint;
begin
    canonical_code := public.player_party_canonical_code(p_player_id, p_party_code);
    if canonical_code is null then return null; end if;
    -- Only an expired deadline takes a lock; ordinary reads stay lock-free.
    select * into round_record from public.player_picture_caption_round_projection(p_player_id,canonical_code);
    if found and ((round_record.phase='captioning' and round_record.captioning_deadline<=now())
        or (round_record.phase='voting' and round_record.turn_deadline<=now())) then
        next_revision := public.resolve_picture_caption_deadline(round_record.game_session_id);
        if next_revision is not null then
            advanced := jsonb_build_object('gameSessionId',round_record.game_session_id,'revision',next_revision);
        end if;
    end if;
    return jsonb_build_object(
        'advanced', advanced,
        'canonicalCode', canonical_code,
        'roster', (select coalesce(jsonb_agg(to_jsonb(item) - 'ordinality' order by item.ordinality),'[]'::jsonb) from public.player_party_lobby_projection(p_player_id,canonical_code) with ordinality as item),
        'activeRound', (select to_jsonb(item) from public.player_picture_caption_round_projection(p_player_id,canonical_code) as item limit 1),
        'submission', (select to_jsonb(item) from public.player_picture_caption_submission_projection(p_player_id,canonical_code) as item limit 1),
        'candidates', (select coalesce(jsonb_agg(to_jsonb(item) - 'ordinality' order by item.ordinality),'[]'::jsonb) from public.player_picture_caption_candidates_projection(p_player_id,canonical_code) with ordinality as item)
    );
end; $$;

create function public.display_party_snapshot(p_display_session_id uuid, p_party_code text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare canonical_code text; round_record record; advanced jsonb; next_revision bigint;
begin
    canonical_code := public.display_party_canonical_code(p_display_session_id, p_party_code);
    if canonical_code is null then return null; end if;
    if not exists(select 1 from public.display_party_projection(p_display_session_id,canonical_code)) then return null; end if;
    -- Only an expired deadline takes a lock; ordinary reads stay lock-free.
    select * into round_record from public.display_picture_caption_round_projection(p_display_session_id,canonical_code);
    if found and ((round_record.phase='captioning' and round_record.captioning_deadline<=now())
        or (round_record.phase='voting' and round_record.turn_deadline<=now())) then
        next_revision := public.resolve_picture_caption_deadline(round_record.game_session_id);
        if next_revision is not null then
            advanced := jsonb_build_object('gameSessionId',round_record.game_session_id,'revision',next_revision);
        end if;
    end if;
    return jsonb_build_object(
        'advanced', advanced,
        'canonicalCode', canonical_code,
        'party', (select to_jsonb(item) from public.display_party_projection(p_display_session_id,canonical_code) as item limit 1),
        'roster', (select coalesce(jsonb_agg(to_jsonb(item) - 'ordinality' order by item.ordinality),'[]'::jsonb) from public.display_party_lobby_projection(p_display_session_id,canonical_code) with ordinality as item),
        'activeRound', (select to_jsonb(item) from public.display_picture_caption_round_projection(p_display_session_id,canonical_code) as item limit 1),
        'completion', (select to_jsonb(item) from public.display_picture_caption_completion_projection(p_display_session_id,canonical_code) as item limit 1),
        'candidates', (select coalesce(jsonb_agg(to_jsonb(item) - 'ordinality' order by item.ordinality),'[]'::jsonb) from public.display_picture_caption_candidates_projection(p_display_session_id,canonical_code) with ordinality as item),
        'revealCandidates', (select coalesce(jsonb_agg(to_jsonb(item) - 'ordinality' order by item.ordinality),'[]'::jsonb) from public.display_picture_caption_reveal_projection(p_display_session_id,canonical_code) with ordinality as item),
        'results', (select coalesce(jsonb_agg(to_jsonb(item) - 'ordinality' order by item.ordinality),'[]'::jsonb) from public.display_picture_caption_results_projection(p_display_session_id,canonical_code) with ordinality as item)
    );
end; $$;

create function public.host_party_snapshot(p_host_id uuid, p_party_id uuid)
returns jsonb language sql stable security definer set search_path='' as $$
    select jsonb_build_object(
        'party', (select to_jsonb(item) from public.host_party_projection(p_host_id,p_party_id) as item limit 1),
        'roster', (select coalesce(jsonb_agg(to_jsonb(item) - 'ordinality' order by item.ordinality),'[]'::jsonb) from public.host_party_lobby_projection(p_host_id,p_party_id) with ordinality as item),
        'rounds', (select coalesce(jsonb_agg(to_jsonb(item) - 'ordinality' order by item.ordinality),'[]'::jsonb) from public.host_picture_caption_rounds_projection(p_host_id,p_party_id) with ordinality as item),
        'templates', (select coalesce(jsonb_agg(to_jsonb(item) - 'ordinality' order by item.ordinality),'[]'::jsonb) from public.host_picture_caption_template_catalog(p_host_id,p_party_id) with ordinality as item),
        'submissions', (select coalesce(jsonb_agg(to_jsonb(item) - 'ordinality' order by item.ordinality),'[]'::jsonb) from public.host_picture_caption_submissions_projection(p_host_id,p_party_id) with ordinality as item),
        'completion', (select to_jsonb(item) from public.host_picture_caption_completion_projection(p_host_id,p_party_id) as item limit 1),
        'ballots', (select coalesce(jsonb_agg(to_jsonb(item) - 'ordinality' order by item.ordinality),'[]'::jsonb) from public.host_picture_caption_ballots_projection(p_host_id,p_party_id) with ordinality as item),
        'revealCandidates', (select coalesce(jsonb_agg(to_jsonb(item) - 'ordinality' order by item.ordinality),'[]'::jsonb) from public.host_picture_caption_reveal_projection(p_host_id,p_party_id) with ordinality as item)
    )
    where exists(select 1 from public.parties where id=p_party_id and host_id=p_host_id);
$$;

-- Phones show nothing about other Players' captions until the last one arrives and shortens the countdown.
drop function public.submit_picture_caption(uuid,text,uuid,uuid,text);
create function public.submit_picture_caption(p_player_id uuid,p_party_code text,p_command_id uuid,p_round_id uuid,p_caption text)
returns table (game_session_id uuid, session_revision bigint, affects_players boolean)
language plpgsql security definer set search_path='' as $$
declare existing jsonb; session_record public.game_sessions; active_round public.picture_caption_rounds; member_id uuid; normalized text; next_revision bigint; eligible_count integer; submission_count integer;
begin
 select response into existing from public.command_receipts where actor_id=p_player_id and command_id=p_command_id;
 if found then return query select (existing->>'gameSessionId')::uuid,(existing->>'sessionRevision')::bigint,true; return; end if;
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
 return query select session_record.id,next_revision,eligible_count=submission_count;
end; $$;

revoke all on function public.player_party_snapshot(uuid,text), public.display_party_snapshot(uuid,text), public.host_party_snapshot(uuid,uuid), public.submit_picture_caption(uuid,text,uuid,uuid,text) from public, anon, authenticated;
grant execute on function public.player_party_snapshot(uuid,text), public.display_party_snapshot(uuid,text), public.host_party_snapshot(uuid,uuid), public.submit_picture_caption(uuid,text,uuid,uuid,text) to service_role;
