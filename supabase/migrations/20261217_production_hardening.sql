-- CareerNexus production hardening migration
-- Run once in Supabase SQL Editor after schema.sql.

-- Admin and placement staff must be able to review all companies.
drop policy if exists "staff read all companies" on public.companies;
create policy "staff read all companies" on public.companies
for select to authenticated
using (public.current_user_role() in ('placement_officer','admin'));

-- Admin can approve/reject companies; placement officers can manage placement jobs.
drop policy if exists "admin updates companies" on public.companies;
create policy "admin updates companies" on public.companies
for update to authenticated
using (public.current_user_role() = 'admin')
with check (public.current_user_role() = 'admin');

drop policy if exists "staff updates jobs" on public.jobs;
create policy "staff updates jobs" on public.jobs
for update to authenticated
using (public.current_user_role() in ('placement_officer','admin'))
with check (public.current_user_role() in ('placement_officer','admin'));

drop policy if exists "staff creates jobs" on public.jobs;
create policy "staff creates jobs" on public.jobs
for insert to authenticated
with check (public.current_user_role() in ('placement_officer','admin'));

-- Placement staff may update application decisions. Recruiters retain access only
-- to applications belonging to their own companies.
drop policy if exists "staff updates applications" on public.applications;
create policy "staff updates applications" on public.applications
for update to authenticated
using (public.current_user_role() in ('placement_officer','admin'))
with check (public.current_user_role() in ('placement_officer','admin'));

drop policy if exists "staff assigns assessments" on public.assessments;
create policy "staff assigns assessments" on public.assessments
for insert to authenticated
with check (
  public.current_user_role() in ('placement_officer','admin')
  or exists (
    select 1 from public.jobs j
    join public.companies c on c.id = j.company_id
    where j.id = job_id and c.owner_user_id = (select auth.uid())
  )
);

drop policy if exists "student starts own assessment" on public.assessments;
create policy "student starts own assessment" on public.assessments
for update to authenticated
using (student_user_id = (select auth.uid()))
with check (student_user_id = (select auth.uid()));

drop policy if exists "staff schedules interviews" on public.interviews;
create policy "staff schedules interviews" on public.interviews
for insert to authenticated
with check (
  public.current_user_role() in ('placement_officer','admin')
  or exists (
    select 1 from public.applications a
    join public.jobs j on j.id = a.job_id
    join public.companies c on c.id = j.company_id
    where a.id = application_id and c.owner_user_id = (select auth.uid())
  )
);

-- Only the recipient can mark notifications as read; the app never accepts
-- client-supplied user IDs for notification creation.
create or replace function public.create_career_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  recipient uuid;
  message_text text;
begin
  if tg_table_name = 'applications' then
    if tg_op = 'INSERT' then
      select owner_user_id into recipient
      from public.jobs j join public.companies c on c.id=j.company_id
      where j.id=new.job_id;
      message_text := 'A new application has been submitted.';
      if recipient is not null then
        insert into public.notifications(user_id,message) values(recipient,message_text);
      end if;
      return new;
    elsif tg_op = 'UPDATE' and new.status is distinct from old.status then
      message_text := 'Your application status changed to ' || replace(new.status,'_',' ') || '.';
      insert into public.notifications(user_id,message) values(new.student_user_id,message_text);
      return new;
    end if;
  elsif tg_table_name = 'assessments' and tg_op = 'INSERT' then
    insert into public.notifications(user_id,message)
    values(new.student_user_id,'A new assessment has been assigned: ' || new.title);
    return new;
  elsif tg_table_name = 'interviews' and tg_op = 'INSERT' then
    select student_user_id into recipient from public.applications where id=new.application_id;
    if recipient is not null then
      insert into public.notifications(user_id,message)
      values(recipient,'An interview has been scheduled: ' || new.round_name || ' on ' || to_char(new.scheduled_at,'DD Mon YYYY HH24:MI'));
    end if;
    return new;
  end if;
  return coalesce(new,old);
end;
$$;

drop trigger if exists notify_application_created on public.applications;
create trigger notify_application_created
after insert on public.applications
for each row execute function public.create_career_notification();

drop trigger if exists notify_application_status_changed on public.applications;
create trigger notify_application_status_changed
after update of status on public.applications
for each row execute function public.create_career_notification();

drop trigger if exists notify_assessment_assigned on public.assessments;
create trigger notify_assessment_assigned
after insert on public.assessments
for each row execute function public.create_career_notification();

drop trigger if exists notify_interview_scheduled on public.interviews;
create trigger notify_interview_scheduled
after insert on public.interviews
for each row execute function public.create_career_notification();

-- Ensure authenticated users can read/write their own notification records only.
drop policy if exists "read own notifications" on public.notifications;
create policy "read own notifications" on public.notifications
for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "mark own notifications read" on public.notifications;
create policy "mark own notifications read" on public.notifications
for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));
