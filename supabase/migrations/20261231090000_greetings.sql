-- A greeting shown after a game against the computer to whoever typed one of the names in it.
-- Names, words and photographs are rows added by hand, never part of the repository.
-- Only the server (service role) reads them.
create table public.greetings (
    name text primary key check (name = lower(btrim(name)) and char_length(name) between 1 and 30),
    content jsonb not null,
    until timestamptz
);
create table public.greeting_photos (
    id int generated always as identity primary key,
    data text not null check (data like 'data:image/%'),
    position text not null default '50% 50%',
    whole boolean not null default false
);
alter table public.greetings enable row level security;
alter table public.greeting_photos enable row level security;
revoke all on table public.greetings, public.greeting_photos from public, anon, authenticated;
grant select, insert, update, delete on table public.greetings, public.greeting_photos to service_role;
