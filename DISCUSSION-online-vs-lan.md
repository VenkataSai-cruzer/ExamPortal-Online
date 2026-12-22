# Phase B discussion: Online mode vs LAN mode

Status: DISCUSSION ONLY — no code until Venkata decides. Separate folder so the
working ExamPortal repo stays untouched.

## The real question first
Where will online students sit?
- (a) Home / anywhere (hostel, other city) — true remote exam
- (b) Own laptop in classroom/lab — BYOD, teacher physically present
- (c) Both

This decides security needs more than any technology choice.

## LAN mode (current, proven)
- Server on teacher PC, students on lab PCs, Electron kiosk lockdown
- Works with zero internet; data never leaves college
- Strongest lockdown: fullscreen kiosk, always-on-top, agent supervision, CCTV
- Teacher physically present; identity = seat + roll number
- Weakness: only works in that lab, on those PCs

## Online mode (shared link, any laptop, browser)
- Student opens link, logs in, exam in browser fullscreen
- Works anywhere; no lab needed; scales beyond one room
- Browser CANNOT lock like Electron: student can Alt+Tab, open phone/ChatGPT
  beside laptop, screenshot, use second device. No website can prevent this.
- Security = detection layers: secret expiring link, roll+password, one
  session, fullscreen/tab/blur/copy flags, one-by-one shuffled questions,
  server timer/scoring, answer key never on device, optional webcam
- Needs hosting: tunnel from teacher laptop (free, laptop must stay on),
  cloud VPS (~Rs400-800/mo), or college public IP (IT approval)

## Honest comparison
| | LAN | Online |
|---|---|---|
| Lockdown | Strong (kiosk) | Detection only |
| Internet needed | No | Yes, both sides |
| Data location | College PC | Teacher PC (tunnel) or cloud |
| Reach | One lab | Anywhere |
| Cheating risk | Low | Higher; flags+review |
| Cost | 0 | 0 tunnel / VPS rent |
| Best for | Mid/end exams, official | Practice, quizzes, makeup, remote |

## Recommendation: hybrid, one product, two modes
Teacher chooses per exam: "Lab (LAN kiosk)" or "Online (shared link)".
Same questions, results, certificates, live monitoring grid for both.
LAN stays the trusted mode for real exams; online adds reach for
practice/quizzes/remote. This is how real companies do it
(TCS iON lab vs Mettl/Proctorio remote).

## Hosting options for online
A. Tunnel (Cloudflare Tunnel from teacher laptop) — free, data in college,
   laptop+internet must stay up during exam. Start here.
B. Cloud VPS — always online, proper domain/HTTPS, monthly rent, data on cloud.
C. College server public IP — free if IT cooperates, slow approval.

## Open decisions (Venkata)
1. Online students: home anywhere, own laptop in class, or both?
2. Hosting A / B / C?
3. Webcam proctoring: phase 2 or skip?
4. Domain: free github.io or buy later?

## Venkata decision 2026-12-22: online fully separate from LAN, incl DB, free tier
- Separate online product/folder; LAN ExamPortal untouched.
- Every faculty account gets own isolated storage, professional multi-tenant style.
- Small scale, must stay on free tier.

### How real companies do per-account storage (small scale)
NOT one database per faculty. One shared database, every row tagged
faculty_id (tenant), isolation enforced by Row Level Security / API checks,
per-faculty file folder + quota (e.g. 50 MB), usage shown in account page.
Separate DB per tenant is enterprise/paid territory.

### Free-tier stack options (checked Dec 2026)
A. Supabase + Cloudflare Pages/Vercel frontend
   Postgres 500MB, Auth 50k MAU, Storage 1GB, Realtime 200 concurrent,
   5GB egress. RLS = professional tenant isolation built in.
   Catch: pauses after 1 week inactivity (keep-alive ping solves), no backups.
B. Cloudflare Workers + D1 + R2 + Pages
   100k req/day, D1 SQLite 5GB, R2 10GB files, never pauses/sleeps.
   Catch: backend rewrite for Workers (no Express/Socket.IO), 10ms CPU/req.
C. Render free + Neon Postgres (reuse Express code)
   Catch: web service sleeps after 15 min, ~1 min wake — bad at exam start;
   Render free DB expires 30 days (use Neon instead).

### Recommendation
A (Supabase) for professional structure + fastest build: auth, RLS tenant
isolation, storage buckets per faculty, realtime live grid.
B if never-pause matters more than build speed.
Capacity check (small scale): 500MB DB = lakhs of question/answer rows;
1GB storage with 50MB/faculty quota = 20 faculty; text exams use tiny egress.

## Venkata 2026-12-22: online security requirements
Webcam access, no Esc exit, fullscreen, no tab changes, no screenshot,
no text copy, no other movements; dedicated browser extension if needed.

### What web page alone can/cannot do
CAN: require fullscreen (request; Esc exit is browser/OS reserved, cannot be
blocked by page — but exit is detected instantly -> flag/pause/auto-submit
policy), detect tab switch/blur, block copy/cut/right-click/selection/
shortcuts in page, detect PrintScreen keyup (after capture), webcam via
getUserMedia with periodic snapshots + client-side face presence check.
CANNOT: block OS screenshot tools, Alt+Tab to other apps, second device,
phone, ChatGPT on phone. Detection + evidence + teacher review.

### Extension (Proctorio model)
CAN add: block/close other tabs & windows in that browser, block downloads,
clear clipboard, detect devtools, enforce single window, block known AI sites.
CANNOT: block other apps, OS screenshot, phone/second device.
Costs: Chrome/Edge only, install friction, scary permissions, Web Store
review, maintenance. Students resist; colleges must mandate it.

### Recommendation
Phase 1 web-only: fullscreen required + exit=flag, tab/blur/copy/right-click
flags, webcam snapshots (e.g. every 30s + on flag, stored in faculty folder,
quota-aware), face-not-visible flag, one session, shuffled questions.
Phase 2 optional extension for high-stakes exams only.
Webcam live stream for all students burns free-tier bandwidth/storage;
snapshots + on-flag clips are the free-tier-friendly professional pattern.

## Decision 2026-12-22 (later): SEB instead of extension
Venkata chose Safe Exam Browser as the online lockdown for personal laptops
(free, stronger than an extension, no store fee). Extension kept optional/
legacy. Implemented: src/lib/seb.ts config generation, seb-check Edge
Function (Browser Exam Key hash), join/demo checklists require SEB,
docs/SEB.md. Webcam snapshots + in-page flags remain.
