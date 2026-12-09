/* pwa.js — установка и подтверждение обновления. */
(function () {
  'use strict';
  if (!/^https?:$/.test(location.protocol)) return;
  const manifest = document.getElementById('appManifest');
  manifest.href = manifest.dataset.href;
  if (!window.isSecureContext) return;

  const installRow = document.getElementById('installRow');
  const installBtn = document.getElementById('installBtn');
  const installHint = document.getElementById('installHint');
  const mode = matchMedia('(display-mode: standalone), (display-mode: minimal-ui)');
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let installPrompt = null;
  let installed = false;

  function showInstall() {
    const standalone = installed || mode.matches || navigator.standalone === true;
    installBtn.hidden = standalone || !installPrompt;
    installHint.hidden = standalone || !isIOS || !!installPrompt;
    installRow.hidden = installBtn.hidden && installHint.hidden;
  }

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installPrompt = event;
    showInstall();
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    installPrompt = null;
    showInstall();
  });
  mode.addEventListener?.('change', showInstall);
  installBtn.addEventListener('click', async () => {
    const prompt = installPrompt;
    if (!prompt) return;
    installPrompt = null;
    showInstall();
    try {
      await prompt.prompt();
    } catch (error) {
      /* Браузер может отозвать приглашение. */
    }
  });
  showInstall();

  if (!('serviceWorker' in navigator)) return;
  const sw = navigator.serviceWorker;
  const banner = document.getElementById('updateBanner');
  const updateBtn = document.getElementById('updateBtn');
  const status = document.getElementById('updateStatus');
  let registration;
  let busy = false;
  let applying = false;
  let reload = false;

  function showUpdate() {
    const waiting = registration?.active && registration.waiting;
    banner.hidden = !(waiting || applying || reload);
    updateBtn.disabled = busy || applying || reload;
    const text = applying || reload ? 'Применяем обновление…' :
      busy ? 'Обновление готово — дождись окончания игры.' : 'Доступно обновление Lumen Slots.';
    if (status.textContent !== text) status.textContent = text;
    if (reload && !busy) {
      reload = false;
      location.reload();
    }
  }

  updateBtn.addEventListener('click', () => {
    if (updateBtn.disabled || !registration?.waiting) return;
    applying = true;
    showUpdate();
    registration.waiting.postMessage('SKIP_WAITING');
  });
  sw.addEventListener('controllerchange', () => {
    if (applying) {
      applying = false;
      reload = true;
    }
    showUpdate();
  });
  window.Slots.pwa = { setBusy(value) { busy = value; showUpdate(); } };

  sw.register('./sw.js', { updateViaCache: 'none' }).then((reg) => {
    registration = reg;
    const watch = () => reg.installing?.addEventListener('statechange', showUpdate);
    reg.addEventListener('updatefound', watch);
    watch();
    showUpdate();
  }).catch(() => {
    // Недоступный Service Worker не мешает обычной игре.
  });
})();
