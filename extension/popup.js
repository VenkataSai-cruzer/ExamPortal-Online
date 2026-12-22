chrome.runtime.sendMessage({ type: 'GET_STATUS' }, (res) => {
  const badge = document.getElementById('badge');
  const detail = document.getElementById('detail');
  if (res && res.active) {
    badge.textContent = 'Exam active';
    badge.className = 'badge on';
    detail.textContent = `${res.examTitle || 'Exam'} — started ${new Date(res.startedAt).toLocaleTimeString()}. Stay in the exam tab; violations are reported to your teacher.`;
  } else {
    badge.textContent = 'Inactive';
    badge.className = 'badge off';
    detail.textContent = 'Guard activates automatically when your exam starts. Version ' + (res ? res.version : '?') + '.';
  }
});
