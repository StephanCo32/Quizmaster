-- What the Host can tell the Players about an answer, and where it comes from.
alter table public.duel_questions
    add column explanation text not null default '' check (char_length(explanation) <= 1000),
    add column source text not null default '' check (char_length(source) <= 500);
