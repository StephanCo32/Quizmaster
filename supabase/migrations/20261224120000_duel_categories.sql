-- Categories a Host has set up, also before any question uses them. Only the server reads or writes.
create table public.duel_categories (
    host_id uuid not null references auth.users(id) on delete cascade,
    name text not null check (char_length(name) between 1 and 60),
    primary key (host_id, name)
);
alter table public.duel_categories enable row level security;
revoke all on table public.duel_categories from public, anon, authenticated;
grant select, insert, update, delete on table public.duel_categories to service_role;
