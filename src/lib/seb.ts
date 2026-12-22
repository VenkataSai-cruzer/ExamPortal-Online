// Safe Exam Browser (SEB) helpers for ExamPortal Online.
//
// SEB is the required lockdown for online exams (the Guard extension in
// extension/ is optional/legacy and is NOT required by the exam flow).
//
// How it fits together:
//  1. Faculty generates a .seb config (XML plist) whose startURL is the
//     exam join link, and shares the config file / a seb:// link.
//  2. Student installs SEB (free, safeexambrowser.org — Windows/macOS/iOS),
//     opens the config, and SEB launches locked straight into the exam.
//  3. SEB's user agent contains "SEB", and SEB sends the header
//     X-SafeExamBrowser-RequestHash = SHA256(requestURL + browserExamKey)
//     on its requests. The server (supabase/functions/seb-check) recomputes
//     the hash with the Browser Exam Key (BEK) kept as a server secret, so
//     a normal browser cannot fake being SEB just by spoofing a user agent.
//
// The BEK is shown by SEB itself (Preferences → Security → Browser Exam Key)
// for a given config; copy that value into the SEB_BROWSER_EXAM_KEY Edge
// Function secret. It must never ship in frontend code or in the .seb file
// students receive beyond what SEB itself embeds when it saves a config.

export interface SebConfigOptions {
  /** Exam join URL SEB opens on launch, e.g. https://exam.example/join/<token> */
  startUrl: string;
  /** URL SEB allows quitting to after submit (optional). */
  quitUrl?: string;
  /**
   * SHA-256 hex hash of the quit password (see hashQuitPassword).
   * Plain passwords are never written into the config.
   */
  hashedQuitPassword?: string;
  /** Allow the student to quit SEB at all (default true, password-gated if set). */
  allowQuit?: boolean;
  /** Allow reloading the exam page inside SEB (default false). */
  allowReload?: boolean;
  /**
   * Extra URL patterns SEB may load besides the start URL origin
   * (e.g. the Supabase project origin for API/realtime calls).
   * Plain host/URL substrings; converted to SEB URL-filter expressions.
   */
  allowedUrlPatterns?: string[];
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function bool(value: boolean): string {
  return value ? '<true/>' : '<false/>';
}

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** SEB stores the quit password as its SHA-256 hex hash. */
export function hashQuitPassword(password: string): Promise<string> {
  return sha256Hex(password);
}

/**
 * Generate a .seb config (XML plist) for an exam join URL.
 * Settings chosen for a locked exam: fullscreen kiosk view, no address bar,
 * no spell check, no printing, no screen capture (where the platform/SEB
 * version supports disabling it), URL filter on so only the exam origin
 * (plus explicitly allowed patterns) can load.
 */
export function generateSebConfigXml(options: SebConfigOptions): string {
  const start = new URL(options.startUrl);
  const allowed = [
    `${start.protocol}//${start.host}/*`,
    ...(options.allowedUrlPatterns ?? []),
  ];
  const urlFilterRules = allowed
    .map((pattern) => [
      '      <dict>',
      '        <key>action</key><integer>1</integer>', // 1 = allow
      '        <key>active</key><true/>',
      `        <key>expression</key><string>${escapeXml(pattern)}</string>`,
      '        <key>regex</key><false/>',
      '      </dict>',
    ].join('\n'))
    .join('\n');

  const entries: Array<[string, string]> = [
    ['startURL', `<string>${escapeXml(options.startUrl)}</string>`],
    // 1 = fullscreen kiosk view (0 would be a normal browser window)
    ['browserViewMode', '<integer>1</integer>'],
    ['allowQuit', bool(options.allowQuit ?? true)],
    ...(options.quitUrl
      ? [['quitURL', `<string>${escapeXml(options.quitUrl)}</string>`] as [string, string]]
      : []),
    ...(options.hashedQuitPassword
      ? [['hashedQuitPassword', `<string>${escapeXml(options.hashedQuitPassword)}</string>`] as [string, string]]
      : []),
    ['allowReload', bool(options.allowReload ?? false)],
    ['browserWindowAllowAddressBar', '<false/>'],
    ['allowSpellCheck', '<false/>'],
    ['enablePrint', '<false/>'],
    // Honoured where the SEB version/platform supports it; treat as
    // defence-in-depth, not a guarantee (a phone camera still works).
    ['allowScreenCapture', '<false/>'],
    // Ask SEB to send X-SafeExamBrowser-RequestHash so the server can
    // verify this really is SEB with our config (see seb-check function).
    ['sendBrowserExamKey', '<true/>'],
    ['urlFilterEnable', '<true/>'],
    ['urlFilterRules', `<array>\n${urlFilterRules}\n    </array>`],
    // No third-party applications are permitted to run alongside the exam.
    ['permittedProcesses', '<array/>'],
  ];

  const body = entries
    .map(([key, value]) => `    <key>${key}</key>\n    ${value}`)
    .join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">',
    '<plist version="1.0">',
    '  <dict>',
    body,
    '  </dict>',
    '</plist>',
    '',
  ].join('\n');
}

