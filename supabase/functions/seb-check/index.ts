// Edge Function: seb-check
// Verifies the request really comes from Safe Exam Browser (SEB) running
// our exam config, before a student is allowed to start.
//
// SEB sends on its requests:
//   X-SafeExamBrowser-RequestHash = SHA256(requestURL + browserExamKey)
// The Browser Exam Key (BEK) for the config is shown in SEB
// (Preferences → Security → Browser Exam Key). Store it ONLY as a server
// secret; a normal browser can spoof the SEB user agent, but it cannot
// produce this hash without the BEK.
//
// Deploy:  supabase functions deploy seb-check
// Secret:  supabase secrets set SEB_BROWSER_EXAM_KEY=<bek-from-seb>
// Client:  POST { url: "<exact URL of this function request>" }
//          The hashed URL must be the exact URL SEB requested (no fragment,
//          no extra query string), so the client passes its own request URL
//          and we additionally require it to match this function's URL path.
//
// TODO before production:
//  - Per-exam BEK: look the key up by exam/join token instead of one global
//    secret, so each faculty/exam config has its own key.
//  - Call the same check inside student-join (server-side, not just from the
//    page) so starting an attempt without SEB is impossible via the API.
//  - Restrict CORS to the exam site origin.

const corsHeaders = {
  'Access-Control-Allow-Origin': '*', // TODO: restrict to exam origin
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, x-safeexambrowser-requesthash',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') {
    return Response.json({ seb: false, error: 'Method not allowed' }, { status: 405, headers: corsHeaders });
  }

  const userAgent = req.headers.get('user-agent') ?? '';
  const sebUserAgent = /\bSEB\b|SafeExamBrowser/i.test(userAgent);
  const requestHash = req.headers.get('x-safeexambrowser-requesthash');
  const browserExamKey = Deno.env.get('SEB_BROWSER_EXAM_KEY');

  if (!browserExamKey) {
    // Fail closed: without the BEK secret we cannot prove this is SEB.
    return Response.json(
      { seb: false, configured: false, sebUserAgent, error: 'SEB_BROWSER_EXAM_KEY secret not set' },
      { status: 503, headers: corsHeaders },
    );
  }

  const body = await req.json().catch(() => ({}));
  // The URL SEB hashed is the exact URL of this request. Prefer the URL the
  // client says it called, but require it to be this function to avoid a
  // client replaying a hash captured for some other URL.
  const claimedUrl = typeof body?.url === 'string' ? body.url : req.url;
  let url: string;
  try {
    const parsed = new URL(claimedUrl);
    if (!parsed.pathname.endsWith('/seb-check')) throw new Error('unexpected url');
    url = claimedUrl.split('#')[0];
  } catch {
    return Response.json({ seb: false, error: 'Invalid url' }, { status: 400, headers: corsHeaders });
  }

  if (!requestHash) {
    return Response.json({ seb: false, configured: true, sebUserAgent }, { headers: corsHeaders });
  }

  const expected = await sha256Hex(url + browserExamKey);
  const seb = sebUserAgent && timingSafeEqual(expected, requestHash.trim().toLowerCase());
  return Response.json({ seb, configured: true, sebUserAgent }, { headers: corsHeaders });
});
