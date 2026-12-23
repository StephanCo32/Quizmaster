-- The Reveal starts with the last ballot, so no step between Voting and Reveal shows booked points.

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
 insert into public.picture_caption_reveals(round_id) values(p_round_id);
 update public.picture_caption_rounds set phase='revealing',turn_deadline=null,turn_paused_remaining_seconds=null where id=p_round_id;
 return true;
end; $$;
