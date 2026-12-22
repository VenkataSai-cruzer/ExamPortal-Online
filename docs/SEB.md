# Safe Exam Browser (SEB) — ExamPortal Online lockdown

Decision (2026-12-22): online exams on personal laptops run locked inside
**Safe Exam Browser** instead of requiring a browser extension. SEB is free
and open-source (Windows / macOS / iOS, safeexambrowser.org), and unlike an
extension it controls the whole machine session: fullscreen kiosk, no other
apps/tabs, blocked shortcuts. The Guard extension in `../extension/` is kept
as optional/legacy; the exam flow does not require it.

## Flow

1. Faculty creates an exam and gets its secret join link
   (`https://<site>/join/<token>`).
2. Faculty generates the exam's `.seb` config (dashboard → *Safe Exam
   Browser config* → **Download SEB config**, or the join page offers the
   same download) and shares the file with the class — or hosts the file
   and shares a `seb://` / `sebs://` link that launches SEB with it.
3. Student installs SEB once (free), opens the config file/link. SEB
   launches locked, straight into the join page.
4. Join page checklist: SEB detected (user agent) → server verification
   (`seb-check`) → webcam test. Login is enabled only when SEB is verified.
   Opened in a normal browser, the page shows install instructions and the
   config download instead of the login form.
5. Exam runs inside SEB. Webcam snapshots (interval + on violation) and
   in-page flags (copy, right-click, shortcuts, blur) are recorded as
   evidence for faculty review — flags, not automatic punishment.
6. After submit, student quits SEB (quit URL / quit password if set).

## The .seb config

A `.seb` file is an XML plist. `src/lib/seb.ts` generates it
(`generateSebConfigXml` / `buildSebConfig` / `downloadSebConfig`) and can
parse/validate configs (`parseSebConfig`, `validateSebConfigXml`).
Settings we set:

| Key | Value | Why |
|---|---|---|
| `startURL` | exam join URL | SEB opens straight into the exam |
| `browserViewMode` | `1` | fullscreen kiosk view |
| `allowQuit` | `true` | student can leave after submit (gate with quit password) |
| `quitURL` | optional | page SEB allows quitting to |
| `hashedQuitPassword` | SHA-256 hex | quit needs the faculty password; plain password never stored |
| `allowReload` | `false` | no refreshing away mid-exam |
| `browserWindowAllowAddressBar` | `false` | no typing another address |
| `allowSpellCheck` | `false` | no spell-check assistance |
| `enablePrint` | `false` | no printing questions |
| `allowScreenCapture` | `false` | where the SEB version/platform supports disabling it |
| `sendBrowserExamKey` | `true` | SEB sends the request-hash header (below) |
| `urlFilterEnable` + `urlFilterRules` | exam origin + `*.supabase.co` | only exam/API URLs may load |
| `permittedProcesses` | empty | no third-party apps alongside |

Faculty can also open a generated config in SEB's own preferences to tweak
settings and re-save it. If settings change, the Browser Exam Key changes
too — update the server secret (below) to match.

## Proving it is really SEB (Browser Exam Key)

A user-agent check alone is fakeable. SEB therefore sends, on its requests:

```
X-SafeExamBrowser-RequestHash = SHA256(requestURL + browserExamKey)
```

The Browser Exam Key (BEK) belongs to the exam config; SEB shows it under
Preferences → Security → Browser Exam Key. Setup:

1. Open the exam config in SEB once, copy the BEK.
2. Store it only as a server secret:
   `supabase secrets set SEB_BROWSER_EXAM_KEY=<bek>`
3. Deploy the checker: `supabase functions deploy seb-check`

`supabase/functions/seb-check` recomputes `SHA256(url + BEK)` for the exact
request URL and compares in constant time, returning `{ seb: true/false }`.
The join page calls it on load and again immediately before joining
(`src/lib/sebCheck.ts` — note it calls the function URL directly, because
SEB hashes the exact URL it requested). The check fails closed: no BEK
secret configured → `seb: false`.

Known stub limits (TODOs in the function): one global BEK instead of
per-exam keys, CORS open, and `student-join` must repeat the check
server-side so the API cannot be called without SEB.

## Honest limits

- **No Android/Linux SEB.** Windows, macOS and iOS/iPad only. Students on
  other platforms need a lab PC or an exception policy.
- **Webcam is ours, not SEB's.** SEB does not proctor; the exam page takes
  snapshots via `getUserMedia` inside SEB (allow camera when prompted).
  Snapshot upload/storage quota wiring is still to build.
- **Phone/second device still possible.** SEB locks the laptop; it cannot
  see a phone beside it. Webcam snapshots + flags + shuffled questions +
  faculty review are the countermeasures, same as Mettl/Proctorio.
- **Install friction.** First exam needs a one-time SEB install; share the
  config and instructions before exam day, and run a practice exam.
- Config files are not secret — anyone can read the join URL inside. The
  join link stays secret/expiring/revocable, and roll number + password
  still gate the attempt.

## Pilot test steps (Windows laptop)

1. Install SEB from safeexambrowser.org.
2. `npm run dev` in this folder; open `http://localhost:5173/exam-demo`
   in Chrome — checklist shows **SEB ❌** with install guidance.
3. Click **Download SEB config for this demo**, open the `.seb` file.
   SEB should launch fullscreen into the demo; checklist shows **SEB ✅**.
4. Start the demo: allow webcam; try Alt+Tab, Windows key, copy,
   right-click, PrintScreen, opening another app — SEB should block or
   the violation log should record it; snapshots counter increases.
5. End the demo and quit SEB (quit password if the config set one).
6. For the server check: create the Supabase project, set
   `SEB_BROWSER_EXAM_KEY` from SEB's Security preferences for your config,
   deploy `seb-check`, open a join link inside SEB — checklist should show
   **SEB server verification ✅**; the same link in Chrome must not enable
   login.
