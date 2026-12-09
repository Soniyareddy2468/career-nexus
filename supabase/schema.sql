-- CareerNexus initial production database schema
-- Run this file in Supabase SQL Editor. Never expose a service_role key in frontend code.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null default '',
  role text not null default 'student' check (role in ('student','recruiter','placement_officer','admin')),
  student_id text unique,
  branch text,
  graduation_year integer,
  cgpa numeric(4,2) check (cgpa is null or (cgpa >= 0 and cgpa <= 10)),
  phone text,
  resume_url text,
  skills text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references public.profiles(id) on delete restrict,
  name text not null,
  industry text,
  website text,
  description text,
  verification_status text not null default 'pending' check (verification_status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);

create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  title text not null,
  description text not null default '',
  location text,
  employment_type text not null default 'Full-time',
  salary_min numeric(12,2),
  salary_max numeric(12,2),
  currency text not null default 'INR',
  required_skills text[] not null default '{}',
  eligible_branches text[] not null default '{}',
  min_cgpa numeric(4,2),
  max_backlogs integer not null default 0,
  graduation_year integer,
  status text not null default 'draft' check (status in ('draft','published','closed')),
  application_deadline date,
  created_at timestamptz not null default now()
);

create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs(id) on delete cascade,
  student_user_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'applied' check (status in ('applied','under_review','shortlisted','assessment','interview','selected','rejected','withdrawn')),
  resume_url text,
  cover_note text,
  applied_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(job_id, student_user_id)
);

create table if not exists public.assessments (
  id uuid primary key default gen_random_uuid(),
  job_id uuid references public.jobs(id) on delete cascade,
  student_user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  instructions text,
  due_at timestamptz,
  status text not null default 'assigned' check (status in ('assigned','in_progress','completed','reviewed')),
  score numeric(6,2),
  created_at timestamptz not null default now()
);

create table if not exists public.interviews (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications(id) on delete cascade,
  round_name text not null,
  scheduled_at timestamptz not null,
  mode text not null default 'online' check (mode in ('online','in_person')),
  meeting_url text,
  location text,
  status text not null default 'scheduled' check (status in ('scheduled','completed','cancelled')),
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_jobs_status_deadline on public.jobs(status, application_deadline);
create index if not exists idx_applications_student on public.applications(student_user_id, applied_at desc);
create index if not exists idx_applications_job on public.applications(job_id, applied_at desc);
create index if not exists idx_notifications_user on public.notifications(user_id, created_at desc);

-- Automatically create a student profile after Supabase Auth signup.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, email, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.email, ''),
    'student'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Users cannot promote themselves or change their account role.
create or replace function public.prevent_profile_role_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.role is distinct from old.role and auth.uid() is not null then
    raise exception 'Account role changes must be performed by an administrator.';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists protect_profile_role on public.profiles;
create trigger protect_profile_role
  before update on public.profiles
  for each row execute procedure public.prevent_profile_role_change();

alter table public.profiles enable row level security;
alter table public.companies enable row level security;
alter table public.jobs enable row level security;
alter table public.applications enable row level security;
alter table public.assessments enable row level security;
alter table public.interviews enable row level security;
alter table public.notifications enable row level security;

-- Profiles: users can view/update their own profile. Placement staff can view student profiles.
create policy "profile read self or placement staff" on public.profiles
for select to authenticated
using (
  id = (select auth.uid())
  or exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role in ('placement_officer','admin')
  )
);

create policy "profile update self" on public.profiles
for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

-- Companies: public can see approved companies; owners manage their own company.
create policy "read approved companies" on public.companies
for select to anon, authenticated
using (verification_status = 'approved' or owner_user_id = (select auth.uid()));

create policy "recruiter creates company" on public.companies
for insert to authenticated
with check (
  owner_user_id = (select auth.uid())
  and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'recruiter')
);

create policy "owner updates company" on public.companies
for update to authenticated
using (owner_user_id = (select auth.uid()))
with check (owner_user_id = (select auth.uid()));

-- Jobs: published jobs are visible to visitors; company owners manage their jobs.
create policy "read published jobs" on public.jobs
for select to anon, authenticated
using (
  status = 'published'
  or exists (select 1 from public.companies c where c.id = company_id and c.owner_user_id = (select auth.uid()))
  or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('placement_officer','admin'))
);

