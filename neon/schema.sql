-- Nilaiku on Neon: tables, row level security and triggers. Paste this whole file into the
-- Neon SQL Editor and press Run. It is safe to run again.
-- Every row belongs to one student (user_id) and only that student can read or change it.
-- Deletes are soft (deleted_at) so they sync like any other update.

-- Turn Auth and the Data API on first (the guide says how): they create what this file needs.
do $$
begin
  if to_regprocedure('auth.user_id()') is null then
    raise exception 'Turn on the Data API with "Use Neon Auth" first (see the setup guide), then run this file again.';
  end if;
  if not exists (select from pg_roles where rolname = 'authenticated') then
    raise exception 'The role "authenticated" is missing: turn on the Data API first (see the setup guide), then run this file again.';
  end if;
end $$;

create or replace function public.set_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at = now(); -- the server clock decides, never the device clock
  return new;
end $$;

-- user ids are text: whatever Neon Auth hands out (it is never looked up in another table)
create table if not exists public.profiles (
  id text primary key,
  user_id text not null default auth.user_id(),
  nickname text not null default '',
  university text not null default 'ITB',
  faculty text,
  major text,
  default_scale jsonb not null,
  default_pace numeric not null default 75,
  realistic_margin numeric not null default 5,
  effort_margin numeric not null default 15,
  mascot_name text not null default 'Selly',
  onboarded boolean not null default false,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (id = user_id)
);

create table if not exists public.semesters (
  id uuid primary key,
  user_id text not null default auth.user_id(),
  name text not null,
  "order" int not null default 0,
  academic_year text,
  term text check (term in ('ganjil', 'genap', 'pendek')),
  target_ips numeric,
  color text not null,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.courses (
  id uuid primary key,
  user_id text not null default auth.user_id(),
  semester_id uuid not null references public.semesters on delete cascade,
  name text not null,
  code text,
  sks int not null check (sks between 1 and 12),
  lecturer text,
  color text not null,
  emoji text not null,
  scale jsonb not null,
  target_grade text,
  final_letter_override text,
  is_retake_of uuid,
  status text not null default 'berjalan' check (status in ('berjalan', 'selesai')),
  "order" int not null default 0,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.components (
  id uuid primary key,
  user_id text not null default auth.user_id(),
  course_id uuid not null references public.courses on delete cascade,
  name text not null,
  kind text not null check (kind in ('kuis', 'tugas', 'uts', 'uas', 'praktikum', 'proyek', 'kehadiran', 'lainnya')),
  weight numeric not null,
  item_weighting text not null default 'equal' check (item_weighting in ('equal', 'custom')),
  drop_lowest int not null default 0,
  "order" int not null default 0,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.items (
  id uuid primary key,
  user_id text not null default auth.user_id(),
  component_id uuid not null references public.components on delete cascade,
  name text not null,
  max_score numeric not null default 100,
  score numeric,
  custom_weight numeric,
  due_date date,
  "order" int not null default 0,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.tasks (
  id uuid primary key,
  user_id text not null default auth.user_id(),
  title text not null,
  status text not null default 'todo' check (status in ('todo', 'doing', 'done')),
  priority text not null default 'sedang' check (priority in ('rendah', 'sedang', 'tinggi')),
  due_date date,
  course_id uuid references public.courses on delete set null,
  item_id uuid references public.items on delete set null,
  tags jsonb not null default '[]',
  notes text not null default '',
  subtasks jsonb not null default '[]',
  progress_mode text not null default 'auto' check (progress_mode in ('auto', 'manual')),
  progress numeric not null default 0,
  "order" int not null default 0,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Signed-in students can use the tables; the rules below decide which rows. Visitors who are not
-- signed in (the "anonymous" role) get nothing.
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;

-- The same four rules on every table.
do $$
declare t text;
begin
  foreach t in array array['profiles', 'semesters', 'courses', 'components', 'items', 'tasks'] loop
    execute format('create index if not exists %I on public.%I (user_id, updated_at)', t || '_user_updated_idx', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format(
      'create policy "own rows" on public.%I for all to authenticated using (user_id = (select auth.user_id())) with check (user_id = (select auth.user_id()))', t);
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format(
      'create trigger set_updated_at before insert or update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- "Hapus akun": removes everything the caller owns. The sign-in record itself belongs to Neon
-- Auth (a managed table): it is removed when the database allows it, and the data goes either way.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public as $$
declare me text := auth.user_id();
begin
  if me is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  delete from public.tasks where user_id = me;
  delete from public.semesters where user_id = me; -- its courses, components and items go with it
  delete from public.profiles where user_id = me;
  begin
    delete from neon_auth."user" where id::text = me;
  exception when others then
    null; -- not allowed or not there: the data above is already gone
  end;
end $$;

revoke all on function public.delete_my_account() from public;
grant execute on function public.delete_my_account() to authenticated;
