begin;

create extension if not exists pgtap with schema extensions;
create temporary table tap_results (result text) on commit drop;
insert into tap_results select plan(7);

insert into auth.users (id, email) values ('11111111-abcd-4111-8111-111111111111', 'concurrent-host@example.com');
insert into public.content_admin_roles (user_id) values ('11111111-abcd-4111-8111-111111111111');
insert into public.picture_caption_templates (id, created_by_user_id, name, picture_url, official_caption) values ('33333333-abcd-4333-8333-333333333333', '11111111-abcd-4111-8111-111111111111', 'Concurrent', 'https://example.com/picture.jpg', 'Official');
select public.create_party('11111111-abcd-4111-8111-111111111111', gen_random_uuid(), 0);
select public.open_party_lobby('11111111-abcd-4111-8111-111111111111', (select id from public.parties where host_id='11111111-abcd-4111-8111-111111111111'), gen_random_uuid(), 0);
create temporary table party on commit drop as select id, code, current_game_session_id as session_id from public.parties where host_id='11111111-abcd-4111-8111-111111111111';

-- Every command below passes revision 1: what each phone saw before anyone else acted.
insert into tap_results select lives_ok($$select * from public.join_party('22222222-abcd-4222-8222-222222222222', (select code from party), 'Ada', gen_random_uuid(), 1)$$, 'first Player joins');
insert into tap_results select lives_ok($$select * from public.join_party('33333333-abcd-4333-8333-333333333333', (select code from party), 'Bea', gen_random_uuid(), 1)$$, 'second Player joins on the same revision');
insert into tap_results select lives_ok($$select public.set_party_member_ready(player_id, id, gen_random_uuid(), true, 1) from public.party_members where party_id=(select id from party)$$, 'all Players get ready on the same revision');

select public.add_picture_caption_round('11111111-abcd-4111-8111-111111111111', (select id from party), '33333333-abcd-4333-8333-333333333333', gen_random_uuid(), (select revision from public.game_sessions where id=(select session_id from party)), 120, 90, 75);
select public.start_picture_caption_session('11111111-abcd-4111-8111-111111111111', (select id from party), gen_random_uuid(), (select revision from public.game_sessions where id=(select session_id from party)));
create temporary table active_round on commit drop as select id from public.picture_caption_rounds where game_session_id=(select session_id from party) and state='active';

insert into tap_results select lives_ok($$select public.submit_picture_caption(player_id, (select code from party), gen_random_uuid(), (select id from active_round), 'Hello') from public.party_members where party_id=(select id from party)$$, 'all Players submit a caption');
insert into tap_results select throws_ok($$select * from public.submit_picture_caption('22222222-abcd-4222-8222-222222222222', (select code from party), gen_random_uuid(), gen_random_uuid(), 'Late')$$, '40001', 'captioning_closed', 'a caption for another round is rejected');

insert into tap_results select is(public.resolve_picture_caption_deadline((select session_id from party)), null::bigint, 'nothing is announced before the deadline');
update public.picture_caption_rounds set captioning_deadline=now()-interval '1 second' where id=(select id from active_round);
insert into tap_results select is(public.resolve_picture_caption_deadline((select session_id from party)), (select revision+1 from public.game_sessions where id=(select session_id from party)), 'an expired deadline returns the new revision');

insert into tap_results select * from finish();
do $$ declare failures text; begin select string_agg(result, E'\n') into failures from tap_results where result like 'not ok%'; if failures is not null then raise exception using message = failures; end if; end; $$;
select result from tap_results;
rollback;
