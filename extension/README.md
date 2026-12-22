# ExamPortal Guard — browser extension (optional / legacy)

> **Not required.** Online exams now lock down with Safe Exam Browser
> (see ../docs/SEB.md), which controls the whole laptop session and is
> free with no store fee. This extension is kept as an optional/legacy
> alternative for browser-only practice exams; the exam flow does not
> check for it.

Chrome/Edge Manifest V3 extension that locks the browser to the exam tab
during an ExamPortal Online exam.

## What it does while an exam session is active

- Single exam tab/window: new tabs and windows are closed, switching away
  refocuses the exam; other tabs in the exam window are closed at start
- Downloads cancelled
- Exam tab cannot navigate to another site
- Copy / cut / paste / right-click / text selection / drag blocked in-page
- Shortcuts blocked: Ctrl+C/V/X/U/S/P/A, Ctrl+Shift+I/J/C, F12, F11, F5
- PrintScreen key detected and reported; clipboard cleared where permitted
- Fullscreen exit, browser focus loss (Alt+Tab to another app) reported
- Every violation is sent to the exam page, which forwards it to the server
  as evidence for teacher review (flags, not automatic punishment)

## Honest limits — what it cannot do

- Cannot block other applications, OS screenshot tools (Snipping Tool,
  Win+Shift+S), or the Windows key / Ctrl+Alt+Del
- Cannot see a phone, second laptop, or another person in the room
  (webcam snapshots cover part of this)
- Esc exits fullscreen at browser level; Guard detects and reports it
  instantly, it cannot prevent it
- A determined student can disable/remove the extension or use another
  browser — the exam page refuses to start without Guard responding, and
  mid-exam removal shows up as heartbeat/violation evidence
- "Extension present" is a client claim (postMessage can be imitated);
  treat it as one layer, with webcam snapshots + flags + teacher review

## Permissions (minimal, justified)

| Permission | Why |
|---|---|
| `tabs` | Identify/close/refocus tabs, detect navigation away |
| `downloads` | Cancel downloads during the exam |
| `storage` | Keep session state in `chrome.storage.session` (cleared on browser close) |
| host permissions (exam origins only) | Run the content script only on ExamPortal pages: `localhost`, `127.0.0.1`, `*.pages.dev`. **Change to the production domain before publishing** — narrower is better for store review |

No `scripting`, no `<all_urls>`, no webRequest interception.

## Page protocol

See the header comment in `content.js`: `GUARD_PING/PONG` handshake with
version, `GUARD_ACTIVATE` (server session token ≥16 chars; only a
fingerprint is stored), `GUARD_DEACTIVATE`, `GUARD_VIOLATION` events.
Web implementation: `src/lib/examSecurity.ts`.

## Install for college pilot (developer mode, free)

1. Chrome/Edge → `chrome://extensions` (Edge: `edge://extensions`)
2. Enable **Developer mode**
3. **Load unpacked** → select this `extension/` folder
4. Open the exam site → `/exam-demo` (checklist now reports SEB, not Guard)

## Publishing later

- Chrome Web Store: one-time US$5 developer registration, review of
  permissions/privacy policy (webcam + monitoring = expect questions;
  declare data use honestly). Edge Add-ons: free registration.
- Before submitting: replace `*.pages.dev` host permissions with the real
  exam domain, add privacy policy URL, screenshots, and a support email.
- Managed college PCs can force-install via group policy / Chrome managed
  policy (`ExtensionInstallForcelist`) once published.
