-- Uploaded pictures of a local Supabase are served over plain HTTP from this machine.
alter table public.picture_caption_templates drop constraint picture_caption_templates_picture_url_check;
alter table public.picture_caption_templates add constraint picture_caption_templates_picture_url_check
    check (picture_url ~ '^(https://|http://(127\.0\.0\.1|localhost)(:[0-9]+)?/)[^[:space:]]+$');
