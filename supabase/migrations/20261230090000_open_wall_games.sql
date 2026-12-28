-- A Wall Go round can be opened from a phone, without a Host. It belongs to nobody and is found by its code.
alter table public.wall_games alter column host_id drop not null;
alter table public.wall_games add column code text unique check (code ~ '^[A-Z2-9]{6}$');