/** Convenience: hash the quit password (if any), then generate the XML. */
export async function buildSebConfig(
  options: Omit<SebConfigOptions, 'hashedQuitPassword'> & { quitPassword?: string },
): Promise<string> {
  const { quitPassword, ...rest } = options;
  return generateSebConfigXml({
    ...rest,
    hashedQuitPassword: quitPassword ? await hashQuitPassword(quitPassword) : undefined,
  });
}

/** Trigger a browser download of a .seb config file. */
export function downloadSebConfig(xml: string, filename = 'examportal-exam.seb'): void {
  const blob = new Blob([xml], { type: 'application/seb' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.seb') ? filename : `${filename}.seb`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * seb:// link for a hosted config file: opening it launches SEB with that
 * config. https config URLs become sebs:// (SEB fetches over TLS),
 * http becomes seb://. The config file itself must be hosted somewhere
 * students can fetch (e.g. Supabase Storage public/signed URL, Pages).
 */
export function sebLaunchUrl(configUrl: string): string {
  if (configUrl.startsWith('https://')) return `sebs://${configUrl.slice('https://'.length)}`;
  if (configUrl.startsWith('http://')) return `seb://${configUrl.slice('http://'.length)}`;
  return configUrl;
}

/** SEB's user agent contains "SEB" (e.g. "... SEB/3.x ..."). */
export function isSebUserAgent(userAgent: string = navigator.userAgent): boolean {
  return /\bSEB\b|SafeExamBrowser/i.test(userAgent);
}

export interface ParsedSebConfig {
  startUrl?: string;
  quitUrl?: string;
  allowQuit?: boolean;
  allowReload?: boolean;
  browserViewMode?: number;
  hasHashedQuitPassword: boolean;
  urlFilterEnable?: boolean;
}

/**
 * Lightweight reader for the flat key/value pairs we generate (and SEB
 * exports). Not a full plist parser — nested dicts/arrays are skipped.
 */
export function parseSebConfig(xml: string): ParsedSebConfig {
  const get = (key: string, tag: string): string | undefined => {
    const match = xml.match(new RegExp(`<key>${key}</key>\\s*<${tag}>([^<]*)</${tag}>`));
    return match?.[1]
      ?.replace(/&quot;/g, '"').replace(/&gt;/g, '>').replace(/&lt;/g, '<')
      .replace(/&amp;/g, '&');
  };
  const getBool = (key: string): boolean | undefined => {
    const match = xml.match(new RegExp(`<key>${key}</key>\\s*<(true|false)/>`));
    return match ? match[1] === 'true' : undefined;
  };
  const viewMode = get('browserViewMode', 'integer');
  return {
    startUrl: get('startURL', 'string'),
    quitUrl: get('quitURL', 'string'),
    allowQuit: getBool('allowQuit'),
    allowReload: getBool('allowReload'),
    browserViewMode: viewMode ? Number(viewMode) : undefined,
    hasHashedQuitPassword: Boolean(get('hashedQuitPassword', 'string')),
    urlFilterEnable: getBool('urlFilterEnable'),
  };
}

export function validateSebConfigXml(xml: string): { valid: boolean; errors: string[]; config: ParsedSebConfig } {
  const errors: string[] = [];
  if (!xml.includes('<plist')) errors.push('Not an XML plist (.seb) file');
  const config = parseSebConfig(xml);
  if (!config.startUrl) {
    errors.push('Missing startURL');
  } else {
    try {
      const url = new URL(config.startUrl);
      const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
      if (url.protocol !== 'https:' && !local) {
        errors.push('startURL should be https (http only for localhost testing)');
      }
    } catch {
      errors.push('startURL is not a valid URL');
    }
  }
  if (config.browserViewMode !== undefined && config.browserViewMode !== 1) {
    errors.push('browserViewMode is not fullscreen (1)');
  }
  return { valid: errors.length === 0, errors, config };
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/**
 * Server-side verification of SEB's request hash.
 *
 * SEB sends:  X-SafeExamBrowser-RequestHash = SHA256(url + browserExamKey)
 * where `url` is the exact request URL (no fragment) and browserExamKey is
 * the BEK for the exam config, kept as a server secret
 * (SEB_BROWSER_EXAM_KEY). Run this on the server only — the BEK must never
 * be in frontend code. Implemented with WebCrypto so the same code works in
 * Deno (Edge Functions), Node 20+ and browsers. The deployed copy lives in
 * supabase/functions/seb-check/index.ts.
 */
export async function verifySebRequestHash(input: {
  url: string;
  requestHash: string | null | undefined;
  browserExamKey: string;
}): Promise<boolean> {
  if (!input.requestHash || !input.browserExamKey) return false;
  const expected = await sha256Hex(input.url + input.browserExamKey);
  return timingSafeEqual(expected.toLowerCase(), input.requestHash.trim().toLowerCase());
}
