begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(2);

-- These run with the owner's rights, so nobody who is merely visiting may call them.
select is_empty(
    $$ select p.proname || ' / ' || r.role
       from pg_proc p cross join (values ('anon'), ('authenticated')) r(role)
       where p.pronamespace = 'public'::regnamespace and p.prosecdef
         and has_function_privilege(r.role, p.oid, 'execute') $$,
    'no function with owner rights can be called by a visitor'
);
select ok(
    has_function_privilege('service_role', 'public.advance_picture_caption_turn(uuid)', 'execute'),
    'the server keeps its access'
);

select * from finish();
rollback;
