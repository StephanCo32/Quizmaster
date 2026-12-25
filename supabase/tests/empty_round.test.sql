begin;
create extension if not exists pgtap with schema extensions;
create temporary table tap_results(result text) on commit drop;
insert into tap_results select plan(5);
insert into auth.users(id,email) values('11111111-aaaa-4111-8111-111111111111','empty-host@example.com'),('22222222-aaaa-4222-8222-222222222222','empty-player@example.com');
insert into public.content_admin_roles(user_id) values('11111111-aaaa-4111-8111-111111111111');
insert into public.picture_caption_templates(id,created_by_user_id,name,picture_url,official_caption) values('33333333-aaaa-4333-8333-333333333333','11111111-aaaa-4111-8111-111111111111','Empty','https://example.com/a.jpg','Official');
select public.create_party('11111111-aaaa-4111-8111-111111111111',gen_random_uuid(),0);
create temporary view party as select * from public.parties where host_id='11111111-aaaa-4111-8111-111111111111';
create temporary view session as select s.* from public.game_sessions s join party p on p.current_game_session_id=s.id;
select public.open_party_lobby('11111111-aaaa-4111-8111-111111111111',(select id from party),gen_random_uuid(),0);
select public.join_party('22222222-aaaa-4222-8222-222222222222',(select code from party),'Ada',gen_random_uuid(),(select revision from session));
select public.set_party_member_ready(player_id,id,gen_random_uuid(),true,(select revision from session)) from public.party_members where party_id=(select id from party);
select public.add_picture_caption_round('11111111-aaaa-4111-8111-111111111111',(select id from party),'33333333-aaaa-4333-8333-333333333333',gen_random_uuid(),(select revision from session),120,90,75);
select public.add_picture_caption_round('11111111-aaaa-4111-8111-111111111111',(select id from party),'33333333-aaaa-4333-8333-333333333333',gen_random_uuid(),(select revision from session),120,90,75);
select public.start_picture_caption_session('11111111-aaaa-4111-8111-111111111111',(select id from party),gen_random_uuid(),(select revision from session));

-- The Host closes Captioning with nothing sent.
select public.close_picture_captioning('11111111-aaaa-4111-8111-111111111111',(select id from party),gen_random_uuid(),(select revision from session),true);
insert into tap_results select is((select state from public.picture_caption_rounds where game_session_id=(select id from session) order by position limit 1),'completed','closing an empty round cancels it');
insert into tap_results select is((select count(*)::integer from public.picture_caption_round_results),0,'and nobody gets points');
insert into tap_results select is((select state from session),'live','the game goes on');

-- The next round runs out of time with nothing sent.
select public.start_next_picture_caption_round('11111111-aaaa-4111-8111-111111111111',(select id from party),gen_random_uuid(),(select revision from session));
update public.picture_caption_rounds set captioning_deadline=now()-interval '1 second' where game_session_id=(select id from session) and state='active';
select public.resolve_picture_caption_deadline((select id from session));
insert into tap_results select is((select count(*)::integer from public.picture_caption_rounds where game_session_id=(select id from session) and state='completed'),2,'so does the deadline');
insert into tap_results select is((select count(*)::integer from public.picture_caption_rounds where game_session_id=(select id from session) and state='active'),0,'and no vote starts');

insert into tap_results select * from finish();
do $$ declare failures text; begin select string_agg(result,E'\n') into failures from tap_results where result like 'not ok%'; if failures is not null then raise exception using message=failures; end if; end $$;
select result from tap_results;
rollback;
