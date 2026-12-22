# Edge Functions — student flow (service role)

Students have no Supabase account and no table access (RLS denies anon).
All student actions run in these Deno Edge Functions with the service-role
key. `questions.correct_option` is read only inside `student-submit`
scoring; it is never returned to a student device.

Shared code: `supabase/functions/_shared/mod.ts` (CORS, admin client,
attempt-token HMAC, SEB verify, payload builder, scoring).

## Contract

| Function | Request | Response | Errors |
|---|---|---|---|
| `seb-check` | `POST {url}` | `{seb, configured, sebUserAgent}` | 503 if BEK secret unset |
| `student-join` | `POST {token, fullName, registrationNumber, requestUrl?}` | `StudentExamPayload` + `attemptToken`, `remainingSeconds`, `resumed` | 400 bad input · 403 bad/expired/revoked link, unpublished exam, SEB fail · 409 already submitted / time over / no questions · 503 SEB not configured |
| `student-submit` `get` | `{action, attemptId, attemptToken}` | `StudentExamPayload`, or submit receipt if finished/expired | 401 bad token |
| `student-submit` `autosave` | `{answers:{qid:'A'..'D'\|null}}` | `{saved:true, remainingSeconds}` | 400 invalid option/question · 409 submitted · 410 expired (auto-submits) |
| `student-submit` `event` | `{event:{type, detail?}}` | `{recorded:true}` | 400 unknown type / detail > 2 KB |
| `student-submit` `snapshot` | `{imageBase64, reason}` | `{stored:true, path}` | 400 not JPEG · 413 > 512 KB · 507 faculty quota full |
| `student-submit` `submit` | `{answers?}` | `{submitted:true, status, submittedAt, score?, maxScore?, percentage?, passed?}` | idempotent; score fields only if results visible |

Types: `src/types.ts` (`StudentExamPayload`, `StudentQuestion`).

## Security checks

- **Join link**: only SHA-256 hash stored; expiry + revoked checked;
  exam must be `published`; one generic 403 (no oracle for which check failed).
- **SEB**: if `exams.seb_required`, `X-SafeExamBrowser-RequestHash` must
  equal `SHA256(requestURL + SEB_BROWSER_EXAM_KEY)` and UA must be SEB.
  Fail-closed when the secret is unset. Client passes `requestUrl` (the
  exact function URL it called); server requires it to end with the
  function name so hashes cannot be replayed across endpoints.
- **Identity**: name + registration number; attempt unique per
  (exam, registration number). Rejoin resumes (timer keeps running),
  submitted → 409, name mismatch → `identity_name_mismatch` event.
- **Attempt token**: HMAC-SHA256 (`ATTEMPT_TOKEN_SECRET`, ≥ 32 chars),
  claims attempt/exam/faculty, expires 1 h after exam expiry. Every
  `student-submit` action verifies it; token for another attempt → 401.
- **Answers**: question must belong to the attempt's `question_order`;
  option must be A–D or null (clear). Autosave after expiry auto-submits.
- **Scoring**: server-side; correct `+marks`, wrong `−negative_marking`,
  skipped 0, total floored at 0; `percentage`, `passed` at `PASS_PERCENT`
  (default 40). Final answers accepted up to 2 min past expiry, then the
  attempt finalizes as `auto_submitted` from autosaved answers.
  Concurrent/duplicate submits are idempotent (conditional update).
- **Results visibility**: score returned only when `immediate`, or
  `manual` + `results_published`. `hidden` never returns score.
- **Snapshots**: JPEG magic-byte check, 512 KB cap, stored at
  `faculty-files/<faculty_id>/snapshots/<attempt_id>/<ts>-<reason>.jpg`,
  per-faculty quota checked via `faculty_storage_usage` before upload,
  `webcam_snapshot` event recorded.
- **Events**: type whitelist, detail size cap.
- **CORS**: set `ALLOWED_ORIGINS` to the site origin(s) in production.
  Unset allows any origin (local dev); security does not rely on CORS.

Known limits: one global BEK (per-exam BEK is a later step); no rate
limiting in-function (Supabase platform limits apply; add Turnstile/
gateway limits before public scale); join token is bearer — anyone with
the link + a registration number can attempt as that student, which is
why SEB + webcam snapshots + faculty review matter.

## Secrets

```bash
supabase secrets set ATTEMPT_TOKEN_SECRET="$(openssl rand -hex 32)"
supabase secrets set SEB_BROWSER_EXAM_KEY=<bek-from-seb-preferences>
supabase secrets set ALLOWED_ORIGINS=https://<your-site>.pages.dev
supabase secrets set PASS_PERCENT=40   # optional
# SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are auto-injected.
# Never put the service-role key or these secrets in the frontend.
```

## Deploy

```bash
supabase link --project-ref <project-ref>
supabase functions deploy seb-check student-join student-submit
```

Prerequisites: `supabase/schema.sql` applied (includes
`attempts.percentage` / `attempts.passed`), private Storage bucket
`faculty-files` created. Smoke test: publish a practice exam, create a
join link, open it in SEB, join, autosave, snapshot, submit; repeat join
with same registration number (expect 409 after submit).
