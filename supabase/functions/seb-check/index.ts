// Edge Function: seb-check
// Verifies the request really comes from Safe Exam Browser (SEB) running
// our exam config, before a student is allowed to start. The same check
// runs again inside student-join, so bypassing this page check gains
// nothing.
//
// SEB sends: X-SafeExamBrowser-RequestHash = SHA256(requestURL + BEK).
// The Browser Exam Key (BEK) is shown in SEB Preferences → Security.
// Store it ONLY as a server secret; a normal browser can spoof the SEB
// user agent but cannot produce this hash without the BEK.
//
// POST {url: "<exact URL of this function request>"} -> {seb, configured}
// Deploy: supabase functions deploy seb-check
// Secret: supabase secrets set SEB_BROWSER_EXAM_KEY=<bek-from-seb>
import { json, preflight, verifySeb } from '../_shared/mod.ts';

Deno.serve(async (req) => {
  const early = preflight(req);
  if (early) return early;
  const body = await req.json().catch(() => ({}));
  const result = await verifySeb(req, 'seb-check', body?.url);
  return json(req, result, result.configured ? 200 : 503);
});
