-- These three are only called by other functions and by a trigger. Postgres lets everybody call a new
-- function, and with the owner's rights that included visitors without an account.
revoke execute on function public.advance_picture_caption_turn(uuid) from public, anon, authenticated;
revoke execute on function public.start_picture_caption_turn_order(uuid) from public, anon, authenticated;
revoke execute on function public.remove_pending_rounds_for_deleted_template() from public, anon, authenticated;
-- The server keeps them, as in Production; a local database had given it that only through "public".
grant execute on function public.advance_picture_caption_turn(uuid) to service_role;
grant execute on function public.start_picture_caption_turn_order(uuid) to service_role;
grant execute on function public.remove_pending_rounds_for_deleted_template() to service_role;
