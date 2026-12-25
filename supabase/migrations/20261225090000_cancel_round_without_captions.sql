-- A round in which nobody sent a caption ends there: voting on the official caption alone is no game.
-- Both ways out of Captioning, the Host's and the deadline's, change the phase; this covers both.
create function public.cancel_round_without_captions() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.picture_caption_submissions where round_id=new.id) then
  new.state := 'completed';
  new.phase := null;
  new.turn_index := null;
  new.turn_deadline := null;
 end if;
 return new;
end; $$;
revoke all on function public.cancel_round_without_captions() from public, anon, authenticated;
create trigger cancel_round_without_captions before update of phase on public.picture_caption_rounds
for each row when (old.phase='captioning' and new.phase='voting') execute function public.cancel_round_without_captions();
