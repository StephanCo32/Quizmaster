begin;

create extension if not exists pgtap with schema extensions;
create temporary table tap_results (result text) on commit drop;
insert into tap_results select plan(3);

insert into auth.users (id, email) values ('11111111-abab-4111-8111-111111111111', 'best-host@example.com');
insert into public.content_admin_roles (user_id) values ('11111111-abab-4111-8111-111111111111');
insert into public.picture_caption_templates (id, created_by_user_id, name, picture_url, official_caption) values ('33333333-abab-4333-8333-333333333333', '11111111-abab-4111-8111-111111111111', 'Best', 'https://example.com/picture.jpg', 'Official');
select public.create_party('11111111-abab-4111-8111-111111111111', gen_random_uuid(), 0);
create temporary table party on commit drop as select id, code, current_game_session_id as session_id from public.parties where host_id='11111111-abab-4111-8111-111111111111';
create temporary view revision as select revision as value from public.game_sessions where id=(select session_id from party);
select public.open_party_lobby('11111111-abab-4111-8111-111111111111', (select id from party), gen_random_uuid(), 0);
select public.join_party('22222222-abab-4222-8222-222222222222', (select code from party), 'Ada', gen_random_uuid(), 0);
select public.set_party_member_ready(player_id, id, gen_random_uuid(), true, 0) from public.party_members where party_id=(select id from party);
select public.add_picture_caption_round('11111111-abab-4111-8111-111111111111', (select id from party), '33333333-abab-4333-8333-333333333333', gen_random_uuid(), (select value from revision), 120, 90, 75);
select public.start_picture_caption_session('11111111-abab-4111-8111-111111111111', (select id from party), gen_random_uuid(), (select value from revision));
select public.submit_picture_caption('22222222-abab-4222-8222-222222222222', (select code from party), gen_random_uuid(), (select id from public.picture_caption_rounds where game_session_id=(select session_id from party)), 'The winner');
select public.close_picture_captioning('11111111-abab-4111-8111-111111111111', (select id from party), gen_random_uuid(), (select value from revision), true);
select public.cast_picture_caption_ballot('22222222-abab-4222-8222-222222222222', (select code from party), gen_random_uuid(), 0, (select c.id from public.picture_caption_candidates c join public.picture_caption_candidate_authors a on a.candidate_id=c.id join public.picture_caption_rounds r on r.id=c.round_id where r.game_session_id=(select session_id from party)));

insert into tap_results select is((select count(*)::integer from public.session_best_captions((select session_id from party))), 0, 'nothing is given away before the session is over');
update public.game_sessions set state='finished' where id=(select session_id from party);
insert into tap_results select results_eq($$select caption, points, author_nicknames from public.session_best_captions((select session_id from party))$$, $$values ('The winner'::text, 1, array['Ada']::text[])$$, 'the voted caption with its author');
insert into tap_results select ok(not has_function_privilege('anon', 'public.session_best_captions(uuid)', 'execute'), 'only the server may ask');

insert into tap_results select * from finish();
select result from tap_results;
rollback;
