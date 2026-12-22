# Faculty Gmail login (Google OAuth via Supabase)

Free. Faculty click "Continue with Gmail"; Supabase Auth handles OAuth and
creates their isolated workspace profile on first sign-in.

## Setup (one time)
1. Google Cloud Console (console.cloud.google.com) → create project
   "ExamPortal" → APIs & Services → OAuth consent screen: External, app name
   ExamPortal, support email; add scope `email`, `profile`. Publish app
   (no Google verification needed for basic email/profile scopes).
2. Credentials → Create OAuth client ID → Web application.
   Authorised redirect URI: `https://<PROJECT_REF>.supabase.co/auth/v1/callback`
3. Supabase dashboard → Authentication → Providers → Google: enable, paste
   Client ID + Client Secret.
4. Supabase → Authentication → URL Configuration: Site URL = production site
   (e.g. `https://examportal.pages.dev`); add redirect URLs for production
   `/dashboard` and `http://localhost:5173/dashboard` for dev.
5. Frontend already calls `signInWithOAuth({ provider: 'google' })` from
   /login and redirects to /dashboard.

## Notes
- Restrict to college domain later if wanted: check email domain in a
  `profiles` trigger / RLS, or Google Workspace `hd` parameter.
- Email+password login stays as fallback for faculty without Gmail.
- Students never use this — they enter name + registration number in SEB.
