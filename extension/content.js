// ExamPortal Guard — content script on the exam origin.
//
// Page <-> extension protocol (window.postMessage, same origin only):
//   page -> { source:'examportal-page', type:'GUARD_PING', nonce }
//   ext  -> { source:'examportal-guard', type:'GUARD_PONG', nonce, version }
//   page -> { source:'examportal-page', type:'GUARD_ACTIVATE', nonce, sessionToken, examTitle }
//   ext  -> { source:'examportal-guard', type:'GUARD_ACTIVATED', nonce, ok, version?, error? }
//   page -> { source:'examportal-page', type:'GUARD_DEACTIVATE', nonce }
//   ext  -> { source:'examportal-guard', type:'GUARD_DEACTIVATED', nonce, ok }
//   ext  -> { source:'examportal-guard', type:'GUARD_VIOLATION', violation:{type,detail,at,source} }
//
// Note: a page can imitate postMessage traffic, so the server must treat
// "extension present" as a client claim, not cryptographic proof. The real
// enforcement (tab/window/download control) happens in background.js and
// cannot be faked by the page.

(function () {
  const VERSION = '0.1.0';
  let active = false;

  function toPage(type, payload) {
    window.postMessage({ source: 'examportal-guard', type, ...(payload || {}) }, window.location.origin);
  }

  window.addEventListener('message', (event) => {
    if (event.source !== window || event.origin !== window.location.origin) return;
    const msg = event.data;
    if (!msg || msg.source !== 'examportal-page') return;

    if (msg.type === 'GUARD_PING') {
      toPage('GUARD_PONG', { nonce: msg.nonce, version: VERSION });
    } else if (msg.type === 'GUARD_ACTIVATE') {
      chrome.runtime.sendMessage(
        { type: 'EXAM_ACTIVATE', sessionToken: msg.sessionToken, examTitle: msg.examTitle },
        (res) => {
          active = Boolean(res && res.ok);
          toPage('GUARD_ACTIVATED', { nonce: msg.nonce, ok: active, version: VERSION, error: res && res.error });
        },
      );
    } else if (msg.type === 'GUARD_DEACTIVATE') {
      chrome.runtime.sendMessage({ type: 'EXAM_DEACTIVATE' }, () => {
        active = false;
        toPage('GUARD_DEACTIVATED', { nonce: msg.nonce, ok: true });
      });
    }
  });

  // Violations detected by the background worker.
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type === 'GUARD_VIOLATION') toPage('GUARD_VIOLATION', { violation: msg.violation });
  });

  // If the exam page reloads mid-exam, restore the active flag.
  chrome.runtime.sendMessage({ type: 'GET_STATUS' }, (res) => {
    if (res && res.active && res.isExamTab) active = true;
  });

  function violation(type, detail) {
    toPage('GUARD_VIOLATION', {
      violation: { type, detail: detail || '', at: new Date().toISOString(), source: 'extension' },
    });
  }

  // --- in-page blocking (only while a session is active) -------------------
  for (const evt of ['copy', 'cut', 'paste', 'contextmenu', 'selectstart', 'dragstart']) {
    document.addEventListener(evt, (e) => {
      if (!active) return;
      e.preventDefault();
      e.stopPropagation();
      violation(evt + '_blocked', '');
    }, true);
  }

  document.addEventListener('keydown', (e) => {
    if (!active) return;
    const key = (e.key || '').toLowerCase();
    const blockedCombo = (e.ctrlKey || e.metaKey) && ['c', 'v', 'x', 'u', 's', 'p', 'a'].includes(key);
    const blockedKey = ['f12', 'f11', 'f5'].includes(key)
      || ((e.ctrlKey || e.metaKey) && e.shiftKey && ['i', 'j', 'c'].includes(key));
    if (blockedCombo || blockedKey) {
      e.preventDefault();
      e.stopPropagation();
      violation('shortcut_blocked', (e.ctrlKey || e.metaKey ? 'Ctrl+' : '') + (e.shiftKey ? 'Shift+' : '') + e.key);
    }
  }, true);

  document.addEventListener('keyup', (e) => {
    if (!active) return;
    // PrintScreen capture itself is OS-level and already happened; this is
    // evidence, and the clipboard image is cleared where permitted.
    if (e.key === 'PrintScreen') {
      violation('screenshot_key', 'PrintScreen');
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText('').catch(() => {});
      }
    }
  }, true);

  document.addEventListener('fullscreenchange', () => {
    if (active && !document.fullscreenElement) violation('fullscreen_exit', '');
  });
})();
