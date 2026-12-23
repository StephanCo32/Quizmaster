-- The most voted captions of a finished Game session, for the closing screen.
create function public.session_best_captions(p_game_session_id uuid)
returns table (caption text, points integer, author_nicknames text[])
language sql stable security definer set search_path='' as $$
    select candidate.caption, candidate.points, array_agg(member.nickname order by member.created_at)
    from public.game_sessions session
    join public.picture_caption_rounds round on round.game_session_id=session.id
    join public.picture_caption_round_results result on result.round_id=round.id
    join public.picture_caption_candidates candidate on candidate.round_id=round.id and candidate.points>0
    join public.picture_caption_candidate_authors author on author.candidate_id=candidate.id
    join public.party_members member on member.id=author.party_member_id
    where session.id=p_game_session_id and session.state='finished'
    group by candidate.id, round.position
    order by candidate.points desc, round.position, candidate.display_position
    limit 3
$$;
revoke all on function public.session_best_captions(uuid) from public, anon, authenticated;
grant execute on function public.session_best_captions(uuid) to service_role;
