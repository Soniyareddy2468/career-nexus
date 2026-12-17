# CareerNexus

**Connecting Students, Skills & Opportunities.**

CareerNexus is a modern college placement management platform concept designed to connect students, recruiters and placement teams through one workflow.

## Implemented application modules

- Responsive landing page and Supabase email/password authentication
- Student dashboard backed by Supabase profiles, published jobs, applications, assessments, interviews and notifications
- Recruiter workspace for company registration, job publishing, applicant review, CSV export, assessment assignment and interview scheduling
- Placement Officer and Super Admin workspace with student directory, placement views and role-specific company access
- Role-based access enforced through Supabase Row Level Security policies
- Responsive desktop/tablet/mobile layouts
- Password reset flow and student-only public signup

## Database and deployment status

The Supabase schema and additional portal permissions migration are in `supabase/`. The initial schema alone is not enough for every portal feature: run `supabase/portal_permissions.sql` as well. Follow [Supabase setup instructions](supabase/SETUP.md) and complete the verification checklist before using real student records.

**External setup still required:** configure a custom SMTP provider in Supabase to avoid the built-in email sender's strict signup/reset limits; set the correct GitHub Pages URL in Supabase Auth redirect settings; create and assign verified staff roles from the Supabase SQL Editor. This repository does not contain a service-role key or SMTP credentials. NexusAI career guidance currently uses a rule-based demo response and is not connected to a hosted LLM.

## Planned full-stack modules

- Role-based authentication
- Student profiles and resumes
- Recruiter/company management
- Placement drives and eligibility engine
- Applications and shortlist workflow
- Online assessments
- Interview scheduling
- Notifications
- Placement analytics
- AI resume analysis
- AI skill-gap analysis
- AI career recommendations
- NexusAI placement chatbot
- Resume builder
- PostgreSQL/Supabase database

## GitHub Pages

The current frontend is static and can be published with GitHub Pages.

1. Open **Settings → Pages** in this repository.
2. Under **Build and deployment**, select **Deploy from a branch**.
3. Select **main** and **/ (root)**.
4. Save and wait for deployment.

The live URL will be:

`https://soniyareddy2468.github.io/career-nexus/`

## Project title

**CareerNexus: AI-Powered College Placement Management and Career Recommendation System**

> Demo statistics and company names shown in the interface are sample data and should be replaced with verified institutional data for production deployment.
