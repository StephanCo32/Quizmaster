begin;

create extension if not exists pgtap with schema extensions;
create temporary table tap_results (result text) on commit drop;
insert into tap_results select plan(3);

insert into auth.users (id, email) values ('11111111-7777-4111-8111-111111111111', 'pause-host@example.com');
insert into public.content_admin_roles (user_id) values ('11111111-7777-4111-8111-111111111111');
insert into public.picture_caption_templates (id, created_by_user_id, name, picture_url, official_caption) values ('33333333-7777-4333-8333-333333333333', '11111111-7777-4111-8111-111111111111', 'Pause', 'https://example.com/picture.jpg', 'Official');
select public.create_party('11111111-7777-4111-8111-111111111111', gen_random_uuid(), 0);
create temporary table party on commit drop as select id, code, current_game_session_id as session_id from public.parties where host_id='11111111-7777-4111-8111-111111111111';
create temporary view revision as select revision as value from public.game_sessions where id=(select session_id from party);
select public.open_party_lobby('11111111-7777-4111-8111-111111111111', (select id from party), gen_random_uuid(), 0);
select public.join_party('22222222-7777-4222-8222-222222222222', (select code from party), 'Ada', gen_random_uuid(), 0);
select public.set_party_member_ready(player_id, id, gen_random_uuid(), true, 0) from public.party_members where party_id=(select id from party);
select public.add_picture_caption_round('11111111-7777-4111-8111-111111111111', (select id from party), '33333333-7777-4333-8333-333333333333', gen_random_uuid(), (select value from revision), 120, 90, 75);
select public.start_picture_caption_session('11111111-7777-4111-8111-111111111111', (select id from party), gen_random_uuid(), (select value from revision));
select public.submit_picture_caption('22222222-7777-4222-8222-222222222222', (select code from party), gen_random_uuid(), (select id from public.picture_caption_rounds where game_session_id=(select session_id from party) and state='active'), 'Mine');
select public.close_picture_captioning('11111111-7777-4111-8111-111111111111', (select id from party), gen_random_uuid(), (select value from revision), true);
create temporary view candidate as select id from public.picture_caption_candidates where is_official and round_id=(select id from public.picture_caption_rounds where game_session_id=(select session_id from party) and state='active');

select public.set_picture_caption_paused('11111111-7777-4111-8111-111111111111', (select id from party), gen_random_uuid(), (select value from revision), true);
insert into tap_results select throws_ok($$select * from public.cast_picture_caption_ballot('22222222-7777-4222-8222-222222222222', (select code from party), gen_random_uuid(), 0, (select id from candidate))$$, '40001', 'voting_paused', 'a paused turn takes no ballot');
select public.set_picture_caption_paused('11111111-7777-4111-8111-111111111111', (select id from party), gen_random_uuid(), (select value from revision), false);
insert into tap_results select lives_ok($$select * from public.cast_picture_caption_ballot('22222222-7777-4222-8222-222222222222', (select code from party), gen_random_uuid(), 0, (select id from candidate))$$, 'the ballot counts after resuming');

-- Two Players vote for the same caption: its author earns two points, not one.
create temporary table second_party on commit drop as select party_id as id from public.create_party('11111111-7777-4111-8111-111111111111', gen_random_uuid(), 0);
create temporary view second as select party.id, party.code, party.current_game_session_id as session_id from public.parties party where party.id=(select id from second_party);
create temporary view second_revision as select revision as value from public.game_sessions where id=(select session_id from second);
select public.open_party_lobby('11111111-7777-4111-8111-111111111111', (select id from second), gen_random_uuid(), 0);
select public.join_party('33333333-7777-4333-8333-333333333334', (select code from second), 'Bea', gen_random_uuid(), 0);
select public.join_party('44444444-7777-4444-8444-444444444444', (select code from second), 'Cid', gen_random_uuid(), 0);
select public.set_party_member_ready(player_id, id, gen_random_uuid(), true, 0) from public.party_members where party_id=(select id from second);
select public.add_picture_caption_round('11111111-7777-4111-8111-111111111111', (select id from second), '33333333-7777-4333-8333-333333333333', gen_random_uuid(), (select value from second_revision), 120, 90, 75);
select public.start_picture_caption_session('11111111-7777-4111-8111-111111111111', (select id from second), gen_random_uuid(), (select value from second_revision));
select public.submit_picture_caption('33333333-7777-4333-8333-333333333334', (select code from second), gen_random_uuid(), (select id from public.picture_caption_rounds where game_session_id=(select session_id from second) and state='active'), 'Popular');
select public.close_picture_captioning('11111111-7777-4111-8111-111111111111', (select id from second), gen_random_uuid(), (select value from second_revision), true);
do $$ begin
 for turn in 1..2 loop
  perform public.cast_picture_caption_ballot(member.player_id, (select code from second), gen_random_uuid(), 0,
    (select candidate.id from public.picture_caption_candidates candidate where candidate.round_id=round.id and not candidate.is_official))
  from public.picture_caption_rounds round
  join public.picture_caption_turn_order turns on turns.round_id=round.id and turns.position=round.turn_index
  join public.party_members member on member.id=turns.party_member_id
  where round.game_session_id=(select session_id from second) and round.state='active';
 end loop;
end $$;
insert into tap_results select is((select score from public.party_members where party_id=(select id from second) and nickname='Bea'), 2, 'an author earns one point per ballot');

insert into tap_results select * from finish();
do $$ declare failures text; begin select string_agg(result, E'\n') into failures from tap_results where result like 'not ok%'; if failures is not null then raise exception using message = failures; end if; end; $$;
select result from tap_results;
rollback;
