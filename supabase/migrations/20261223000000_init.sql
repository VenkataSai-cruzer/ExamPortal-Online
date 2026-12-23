-- Proctify initial schema — CLI migration (source of truth for `supabase db push`).
-- Body is an exact copy of supabase/schema.sql at branding commit 8c9b90c.
-- Applied once on an empty DB; Supabase tracks it in migration history,
-- so re-running `supabase db push` is a no-op. Do NOT paste-run twice:
-- create table/index/policy below have no IF NOT EXISTS guards.

-- Proctify Online — Supabase schema
-- Multi-tenant: every tenant row carries faculty_id; RLS enforces isolation.
-- Students have NO direct table access: anon/authenticated-student access is
-- denied everywhere. Student flow runs in Edge Functions with service role.

create extension if not exists pgcrypto;

-- ---------- Faculty profiles (one per Supabase Auth user) ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  institution text not null default '',
  storage_quota_bytes bigint not null default 52428800, -- 50 MB
  created_at timestamptz not null default now()
);

-- Auto-create profile on signup
create or replace function public.handle_new_faculty()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name',''))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_faculty();

-- ---------- Tenant tables ----------
create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  faculty_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  unique (faculty_id, name)
);

create table public.sections (
  id uuid primary key default gen_random_uuid(),
  faculty_id uuid not null references public.profiles(id) on delete cascade,
  name text not null, -- e.g. III CSE-A
  created_at timestamptz not null default now(),
  unique (faculty_id, name)
);

create table public.students (
  id uuid primary key default gen_random_uuid(),
  faculty_id uuid not null references public.profiles(id) on delete cascade,
  section_id uuid references public.sections(id) on delete set null,
  roll_number text not null,
  full_name text not null,
  password_hash text, -- optional legacy; online students enter name + registration number, no password
  must_change_password boolean not null default true,
  created_at timestamptz not null default now(),
  unique (faculty_id, roll_number)
);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  faculty_id uuid not null references public.profiles(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  body text not null,
  options jsonb not null, -- {"A":"...","B":"...","C":"...","D":"..."}
  correct_option text not null check (correct_option in ('A','B','C','D')),
  difficulty text not null default 'medium' check (difficulty in ('easy','medium','hard')),
  marks numeric not null default 1,
  created_at timestamptz not null default now()
);

