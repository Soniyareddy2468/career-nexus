# CareerNexus — Supabase setup

CareerNexus currently has a static GitHub Pages frontend and a browser-local demo store. This migration adds the PostgreSQL schema and row-level security needed for real multi-user data. The UI is not connected to Supabase yet; that is the next integration step.

## 1. Create the Supabase project

1. Sign in at https://supabase.com and create a new project.
2. Choose a project name such as `careernexus`, set a strong database password, and select a region close to your users.
3. Wait until the project is ready.
4. Open **SQL Editor → New query**.
5. Open this repository's `supabase/schema.sql`, copy all its contents into the SQL editor, and run it.
6. Open **Project Settings → API** and copy the Project URL and the publishable/anon key.

## 2. Important key safety

- The Project URL and publishable/anon key are intended for browser use.
- Never put the `service_role` key, database password, or any secret key in HTML, JavaScript, GitHub, or GitHub Pages.
- Row Level Security is enabled on the application tables. Keep it enabled.
- New signups receive the `student` role by default. Do not allow users to choose their own recruiter, placement officer, or admin role at signup.
- Assign trusted staff roles only from a secure administrator workflow / Supabase SQL Editor after verifying the person's identity.

## 3. First admin / staff setup

After a verified account has signed up, use the Supabase SQL Editor to assign a staff role. Replace the email and role carefully:

```sql
update public.profiles
set role = 'admin'
where email = 'your-verified-admin-email@example.com';
```

Use `placement_officer` or `recruiter` as appropriate for other verified staff. A recruiter must have a company record created and approved by an administrator before publishing jobs.

## 4. What is not complete yet

This schema is the database foundation only. The next code step is to connect the login/signup screens, student dashboard, recruiter portal, and placement officer/admin tools to Supabase Auth and these tables. Until that integration is finished and tested, the existing demo login and localStorage workflow remain demo-only and must not be used for real student records.

## 5. Test checklist after integration

- Sign up a student and verify a `profiles` row is created.
- Sign out and sign in again.
- Confirm a student cannot read another student's private profile or notifications.
- Confirm a student cannot change their role or change an application decision.
- Confirm a recruiter cannot approve their own company.
- Confirm a recruiter can publish jobs only after company approval.
- Confirm students can apply once per job.
- Confirm recruiters can see applicants only for their own jobs.
- Confirm placement staff can access the placement workflows they are authorized to manage.
