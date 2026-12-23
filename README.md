# Proctify — Secure Adaptive Digital Assessment (Online)

Separate online product. The LAN system (local folder `../ExamPortal`, GitHub repo `VenkataSai-cruzer/ExamPortal` until renamed) is untouched:
different folder, different database, different deployment.

Faculty sign in with Gmail (docs/GOOGLE-LOGIN.md), get an isolated workspace (own subjects, sections, students,
questions, exams, results, certificates, file storage with quota), create an
exam, and share a secret join link plus a Safe Exam Browser (SEB) config.
Students install SEB (free, Windows/macOS/iOS), open the config on any
laptop, enter name + registration number (no account/password), and write locked inside SEB.
Live monitoring, results and certificates work like the LAN product.
See docs/SEB.md.

## Architecture (free tier)

| Layer | Service | Free limits (checked Dec 2026) |
|---|---|---|
| Frontend | Cloudflare Pages (React + TS + Vite) | Unlimited static requests/bandwidth |
| Database | Supabase Postgres | 500 MB DB, shared CPU |
| Auth | Supabase Auth (faculty) | 50,000 monthly active users |
| Files | Supabase Storage | 1 GB total, 50 MB/file |
| Realtime | Supabase Realtime | 200 concurrent connections |
| Server logic | Supabase Edge Functions | 500k invocations/month |
| Egress | Supabase | 5 GB/month |

Capacity at small scale: 500 MB holds lakhs of question/answer rows; 1 GB
storage at the default 50 MB/faculty quota serves ~20 faculty. Text exams use
very little egress. When a college outgrows this, Supabase Pro is the upgrade
path — no rewrite.

### Multi-tenancy (per-faculty isolation)
One shared database, professional style: every tenant table carries
`faculty_id`, and Postgres Row Level Security enforces
`auth.uid() = faculty_id` on every row. Faculty A cannot read or write
Faculty B's data even with a crafted API call — the database itself refuses.
Files live in one private bucket under `<faculty_id>/...` folders with
matching storage policies. Each profile has `storage_quota_bytes`
(default 50 MB) and a `faculty_storage_usage` view; enforce quota in the
upload Edge Function / client check before upload.

### Students never touch tables directly
Students have no Supabase Auth account and **no RLS access at all** (anon is
denied on every table). All student actions go through Edge Functions running
with the service-role key, which validate the join link, roll number,
password, attempt ownership and timer server-side. The answer key
(`questions.correct_option`) is only ever read inside those functions —
it never reaches a student device. Scoring happens server-side on submit.

### Keep-alive (free-tier pause)
Supabase pauses free projects after ~1 week of inactivity. Prevent it with a
scheduled ping: a GitHub Actions cron (free) or cron-job.org hitting
`GET <SUPABASE_URL>/rest/v1/` with the anon key every 2–3 days, or simply
using the app weekly. If paused, restore from the Supabase dashboard
(data is kept; restore window is 1 year). No automatic backups on free tier —
export results regularly; add a weekly `pg_dump` GitHub Action when live.

## Security model — honest limits
Lockdown is **Safe Exam Browser** (docs/SEB.md): the exam refuses to start
in a normal browser, and the server verifies SEB's Browser Exam Key request
hash (`seb-check` Edge Function), so spoofing the user agent is not enough.
SEB locks the laptop session, but a phone/second device beside it cannot be
seen by any software on the laptop, so detection + evidence still matters,
like Mettl/Proctorio:
- Secret, expiring, revocable join link (only its SHA-256 hash is stored),
  delivered inside a per-exam .seb config
- Roll number + password, section check, one active attempt/session
- SEB kiosk fullscreen; copy / right-click / shortcut / blur flags recorded
  in `exam_events` for faculty review — flags are evidence, not automatic
  punishment
- Webcam snapshots (interval + on violation) from the exam page inside SEB
- Questions shuffled per student, served without the answer key
- Server-side timer and scoring; autosave so a crash/reload resumes
- No Android/Linux SEB — those students need a lab PC or an exception
- The Guard browser extension (extension/) is optional/legacy, not required

Use LAN mode for high-stakes exams; online for practice, quizzes, makeup and
remote exams.

## Setup (needs Venkata's accounts)
1. Create a free Supabase project (region: Mumbai `ap-south-1` if offered).
2. Link the CLI and push the schema automatically — no SQL paste:
   `supabase login`, `supabase link --project-ref <ref>`, `supabase db push`
   (creates tables, RLS, private `faculty-files` bucket + policies).
   Full steps: docs/SUPABASE-CLI.md.
4. Authentication → enable Email provider; disable public signups later if
   faculty accounts should be invite-only.
5. Deploy Edge Functions and set secrets — see docs/EDGE-FUNCTIONS.md
   (`ATTEMPT_TOKEN_SECRET`, `SEB_BROWSER_EXAM_KEY`, `ALLOWED_ORIGINS`).
   Service-role key is auto-injected; never put secrets in the frontend.
6. Frontend: copy `.env.example` to `.env`, fill `VITE_SUPABASE_URL` and
   `VITE_SUPABASE_ANON_KEY` (anon key is safe in the browser; RLS protects data).
7. `npm install && npm run dev` locally; deploy `dist/` to Cloudflare Pages
   (build command `npm run build`, output `dist`, same env vars in Pages).
8. Add the keep-alive ping (above).

## Layout
- `supabase/migrations/` — CLI migrations (source of truth for `db push`); `supabase/schema.sql` — readable reference copy of the initial schema
- `supabase/config.toml` — Supabase CLI project config (docs/SUPABASE-CLI.md)
- `supabase/functions/` — student join/submit/SEB Edge Functions (docs/EDGE-FUNCTIONS.md)
- `docs/SEB.md` — Safe Exam Browser flow, config, Browser Exam Key check
- `extension/` — Guard extension, optional/legacy (SEB is the lockdown)
- `src/` — React frontend skeleton (landing, faculty login/dashboard, student join)
- `DISCUSSION-online-vs-lan.md` — decision record

Unified front door: landing page has LAN downloads (latest GitHub Release, auto-updating apps — docs/AUTO-UPDATE.md) and online exams on one site.
