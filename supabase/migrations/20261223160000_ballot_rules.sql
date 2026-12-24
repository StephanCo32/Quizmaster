-- A paused Voting turn takes no ballots, and authors earn one point for every ballot.

create or replace function public.cast_picture_caption_ballot(p_player_id uuid,p_party_code text,p_command_id uuid,p_expected_revision bigint,p_candidate_id uuid) returns table(game_session_id uuid,session_revision bigint) language plpgsql security definer set search_path='' as $$
declare existing jsonb; session_record public.game_sessions; active_round public.picture_caption_rounds; member_id uuid; next_revision bigint; current_turn_member_id uuid;
begin
 select response into existing from public.command_receipts where actor_id=p_player_id and command_id=p_command_id; if found then return query select(existing->>'gameSessionId')::uuid,(existing->>'sessionRevision')::bigint; return; end if;
 select session.* into session_record from public.parties party join public.game_sessions session on session.id=party.current_game_session_id where party.code=upper(trim(p_party_code)) for update of session; if not found then raise exception using errcode='P0002',message='party_not_found'; end if;
 select round.* into active_round from public.picture_caption_rounds round where round.game_session_id=session_record.id and round.state='active' and round.phase='voting' for update; if not found then raise exception using errcode='40001',message='voting_closed'; end if;
 if active_round.turn_deadline is null then raise exception using errcode='40001',message='voting_paused'; end if;
 if active_round.turn_deadline<=now() then perform public.advance_picture_caption_turn(active_round.id); update public.game_sessions set revision=revision+1 where id=session_record.id; raise exception using errcode='40001',message='turn_expired'; end if;
 select member.id into member_id from public.party_members member join public.picture_caption_round_members eligible on eligible.party_member_id=member.id and eligible.round_id=active_round.id where member.player_id=p_player_id and member.party_id=(select id from public.parties where code=upper(trim(p_party_code))); if not found then raise exception using errcode='P0002',message='eligible_member_not_found'; end if;
 select party_member_id into current_turn_member_id from public.picture_caption_turn_order where round_id=active_round.id and position=active_round.turn_index;
 if member_id is distinct from current_turn_member_id then raise exception using errcode='40001',message='not_your_turn'; end if;
 if not exists(select 1 from public.picture_caption_candidates candidate where candidate.id=p_candidate_id and candidate.round_id=active_round.id) then raise exception using errcode='P0002',message='candidate_not_found'; end if;
 insert into public.picture_caption_ballots(round_id,party_member_id,candidate_id) values(active_round.id,member_id,p_candidate_id);
 perform public.advance_picture_caption_turn(active_round.id);
 update public.game_sessions set revision=revision+1 where id=session_record.id returning revision into next_revision; insert into public.command_receipts values(p_player_id,p_command_id,'cast_picture_caption_ballot',jsonb_build_object('gameSessionId',session_record.id,'sessionRevision',next_revision)); return query select session_record.id,next_revision;
exception when unique_violation then raise exception using errcode='40001',message='ballot_already_cast'; end; $$;

create or replace function public.commit_picture_caption_voting_result(p_round_id uuid) returns boolean language plpgsql security definer set search_path='' as $$
declare ballot_count integer;
begin
 if exists(select 1 from public.picture_caption_round_results where round_id=p_round_id) then return false; end if;
 select count(*) into ballot_count from public.picture_caption_ballots where round_id=p_round_id;
 update public.picture_caption_candidates candidate set points=(select count(*) from public.picture_caption_ballots ballot where ballot.candidate_id=candidate.id) where candidate.round_id=p_round_id;
 -- Count first: UPDATE ... FROM touches each member only once, however many ballots join to it.
 update public.party_members member set score=member.score+earned.points from (select author.party_member_id, count(*)::integer as points from public.picture_caption_candidate_authors author join public.picture_caption_ballots ballot on ballot.candidate_id=author.candidate_id where ballot.round_id=p_round_id group by author.party_member_id) earned where earned.party_member_id=member.id;
 update public.party_members member set score=score+1 from public.picture_caption_ballots ballot join public.picture_caption_candidates candidate on candidate.id=ballot.candidate_id where candidate.round_id=p_round_id and candidate.is_official and ballot.party_member_id=member.id;
 insert into public.picture_caption_round_results(round_id,ballot_count) values(p_round_id,ballot_count);
 update public.picture_caption_rounds set state='completed',phase=null,turn_deadline=null,turn_paused_remaining_seconds=null where id=p_round_id;
 return true;
end; $$;
