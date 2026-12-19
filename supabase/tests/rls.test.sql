-- pgTAP version of supabase/tests/rls.test.ts, for `npx supabase test db` once Docker is running.
-- Same promise: one student can never read, change or delete another student's rows.
begin;
select plan(11);

insert into auth.users (id, email) values
  ('11111111-1111-4111-8111-111111111111', 'a@example.com'),
  ('22222222-2222-4222-8222-222222222222', 'b@example.com');

-- A creates a semester and a course
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
insert into public.semesters (id, name, "order", color) values ('aaaaaaaa-0000-4000-8000-000000000001', 'Semester 1', 0, 'sky');
insert into public.courses (id, semester_id, name, sks, color, emoji, scale)
  values ('aaaaaaaa-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-000000000001', 'Kimia', 3, 'mint', 'x',
          '{"presetId":"itb","rounding":"none","bands":[{"letter":"E","min":0,"points":0}]}');
select is((select count(*) from public.semesters), 1::bigint, 'A sees their semester');
select is((select count(*) from public.courses), 1::bigint, 'A sees their course');
select is((select user_id from public.semesters limit 1), '11111111-1111-4111-8111-111111111111'::uuid, 'user_id defaults to the signed-in student');
select ok((select updated_at > now() - interval '1 minute' from public.semesters limit 1), 'the server sets updated_at');

-- B sees nothing of A's and cannot change it
select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);
select is((select count(*) from public.semesters), 0::bigint, 'B sees none of A''s semesters');
select is((select count(*) from public.courses), 0::bigint, 'B sees none of A''s courses');
select is_empty($$ update public.semesters set name = 'Dibajak' where id = 'aaaaaaaa-0000-4000-8000-000000000001' returning 1 $$, 'B cannot update A''s rows');
select is_empty($$ delete from public.courses where id = 'aaaaaaaa-0000-4000-8000-000000000002' returning 1 $$, 'B cannot delete A''s rows');
select throws_ok(
  $$ insert into public.semesters (id, user_id, name, "order", color) values ('bbbbbbbb-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'Palsu', 0, 'sky') $$,
  '42501', null, 'B cannot create rows in A''s name');

-- anonymous visitors see nothing
reset role;
set local role anon;
select set_config('request.jwt.claims', '', true);
select is((select count(*) from public.semesters), 0::bigint, 'anonymous visitors see nothing');

-- a new account gets a profile row
reset role;
select is((select count(*) from public.profiles where id = '11111111-1111-4111-8111-111111111111'), 1::bigint, 'a profile row is created for a new account');

select * from finish();
rollback;
