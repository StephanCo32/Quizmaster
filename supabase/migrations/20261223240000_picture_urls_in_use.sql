-- Uploaded pictures that none of these name can be deleted from storage.
create function public.picture_urls_in_use()
returns setof text language sql stable security definer set search_path = ''
as $$
    select template.picture_url from public.picture_caption_templates as template
    union
    -- A running round keeps showing its picture even after the template changed or went away.
    select round.snapshot_picture_url
    from public.picture_caption_rounds as round
    join public.game_sessions as session on session.id = round.game_session_id
    where round.state = 'active' and session.state <> 'finished' and round.snapshot_picture_url is not null;
$$;

revoke all on function public.picture_urls_in_use() from public, anon, authenticated;
grant execute on function public.picture_urls_in_use() to service_role;
