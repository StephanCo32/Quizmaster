-- What went wrong on phones and TVs, to look up after an evening. Only the server (service role) reads or writes.
create table public.client_errors (
    id bigint generated always as identity primary key,
    created_at timestamptz not null default now(),
    kind text not null check (kind in ('error', 'request', 'connection')),
    page text not null check (char_length(page) <= 100),
    device text not null check (char_length(device) <= 40),
    message text not null check (char_length(message) <= 500)
);
create index client_errors_time on public.client_errors (created_at desc);
alter table public.client_errors enable row level security;
revoke all on table public.client_errors from public, anon, authenticated;
grant select, insert, delete on table public.client_errors to service_role;

-- The Host ends the evening: phones and TVs show the winners.
alter table public.party_games add column ceremony boolean not null default false;