create table public.exams (
  id uuid primary key default gen_random_uuid(),
  faculty_id uuid not null references public.profiles(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  section_id uuid references public.sections(id) on delete set null,
  title text not null,
  duration_minutes int not null default 60 check (duration_minutes > 0),
  status text not null default 'draft' check (status in ('draft','published','closed')),
  is_practice boolean not null default false,
  results_published boolean not null default false,
  total_questions int not null default 0 check (total_questions >= 0),
  shuffle_questions boolean not null default true,
  negative_marking numeric not null default 0 check (negative_marking >= 0),
  results_visibility text not null default 'manual'
    check (results_visibility in ('manual','immediate','hidden')),
  webcam_required boolean not null default true,
  seb_required boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.exam_questions (
  exam_id uuid not null references public.exams(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  faculty_id uuid not null references public.profiles(id) on delete cascade,
  position int not null default 0,
  primary key (exam_id, question_id)
);

create table public.join_links (
  id uuid primary key default gen_random_uuid(),
  faculty_id uuid not null references public.profiles(id) on delete cascade,
  exam_id uuid not null references public.exams(id) on delete cascade,
  token_hash text not null unique, -- SHA-256 hex of the shared token; raw token shown once
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.attempts (
  id uuid primary key default gen_random_uuid(),
  faculty_id uuid not null references public.profiles(id) on delete cascade,
  exam_id uuid not null references public.exams(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  student_name text, -- snapshot of name entered at join (online entry)
  registration_number text, -- snapshot of registration number entered at join
  status text not null default 'in_progress'
    check (status in ('in_progress','submitted','auto_submitted','flagged')),
  question_order uuid[] not null default '{}', -- shuffled per student
  started_at timestamptz not null default now(),
  expires_at timestamptz not null,
  submitted_at timestamptz,
  score numeric,
  max_score numeric,
  percentage numeric,
  passed boolean,
  unique (exam_id, student_id)
);

create table public.answers (
  id uuid primary key default gen_random_uuid(),
  faculty_id uuid not null references public.profiles(id) on delete cascade,
  attempt_id uuid not null references public.attempts(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  selected_option text check (selected_option in ('A','B','C','D')),
  updated_at timestamptz not null default now(),
  unique (attempt_id, question_id)
);

create table public.exam_events (
  id uuid primary key default gen_random_uuid(),
  faculty_id uuid not null references public.profiles(id) on delete cascade,
  exam_id uuid references public.exams(id) on delete cascade,
  attempt_id uuid references public.attempts(id) on delete cascade,
  event_type text not null, -- tab_switch, blur, copy, fullscreen_exit, teacher_warning...
  detail jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create table public.certificates (
  id uuid primary key default gen_random_uuid(),
  faculty_id uuid not null references public.profiles(id) on delete cascade,
  exam_id uuid not null references public.exams(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  attempt_id uuid references public.attempts(id) on delete set null,
  certificate_number text not null unique,
  signature text, -- Ed25519 signature, set by Edge Function (later phase)
  issued_at timestamptz not null default now(),
  revoked_at timestamptz
);

-- ---------- Indexes ----------
create index idx_subjects_faculty on public.subjects(faculty_id);
create index idx_sections_faculty on public.sections(faculty_id);
create index idx_students_faculty_section on public.students(faculty_id, section_id);
create index idx_questions_faculty_subject on public.questions(faculty_id, subject_id);
create index idx_exams_faculty_status on public.exams(faculty_id, status);
create index idx_exam_questions_exam on public.exam_questions(exam_id);
create index idx_join_links_exam on public.join_links(exam_id);
create index idx_attempts_exam_status on public.attempts(exam_id, status);
create index idx_answers_attempt on public.answers(attempt_id);
create index idx_events_exam_created on public.exam_events(exam_id, created_at desc);
create index idx_certificates_faculty on public.certificates(faculty_id);

-- ---------- Storage usage per faculty (quota check) ----------
create or replace view public.faculty_storage_usage as
select p.id as faculty_id,
       p.storage_quota_bytes,
       coalesce(sum((o.metadata->>'size')::bigint), 0) as used_bytes
from public.profiles p
left join storage.objects o
  on o.bucket_id = 'faculty-files'
 and (storage.foldername(o.name))[1] = p.id::text
group by p.id, p.storage_quota_bytes;

-- ---------- Row Level Security ----------
-- Faculty: full access to own rows only. Anon (students/public): no access.
-- Service role (Edge Functions) bypasses RLS by design.
alter table public.profiles enable row level security;
alter table public.subjects enable row level security;
alter table public.sections enable row level security;
alter table public.students enable row level security;
alter table public.questions enable row level security;
alter table public.exams enable row level security;
alter table public.exam_questions enable row level security;
alter table public.join_links enable row level security;
alter table public.attempts enable row level security;
alter table public.answers enable row level security;
alter table public.exam_events enable row level security;
alter table public.certificates enable row level security;

create policy "own profile" on public.profiles
  for all to authenticated
  using (auth.uid() = id) with check (auth.uid() = id);

-- One own-rows policy per tenant table
do $$
declare t text;
begin
  foreach t in array array['subjects','sections','students','questions','exams',
    'exam_questions','join_links','attempts','answers','exam_events','certificates']
  loop
    execute format(
      'create policy "faculty own rows" on public.%I for all to authenticated '
      'using (auth.uid() = faculty_id) with check (auth.uid() = faculty_id)', t);
  end loop;
end $$;

-- ---------- Storage bucket (run after creating private bucket faculty-files) ----------
-- Files live under <faculty_id>/... ; faculty can only touch own folder.
-- create policy "faculty read own files" on storage.objects for select to authenticated
--   using (bucket_id = 'faculty-files' and (storage.foldername(name))[1] = auth.uid()::text);
-- create policy "faculty upload own files" on storage.objects for insert to authenticated
--   with check (bucket_id = 'faculty-files' and (storage.foldername(name))[1] = auth.uid()::text);
-- create policy "faculty delete own files" on storage.objects for delete to authenticated
--   using (bucket_id = 'faculty-files' and (storage.foldername(name))[1] = auth.uid()::text);
-- Quota: check faculty_storage_usage before upload (client + Edge Function).

-- Student entry policy (online): no student account/password. In SEB the
-- student enters name + registration number. student-join upserts the
-- students row on (faculty_id, roll_number=registration_number) and the
-- attempt on unique (exam_id, student_id): same registration number joining
-- again RESUMES the same attempt (crash/reconnect safe); a submitted attempt
-- can never be restarted. Name mismatch on resume is flagged to faculty
-- (exam_events 'identity_name_mismatch'), not silently accepted as new.

-- Migration for projects created from an earlier schema version:
alter table public.exams add column if not exists total_questions int not null default 0;
alter table public.exams add column if not exists shuffle_questions boolean not null default true;
alter table public.exams add column if not exists negative_marking numeric not null default 0;
alter table public.exams add column if not exists results_visibility text not null default 'manual';
alter table public.exams add column if not exists webcam_required boolean not null default true;
alter table public.exams add column if not exists seb_required boolean not null default true;
alter table public.attempts add column if not exists percentage numeric;
alter table public.attempts add column if not exists passed boolean;
