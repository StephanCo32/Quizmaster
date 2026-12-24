begin;

create extension if not exists pgtap with schema extensions;
create temporary table tap_results (result text) on commit drop;
insert into tap_results select plan(11);

insert into auth.users (id, email) values ('11111111-5555-4111-8111-111111111111', 'snapshot-host@example.com');
insert into public.content_admin_roles (user_id) values ('11111111-5555-4111-8111-111111111111');
insert into public.picture_caption_templates (id, created_by_user_id, name, picture_url, official_caption) values ('33333333-5555-4333-8333-333333333333', '11111111-5555-4111-8111-111111111111', 'Snapshot', 'https://example.com/picture.jpg', 'Official');
select public.create_party('11111111-5555-4111-8111-111111111111', gen_random_uuid(), 0);
create temporary table party on commit drop as select id, code, current_game_session_id as session_id from public.parties where host_id='11111111-5555-4111-8111-111111111111';
select public.open_party_lobby('11111111-5555-4111-8111-111111111111', (select id from party), gen_random_uuid(), 0);
select public.join_party('22222222-5555-4222-8222-222222222222', (select code from party), 'Ada', gen_random_uuid(), 1);
select public.join_party('33333333-5555-4333-8333-333333333334', (select code from party), 'Bea', gen_random_uuid(), 1);
select public.set_party_member_ready(player_id, id, gen_random_uuid(), true, 0) from public.party_members where party_id=(select id from party);
select public.add_picture_caption_round('11111111-5555-4111-8111-111111111111', (select id from party), '33333333-5555-4333-8333-333333333333', gen_random_uuid(), (select revision from public.game_sessions where id=(select session_id from party)), 120, 90, 75);
select public.start_picture_caption_session('11111111-5555-4111-8111-111111111111', (select id from party), gen_random_uuid(), (select revision from public.game_sessions where id=(select session_id from party)));
create temporary table active_round on commit drop as select id from public.picture_caption_rounds where game_session_id=(select session_id from party) and state='active';

insert into tap_results select is((select affects_players from public.submit_picture_caption('22222222-5555-4222-8222-222222222222', (select code from party), gen_random_uuid(), (select id from active_round), 'One')), false, 'a caption with others outstanding does not concern phones');

insert into tap_results select is(public.player_party_snapshot('22222222-5555-4222-8222-222222222222', (select code from party))->'roster'->0->>'nickname', 'Ada', 'the Player snapshot lists the viewer first');
insert into tap_results select is(public.player_party_snapshot('22222222-5555-4222-8222-222222222222', (select code from party))->'submission'->>'caption', 'One', 'the Player snapshot holds their own caption');
insert into tap_results select is(public.player_party_snapshot('99999999-5555-4999-8999-999999999999', (select code from party)), null::jsonb, 'a stranger gets no Player snapshot');
insert into tap_results select is(jsonb_array_length(public.host_party_snapshot('11111111-5555-4111-8111-111111111111', (select id from party))->'submissions'), 1, 'the Host snapshot holds the submissions');
insert into tap_results select is(public.host_party_snapshot('99999999-5555-4999-8999-999999999999', (select id from party)), null::jsonb, 'another Host gets no snapshot');

insert into tap_results select is((select affects_players from public.submit_picture_caption('33333333-5555-4333-8333-333333333334', (select code from party), gen_random_uuid(), (select id from active_round), 'Two')), true, 'the last caption shortens the countdown on phones');

insert into tap_results select is(public.player_party_snapshot('22222222-5555-4222-8222-222222222222', (select code from party))->'advanced', 'null'::jsonb, 'reading a live round does not advance it');

update public.picture_caption_rounds set captioning_deadline=now()-interval '1 second' where id=(select id from active_round);
create temporary table expired_read on commit drop as select public.player_party_snapshot('22222222-5555-4222-8222-222222222222', (select code from party)) as snapshot;
insert into tap_results select is((select snapshot->'activeRound'->>'phase' from expired_read), 'voting', 'reading after the deadline advances the round');
insert into tap_results select is((select (snapshot->'advanced'->>'revision')::bigint from expired_read), (select revision from public.game_sessions where id=(select session_id from party)), 'and reports the new revision');
insert into tap_results select is(public.player_party_snapshot('22222222-5555-4222-8222-222222222222', (select code from party))->'advanced', 'null'::jsonb, 'only once');

insert into tap_results select * from finish();
do $$ declare failures text; begin select string_agg(result, E'\n') into failures from tap_results where result like 'not ok%'; if failures is not null then raise exception using message = failures; end if; end; $$;
select result from tap_results;
rollback;
