-- Nilaiku: tables, row level security and triggers.
-- Every row belongs to one student (user_id) and only that student can read or change it.
-- Deletes are soft (deleted_at) so they sync like any other update.

create function public.set_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at = now(); -- the server clock decides, never the device clock
  return new;
end $$;

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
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

create table public.semesters (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  "order" int not null default 0,
  academic_year text,
  term text check (term in ('ganjil', 'genap', 'pendek')),
  target_ips numeric,
  color text not null,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.courses (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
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

create table public.components (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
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

create table public.items (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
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

create table public.tasks (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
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

-- The same four rules on every table.
do $$
declare t text;
begin
  foreach t in array array['profiles', 'semesters', 'courses', 'components', 'items', 'tasks'] loop
    execute format('create index on public.%I (user_id, updated_at)', t);
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "own rows" on public.%I for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format(
      'create trigger set_updated_at before insert or update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- A new account gets its profile row (the app fills it in during onboarding).
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, user_id, default_scale)
  values (
    new.id, new.id,
    '{"presetId":"itb","rounding":"decimals2","bands":[{"letter":"A","min":80,"points":4},{"letter":"AB","min":73,"points":3.5},{"letter":"B","min":65,"points":3},{"letter":"BC","min":60,"points":2.5},{"letter":"C","min":50,"points":2},{"letter":"D","min":40,"points":1},{"letter":"E","min":0,"points":0}]}'::jsonb
  )
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Live updates: a score edited on the phone shows up on the laptop within seconds.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table
      public.profiles, public.semesters, public.courses, public.components, public.items, public.tasks;
  end if;
end $$;
