// Client call to the seb-check Edge Function.
//
// SEB hashes the exact request URL, so we must call the function URL
// directly (not via supabase.functions.invoke, which would hide the exact
// URL) and tell the server which URL we called. SEB attaches
// X-SafeExamBrowser-RequestHash to the request automatically; a normal
// browser simply won't have that header and the server answers seb:false.

export interface SebCheckResult {
  seb: boolean;
  configured?: boolean;
  sebUserAgent?: boolean;
  error?: string;
}

export async function checkSebWithServer(): Promise<SebCheckResult> {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  if (!supabaseUrl || !anonKey) {
    return { seb: false, configured: false, error: 'Supabase not configured' };
  }
  const url = `${supabaseUrl.replace(/\/$/, '')}/functions/v1/seb-check`;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
      },
      body: JSON.stringify({ url }),
    });
    const data = (await res.json().catch(() => ({}))) as SebCheckResult;
    return { ...data, seb: Boolean(data.seb) };
  } catch {
    return { seb: false, error: 'Could not reach seb-check' };
  }
}
