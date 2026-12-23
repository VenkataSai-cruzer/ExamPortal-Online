# Supabase CLI — direct connect (no manual SQL paste)

The repo is wired for the Supabase CLI: `supabase/config.toml` +
`supabase/migrations/` are the source of truth. Link once, then
`supabase db push` creates every table, RLS policy, the storage bucket
and its policies automatically. `supabase/schema.sql` is kept as a
readable reference copy of the initial migration — do not paste-run it
into a project that was set up with `db push` (it has no
`IF NOT EXISTS` guards and would fail on existing tables).

## 1. Install the CLI (Linux Mint)

```bash
curl -LO https://github.com/supabase/cli/releases/latest/download/supabase_linux_amd64.deb
sudo dpkg -i supabase_linux_amd64.deb
supabase --version
```

## 2. Log in and link the project

```bash
cd "/media/cruzer/Local Disk/Projects/ExamPortal-Online"
supabase login
supabase link --project-ref <project-ref>
```

- `supabase login` opens the browser; sign in with the project Gmail
  (proctify.support@gmail.com) and approve. The access token is stored
  by the CLI on this machine — never commit it.
- `<project-ref>` is the random id in your dashboard URL:
  `https://supabase.com/dashboard/project/<project-ref>`
  (also under Project Settings → General → Reference ID).
- `supabase link` asks for the database password you set when creating
  the project. It is stored locally by the CLI, not in the repo.

## 3. Push the database (tables, RLS, bucket, policies)

```bash
supabase db push
```

This applies, in order:

1. `supabase/migrations/20261223000000_init.sql` — all tables, indexes,
   RLS own-rows policies, signup trigger, storage-usage view
   (exact copy of `supabase/schema.sql`).
2. `supabase/migrations/20261223000001_storage.sql` — private
   `faculty-files` bucket + per-faculty folder policies. No manual
   bucket creation in the dashboard is needed.

Supabase records applied migrations, so running `supabase db push`
again is a safe no-op. Future schema changes go in a **new** file under
`supabase/migrations/` (never edit an applied migration), then push again.

> **Already pasted `schema.sql` by hand into this project?** Then the
> tables exist but migration history is empty, and `db push` will fail
> with "relation already exists". Mark the initial migration as applied
> instead of re-running it:
>
> ```bash
> supabase migration repair --status applied 20261223000000
> supabase db push   # now applies only the storage migration
> ```

## 4. Set Edge Function secrets (no values in git/chat)

```bash
supabase secrets set ATTEMPT_TOKEN_SECRET="$(openssl rand -hex 32)"
supabase secrets set SEB_BROWSER_EXAM_KEY=<bek-from-seb-preferences>
supabase secrets set ALLOWED_ORIGINS=https://<your-site>.pages.dev
supabase secrets set PASS_PERCENT=40   # optional
```

`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are auto-injected into
Edge Functions. Never put the service-role key or these secrets in the
frontend or in any committed file.

## 5. Deploy Edge Functions

```bash
supabase functions deploy seb-check student-join student-submit
```

## 6. Frontend env (local `.env.local`, gitignored)

From dashboard → Project Settings → API:

```bash
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon-public-key>
```

The anon key is public by design (RLS protects the data). The same two
values go into Cloudflare Pages environment variables at deploy time.

## 7. Verify

```bash
supabase migration list        # both migrations show as applied (remote)
supabase functions list        # seb-check, student-join, student-submit
```

In the dashboard: Table Editor shows profiles/subjects/sections/
students/questions/exams/…; Storage shows private bucket
`faculty-files`; Authentication → Providers: enable Email + Google
(see docs/GOOGLE-LOGIN.md).

## Notes

- Free tier pauses after ~1 week of low activity; opening the dashboard
  or any API call wakes it. A tiny scheduled ping keeps it warm.
- `supabase db pull` / `supabase migration new <name>` are the way to
  add future changes; keep `schema.sql` in sync as reference only.