create policy "company owner creates jobs" on public.jobs
for insert to authenticated
with check (
  exists (select 1 from public.companies c where c.id = company_id and c.owner_user_id = (select auth.uid()) and c.verification_status = 'approved')
);

create policy "company owner updates jobs" on public.jobs
for update to authenticated
using (exists (select 1 from public.companies c where c.id = company_id and c.owner_user_id = (select auth.uid())))
with check (exists (select 1 from public.companies c where c.id = company_id and c.owner_user_id = (select auth.uid())));

-- Applications: students manage their own submissions; recruiters see applicants for their jobs.
create policy "read relevant applications" on public.applications
for select to authenticated
using (
  student_user_id = (select auth.uid())
  or exists (
    select 1 from public.jobs j join public.companies c on c.id = j.company_id
    where j.id = job_id and c.owner_user_id = (select auth.uid())
  )
  or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('placement_officer','admin'))
);

create policy "student applies to published job" on public.applications
for insert to authenticated
with check (
  student_user_id = (select auth.uid())
  and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'student')
  and exists (select 1 from public.jobs j where j.id = job_id and j.status = 'published')
);

create policy "recruiter or student updates application" on public.applications
for update to authenticated
using (
  student_user_id = (select auth.uid())
  or exists (
    select 1 from public.jobs j join public.companies c on c.id = j.company_id
    where j.id = job_id and c.owner_user_id = (select auth.uid())
  )
  or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('placement_officer','admin'))
)
with check (
  student_user_id = (select auth.uid())
  or exists (
    select 1 from public.jobs j join public.companies c on c.id = j.company_id
    where j.id = job_id and c.owner_user_id = (select auth.uid())
  )
  or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('placement_officer','admin'))
);

-- Assessments and interviews: visible to the assigned student and relevant recruiter/placement staff.
create policy "read assigned assessments" on public.assessments
for select to authenticated
using (
  student_user_id = (select auth.uid())
  or exists (
    select 1 from public.jobs j join public.companies c on c.id = j.company_id
    where j.id = job_id and c.owner_user_id = (select auth.uid())
  )
  or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('placement_officer','admin'))
);

create policy "recruiter assigns assessment" on public.assessments
for insert to authenticated
with check (
  exists (
    select 1 from public.jobs j join public.companies c on c.id = j.company_id
    where j.id = job_id and c.owner_user_id = (select auth.uid())
  )
);

create policy "read relevant interviews" on public.interviews
for select to authenticated
using (
  exists (
    select 1 from public.applications a
    where a.id = application_id
      and (
        a.student_user_id = (select auth.uid())
        or exists (select 1 from public.jobs j join public.companies c on c.id = j.company_id where j.id = a.job_id and c.owner_user_id = (select auth.uid()))
      )
  )
  or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('placement_officer','admin'))
);

create policy "recruiter schedules interview" on public.interviews
for insert to authenticated
with check (
  exists (
    select 1 from public.applications a
    join public.jobs j on j.id = a.job_id
    join public.companies c on c.id = j.company_id
    where a.id = application_id and c.owner_user_id = (select auth.uid())
  )
);

-- Notifications are private to their recipient.
create policy "read own notifications" on public.notifications
for select to authenticated
using (user_id = (select auth.uid()));

create policy "mark own notifications read" on public.notifications
for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

-- Prevent recruiters from approving their own company and students from changing application decisions.
create or replace function public.protect_company_verification()
returns trigger
language plpgsql
set search_path = ''
as $
begin
  if new.verification_status is distinct from old.verification_status and auth.uid() is not null then
    if not exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin') then
      raise exception 'Only an administrator can change company verification status.';
    end if;
  end if;
  return new;
end;
$;

drop trigger if exists protect_company_verification_status on public.companies;
create trigger protect_company_verification_status
  before update on public.companies
  for each row execute procedure public.protect_company_verification();

create or replace function public.protect_application_decision()
returns trigger
language plpgsql
set search_path = ''
as $
begin
  if old.student_user_id = auth.uid() and new.status is distinct from old.status then
    raise exception 'Students cannot change recruiter application decisions.';
  end if;
  return new;
end;
$;

drop trigger if exists protect_application_status on public.applications;
create trigger protect_application_status
  before update on public.applications
  for each row execute procedure public.protect_application_decision();

-- Admin account roles and company verification should be assigned only by a trusted project owner
-- through the Supabase dashboard SQL editor or another trusted server-side admin process.
