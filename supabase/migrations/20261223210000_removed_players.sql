-- A removed Player must not hold up the round the others are playing.

-- Turns of removed Players are passed over.
create or replace function public.advance_picture_caption_turn(p_round_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare current_index integer; turn_seconds integer; next_index integer;
begin
 select turn_index,voting_seconds into current_index,turn_seconds from public.picture_caption_rounds where id=p_round_id;
 select min(turn.position) into next_index
 from public.picture_caption_turn_order turn
 join public.party_members member on member.id=turn.party_member_id
 where turn.round_id=p_round_id and turn.position>current_index and member.access_status='joined';
 if next_index is null then
  perform public.commit_picture_caption_voting_result(p_round_id);
 else
  update public.picture_caption_rounds set turn_index=next_index,turn_deadline=now()+make_interval(secs=>turn_seconds),turn_paused_remaining_seconds=null where id=p_round_id;
 end if;
end; $$;

create function public.release_removed_member() returns trigger language plpgsql security definer set search_path='' as $$
declare round_record public.picture_caption_rounds;
begin
 -- Same lock order as the Player commands: session, then round.
 perform 1 from public.game_sessions session join public.parties party on party.current_game_session_id=session.id where party.id=new.party_id for update of session;
 select round.* into round_record from public.picture_caption_rounds round join public.parties party on party.current_game_session_id=round.game_session_id
 where party.id=new.party_id and round.state='active' for update of round;
 if not found then return null; end if;

 if round_record.phase='captioning' then
  if new.access_status='removed' then
   delete from public.picture_caption_round_members eligible where eligible.round_id=round_record.id and eligible.party_member_id=new.id
    and not exists(select 1 from public.picture_caption_submissions submission where submission.round_id=round_record.id and submission.party_member_id=new.id);
   -- Everyone still expected has answered: finish the countdown as after a last caption.
   if (select count(*) from public.picture_caption_submissions where round_id=round_record.id)>0
    and (select count(*) from public.picture_caption_round_members where round_id=round_record.id)=(select count(*) from public.picture_caption_submissions where round_id=round_record.id) then
    update public.picture_caption_rounds set captioning_deadline=least(captioning_deadline,now()+interval '5 seconds') where id=round_record.id and captioning_deadline is not null;
   end if;
  else
   insert into public.picture_caption_round_members(round_id,party_member_id,score_at_start) values(round_record.id,new.id,new.score) on conflict do nothing;
  end if;
 elsif round_record.phase='voting' and new.access_status='removed'
  and exists(select 1 from public.picture_caption_turn_order turn where turn.round_id=round_record.id and turn.position=round_record.turn_index and turn.party_member_id=new.id) then
  perform public.advance_picture_caption_turn(round_record.id);
  -- A paused game stays paused with a full turn for whoever is next.
  if round_record.turn_deadline is null then
   update public.picture_caption_rounds set turn_deadline=null,turn_paused_remaining_seconds=voting_seconds where id=round_record.id and phase='voting';
  end if;
 end if;
 return null;
end; $$;
revoke all on function public.release_removed_member() from public, anon, authenticated;

create trigger release_removed_member after update of access_status on public.party_members
for each row when (old.access_status is distinct from new.access_status) execute function public.release_removed_member();
