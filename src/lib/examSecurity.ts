// Web-side exam security for ExamPortal Online.
//
// Lockdown is Safe Exam Browser (see docs/SEB.md) — the exam flow requires
// SEB, verified server-side. This module is the in-page layer inside SEB:
//  1. Fullscreen requirement with exit detection (Esc cannot be blocked
//     by a page; inside SEB the kiosk window is the real lockdown)
//  2. Tab/blur/copy/right-click/shortcut violation detection
//  3. Webcam snapshots (interval + on violation) handed to an upload callback
// The Guard extension handshake below is optional/legacy (extension/) and
// is not required or used by the exam flow.
// Violations are evidence for teacher review, not automatic punishment.

export interface Violation {
  type: string;
  detail: string;
  at: string;
  source: 'web' | 'extension';
}

export type ViolationHandler = (v: Violation) => void;

function nonce(): string {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

// --- extension handshake ----------------------------------------------------

export function detectExtension(timeoutMs = 1500): Promise<{ installed: boolean; version?: string }> {
  return new Promise((resolve) => {
    const n = nonce();
    const timer = window.setTimeout(() => {
      window.removeEventListener('message', onMsg);
      resolve({ installed: false });
    }, timeoutMs);
    function onMsg(event: MessageEvent) {
      const msg = event.data;
      if (event.origin !== window.location.origin) return;
      if (msg && msg.source === 'examportal-guard' && msg.type === 'GUARD_PONG' && msg.nonce === n) {
        window.clearTimeout(timer);
        window.removeEventListener('message', onMsg);
        resolve({ installed: true, version: msg.version });
      }
    }
    window.addEventListener('message', onMsg);
    window.postMessage({ source: 'examportal-page', type: 'GUARD_PING', nonce: n }, window.location.origin);
  });
}

export function activateExtension(sessionToken: string, examTitle: string, timeoutMs = 3000): Promise<boolean> {
  return new Promise((resolve) => {
    const n = nonce();
    const timer = window.setTimeout(() => {
      window.removeEventListener('message', onMsg);
      resolve(false);
    }, timeoutMs);
    function onMsg(event: MessageEvent) {
      const msg = event.data;
      if (event.origin !== window.location.origin) return;
      if (msg && msg.source === 'examportal-guard' && msg.type === 'GUARD_ACTIVATED' && msg.nonce === n) {
        window.clearTimeout(timer);
        window.removeEventListener('message', onMsg);
        resolve(Boolean(msg.ok));
      }
    }
    window.addEventListener('message', onMsg);
    window.postMessage(
      { source: 'examportal-page', type: 'GUARD_ACTIVATE', nonce: n, sessionToken, examTitle },
      window.location.origin,
    );
  });
}

export function deactivateExtension(): void {
  window.postMessage(
    { source: 'examportal-page', type: 'GUARD_DEACTIVATE', nonce: nonce() },
    window.location.origin,
  );
}

// --- violation monitoring ---------------------------------------------------

export interface ExamSecurityOptions {
  onViolation: ViolationHandler;
  /** Called with a JPEG blob for interval + on-violation webcam snapshots. */
  onSnapshot?: (blob: Blob, reason: 'interval' | 'violation' | 'start') => void;
  snapshotIntervalMs?: number; // default 30s
}

export class ExamSecurity {
  private opts: ExamSecurityOptions;
  private stream: MediaStream | null = null;
  private video: HTMLVideoElement | null = null;
  private snapshotTimer: number | null = null;
  private disposers: Array<() => void> = [];
  private lastSnapshotAt = 0;

  constructor(opts: ExamSecurityOptions) {
    this.opts = opts;
  }

  private emit(type: string, detail = '') {
    const v: Violation = { type, detail, at: new Date().toISOString(), source: 'web' };
    this.opts.onViolation(v);
    // Snapshot on violation, throttled so a burst does not flood storage.
    if (Date.now() - this.lastSnapshotAt > 5000) void this.snapshot('violation');
  }

  private listen<K extends keyof DocumentEventMap>(
    target: Document | Window,
    type: string,
    handler: (e: Event) => void,
  ) {
    target.addEventListener(type, handler, true);
    this.disposers.push(() => target.removeEventListener(type, handler, true));
  }

  /** Start detection listeners (call when the exam starts). */
  startMonitoring() {
    this.listen(document, 'visibilitychange', () => {
      if (document.hidden) this.emit('tab_hidden');
    });
    this.listen(window, 'blur', () => this.emit('window_blur'));
    this.listen(document, 'fullscreenchange', () => {
      if (!document.fullscreenElement) this.emit('fullscreen_exit');
    });
    for (const evt of ['copy', 'cut', 'paste', 'contextmenu', 'selectstart', 'dragstart']) {
      this.listen(document, evt, (e) => {
        e.preventDefault();
        this.emit(evt + '_blocked');
      });
    }
    this.listen(document, 'keydown', (e) => {
      const ev = e as KeyboardEvent;
      const key = (ev.key || '').toLowerCase();
      const combo = (ev.ctrlKey || ev.metaKey) && ['c', 'v', 'x', 'u', 's', 'p', 'a'].includes(key);
      const fnKey = ['f12', 'f11', 'f5'].includes(key)
        || ((ev.ctrlKey || ev.metaKey) && ev.shiftKey && ['i', 'j', 'c'].includes(key));
      if (combo || fnKey) {
        ev.preventDefault();
        this.emit('shortcut_blocked', ev.key);
      }
    });
    this.listen(document, 'keyup', (e) => {
      if ((e as KeyboardEvent).key === 'PrintScreen') this.emit('screenshot_key', 'PrintScreen');
    });
    // Extension-reported violations arrive via postMessage.
    const onMsg = (event: MessageEvent) => {
      const msg = event.data;
      if (event.origin !== window.location.origin) return;
      if (msg && msg.source === 'examportal-guard' && msg.type === 'GUARD_VIOLATION' && msg.violation) {
        this.opts.onViolation({ ...msg.violation, source: 'extension' });
        if (Date.now() - this.lastSnapshotAt > 5000) void this.snapshot('violation');
      }
    };
    window.addEventListener('message', onMsg);
    this.disposers.push(() => window.removeEventListener('message', onMsg));
  }

  async requestFullscreen(): Promise<boolean> {
    try {
      await document.documentElement.requestFullscreen();
      return Boolean(document.fullscreenElement);
    } catch {
      return false;
    }
  }

  get isFullscreen(): boolean {
    return Boolean(document.fullscreenElement);
  }

  // --- webcam ---------------------------------------------------------------

  async startWebcam(): Promise<boolean> {
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
        audio: false,
      });
      this.video = document.createElement('video');
      this.video.srcObject = this.stream;
      this.video.muted = true;
      await this.video.play();
      void this.snapshot('start');
      const interval = this.opts.snapshotIntervalMs ?? 30000;
      this.snapshotTimer = window.setInterval(() => void this.snapshot('interval'), interval);
      return true;
    } catch {
      return false;
    }
  }

  get webcamStream(): MediaStream | null {
    return this.stream;
  }

  async snapshot(reason: 'interval' | 'violation' | 'start'): Promise<void> {
    if (!this.video || !this.opts.onSnapshot) return;
    const w = this.video.videoWidth || 640;
    const h = this.video.videoHeight || 480;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(this.video, 0, 0, w, h);
    this.lastSnapshotAt = Date.now();
    canvas.toBlob((blob) => {
      if (blob) this.opts.onSnapshot?.(blob, reason);
    }, 'image/jpeg', 0.7);
  }

  stop() {
    this.disposers.forEach((d) => d());
    this.disposers = [];
    if (this.snapshotTimer) window.clearInterval(this.snapshotTimer);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.video = null;
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  }
}
