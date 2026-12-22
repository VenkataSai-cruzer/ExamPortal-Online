// ExamPortal Guard — background service worker (Manifest V3).
//
// Enforcement model: the exam page asks the content script to activate a
// session (with the server-issued session token). While active, this worker
// keeps the student in the single exam tab/window, cancels downloads, and
// reports every violation back to the exam page, which forwards it to the
// server as evidence for teacher review. It cannot control other apps, OS
// screenshot tools, or a phone — see README.md.

const STATE_KEY = 'guardSession';

async function getSession() {
  const data = await chrome.storage.session.get(STATE_KEY);
  return data[STATE_KEY] || null;
}

async function setSession(session) {
  if (session) await chrome.storage.session.set({ [STATE_KEY]: session });
  else await chrome.storage.session.remove(STATE_KEY);
}

async function reportViolation(session, type, detail) {
  if (!session) return;
  const violation = { type, detail: detail || '', at: new Date().toISOString(), source: 'extension' };
  try {
    await chrome.tabs.sendMessage(session.examTabId, { type: 'GUARD_VIOLATION', violation });
  } catch (_) {
    // Exam tab gone; session cleanup happens in tabs.onRemoved.
  }
}

async function refocusExam(session) {
  try {
    await chrome.windows.update(session.examWindowId, { focused: true, state: 'fullscreen' });
    await chrome.tabs.update(session.examTabId, { active: true });
  } catch (_) { /* window may already be fullscreen/closed */ }
}

// --- session lifecycle -----------------------------------------------------

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    if (msg.type === 'EXAM_ACTIVATE') {
      if (!sender.tab) return sendResponse({ ok: false, error: 'no tab' });
      if (!msg.sessionToken || String(msg.sessionToken).length < 16) {
        return sendResponse({ ok: false, error: 'invalid session token' });
      }
      const session = {
        examTabId: sender.tab.id,
        examWindowId: sender.tab.windowId,
        examUrl: sender.tab.url,
        examOrigin: new URL(sender.tab.url).origin,
        examTitle: msg.examTitle || 'Exam',
        // Only a fingerprint is kept, never the raw token.
        tokenFingerprint: String(msg.sessionToken).slice(0, 8),
        startedAt: new Date().toISOString(),
      };
      await setSession(session);
      // Close every other tab in the exam window and every other window's tabs
      // is too destructive; instead close other tabs in this window and rely
      // on onCreated/onActivated to stop the rest during the exam.
      const tabs = await chrome.tabs.query({ windowId: session.examWindowId });
      for (const t of tabs) {
        if (t.id !== session.examTabId) chrome.tabs.remove(t.id).catch(() => {});
      }
      await refocusExam(session);
      return sendResponse({ ok: true, version: chrome.runtime.getManifest().version });
    }

    if (msg.type === 'EXAM_DEACTIVATE') {
      const session = await getSession();
      if (session && sender.tab && sender.tab.id === session.examTabId) {
        await setSession(null);
        try { await chrome.windows.update(session.examWindowId, { state: 'maximized' }); } catch (_) {}
      }
      return sendResponse({ ok: true });
    }

    if (msg.type === 'GET_STATUS') {
      const session = await getSession();
      return sendResponse({
        ok: true,
        version: chrome.runtime.getManifest().version,
        active: Boolean(session),
        examTitle: session ? session.examTitle : null,
        startedAt: session ? session.startedAt : null,
        isExamTab: Boolean(session && sender.tab && sender.tab.id === session.examTabId),
      });
    }

    return sendResponse({ ok: false, error: 'unknown message' });
  })();
  return true; // async sendResponse
});

// --- enforcement -----------------------------------------------------------

chrome.tabs.onCreated.addListener(async (tab) => {
  const session = await getSession();
  if (!session || tab.id === session.examTabId) return;
  await reportViolation(session, 'new_tab_blocked', tab.pendingUrl || tab.url || '');
  chrome.tabs.remove(tab.id).catch(() => {});
  await refocusExam(session);
});

chrome.windows.onCreated.addListener(async (win) => {
  const session = await getSession();
  if (!session || win.id === session.examWindowId) return;
  await reportViolation(session, 'new_window_blocked', '');
  chrome.windows.remove(win.id).catch(() => {});
  await refocusExam(session);
});

chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  const session = await getSession();
  if (!session || tabId === session.examTabId) return;
  await reportViolation(session, 'tab_switch_blocked', '');
  await refocusExam(session);
});

chrome.windows.onFocusChanged.addListener(async (windowId) => {
  const session = await getSession();
  if (!session) return;
  if (windowId === chrome.windows.WINDOW_ID_NONE) {
    // Focus left the browser entirely (Alt+Tab to another app). We cannot
    // block that; record it as evidence.
    await reportViolation(session, 'browser_focus_lost', '');
    return;
  }
  if (windowId !== session.examWindowId) {
    await reportViolation(session, 'window_switch_blocked', '');
    await refocusExam(session);
  }
});

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo) => {
  const session = await getSession();
  if (!session || tabId !== session.examTabId || !changeInfo.url) return;
  let origin = '';
  try { origin = new URL(changeInfo.url).origin; } catch (_) { return; }
  if (origin !== session.examOrigin) {
    await reportViolation(session, 'navigation_blocked', changeInfo.url);
    chrome.tabs.update(tabId, { url: session.examUrl }).catch(() => {});
  }
});

chrome.downloads.onCreated.addListener(async (item) => {
  const session = await getSession();
  if (!session) return;
  await reportViolation(session, 'download_blocked', item.filename || item.url || '');
  chrome.downloads.cancel(item.id).catch(() => {});
  chrome.downloads.erase({ id: item.id }).catch(() => {});
});

chrome.tabs.onRemoved.addListener(async (tabId) => {
  const session = await getSession();
  if (session && tabId === session.examTabId) await setSession(null);
});
