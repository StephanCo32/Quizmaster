-- When the Players last got to see a question, across all games.
alter table public.duel_questions add column played_at timestamptz;

update public.duel_questions q set played_at = now()
where exists (select 1 from public.duel_games g where g.host_id = q.host_id and g.state->'usedQuestionIds' ? q.id::text);
