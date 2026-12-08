/* ui.js — экраны, ставка, статистика, настройки, история, гэмбл и празднование выигрыша. */
(function () {
  'use strict';
  const Slots = (window.Slots = window.Slots || {});
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.prototype.slice.call((root || document).querySelectorAll(sel));

  const fmt = (n) =>
    Math.round(Number(n) || 0)
      .toString()
      .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

  const fmtPct = (n) => (Math.round((Number(n) || 0) * 10) / 10).toFixed(1) + '%';

  const timeOf = (t) => {
    try {
      return new Date(t).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    } catch (e) {
      return '--:--';
    }
  };

  let handlers = {};
  let el = {};
  let overlays = [];
  let lastFocus = null;
  let bannerTimer = 0;
  let countRaf = 0;
  let lastHistory = [];
  let lastStats = null;
  let autoPanelOpen = false;

  const view = {
    balance: 10000,
    betLine: 10,
    betTotal: 200,
    betIndex: 3,
    turbo: false,
    sound: { volume: 0.7, muted: false, hum: false },
    spinning: false,
    spinLabel: 'SPIN',
    spinHint: 'Space',
    spinDisabled: false,
    betLocked: false,
    auto: 0,
    fs: null,
    daily: { visible: false, text: 'Бонус дня +2000', disabled: false },
    gambleVisible: false,
    history: [],
    stats: null,
  };

  function call(name) {
    const args = Array.prototype.slice.call(arguments, 1);
    if (typeof handlers[name] === 'function') return handlers[name].apply(null, args);
    return undefined;
  }

  function cache() {
    const ids = [
      'balance', 'soundBtn', 'settingsBtn', 'machine', 'fsBadge', 'fsCount', 'winLabel', 'winText',
      'paytableBtn', 'reels', 'winLines', 'betDown', 'betUp', 'betLine', 'betTotal', 'quickBets',
      'turboBtn', 'spinBtn', 'spinLabel', 'spinHint', 'autoBtn', 'autoLabel', 'autoPanel', 'gambleBtn',
      'dailyBtn', 'historyBtn', 'statsBtn', 'historyPanel', 'historyList', 'historyEmpty',
      'historyClose', 'toasts', 'particles', 'winBanner', 'winTier', 'winAmount', 'announcer',
      'paytableOverlay', 'paytableBody', 'statsOverlay', 'statsBody', 'settingsOverlay',
      'setVolume', 'setMute', 'setHum', 'setTurbo', 'setTheme', 'resetBtn', 'resetConfirm',
      'resetCancel', 'resetConfirmBtn', 'gambleOverlay', 'gambleAmount', 'gambleSteps',
      'gambleResult', 'gambleCollect', 'gambleCollectAmount', 'gambleClose', 'fsOverlay',
      'fsSummaryAmount', 'fsContinue',
    ];
    ids.forEach((id) => {
      el[id] = document.getElementById(id);
    });
    el.quickButtons = $$('#quickBets button');
    el.autoButtons = $$('#autoPanel [data-auto]');
    el.overlayList = $$('.overlay');
    el.gambleCards = $$('#gambleOverlay [data-color]');
  }

  /* ---------- Overlays ---------- */

  function openOverlay(id) {
    const ov = typeof id === 'string' ? document.getElementById(id) : id;
    if (!ov || !ov.hidden) return;
    if (ov._closeTimer) {
      clearTimeout(ov._closeTimer);
      ov._closeTimer = 0;
    }
    if (!overlays.includes(ov)) overlays.push(ov);
    ov.hidden = false;
    void ov.offsetWidth;
    ov.classList.add('is-open');
    lastFocus = document.activeElement;
    document.body.style.overflow = 'hidden';
    const first = ov.querySelector('button:not([disabled]), input, select, [tabindex]:not([tabindex="-1"])');
    setTimeout(() => {
      if (first && ov.classList.contains('is-open')) first.focus({ preventScroll: true });
    }, 70);
  }

  function closeOverlay(ov) {
    if (!ov || ov.hidden) return;
    ov.classList.remove('is-open');
    overlays = overlays.filter((o) => o !== ov);
    ov._closeTimer = setTimeout(() => {
      ov.hidden = true;
      ov._closeTimer = 0;
    }, 240);
    if (!overlays.length) document.body.style.overflow = '';
    if (lastFocus && lastFocus.focus) {
      try {
        lastFocus.focus({ preventScroll: true });
      } catch (e) {
        /* ignore */
      }
    }
  }

  function closeTop() {
    if (overlays.length) closeOverlay(overlays[overlays.length - 1]);
  }

  function closeAll() {
    overlays.slice().forEach((ov) => closeOverlay(ov));
  }

  function topOverlayId() {
    const ov = overlays[overlays.length - 1];
    return ov ? ov.id : null;
  }

  function hasOverlay() {
    return overlays.length > 0;
  }

  /* ---------- Ripple ---------- */

  function ripple(button, event) {
    if (!button || button.disabled) return;
    const rect = button.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 1.6;
    const span = document.createElement('span');
    span.className = 'ripple';
    span.style.width = size + 'px';
    span.style.height = size + 'px';
    span.style.left = (event.clientX || rect.left + rect.width / 2) - rect.left - size / 2 + 'px';
    span.style.top = (event.clientY || rect.top + rect.height / 2) - rect.top - size / 2 + 'px';
    button.appendChild(span);
    setTimeout(() => span.remove(), 620);
  }

  /* ---------- A11y announcer ---------- */

  function announce(text) {
    if (!el.announcer) return;
    el.announcer.textContent = '';
    setTimeout(() => {
      el.announcer.textContent = text;
    }, 40);
  }

  /* ---------- Toasts ---------- */

  function toast(text, kind) {
    if (!el.toasts) return;
    while (el.toasts.children.length >= 3) el.toasts.firstElementChild.remove();
    const node = document.createElement('div');
    node.className = 'toast' + (kind ? ' toast--' + kind : '');
    node.textContent = text;
    el.toasts.appendChild(node);
    setTimeout(() => {
      node.classList.add('toast--out');
      setTimeout(() => node.remove(), 260);
    }, 2500);
  }

  /* ---------- Number counter ---------- */

  function countUp(node, to, duration) {
    if (!node) return;
    cancelAnimationFrame(countRaf);
    const target = Number(to) || 0;
    const start = performance.now();
    const dur = duration || 720;
    function frame(t) {
      const p = Math.min(1, (t - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      node.textContent = fmt(target * eased);
      if (p < 1) countRaf = requestAnimationFrame(frame);
      else node.textContent = fmt(target);
    }
    countRaf = requestAnimationFrame(frame);
  }

  /* ---------- Win presentation ---------- */

  function prefersReduce() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function popValue() {
    if (!el.winText) return;
    el.winText.classList.remove('is-pop');
    void el.winText.offsetWidth;
    el.winText.classList.add('is-pop');
  }

  function showWin(result, meta) {
    const m = meta || {};
    const win = Number(result.win) || 0;
    const totalBet = Number(m.totalBet) || view.betTotal || 1;
    const multiplier = win / totalBet;
    el.winLabel.textContent = m.fs ? 'Выигрыш во фриспинах ×2' : 'Выигрыш';
    countUp(el.winText, win, m.fs ? 520 : 760);
    popValue();

    el.winLines.innerHTML = '';
    const lines = (result.lines || []).slice(0, 4);
    lines.forEach((line, i) => {
      const chip = document.createElement('span');
      chip.className = 'line-chip';
      chip.style.animationDelay = i * 90 + 'ms';
      const dot = document.createElement('span');
      dot.className = 'line-chip__dot';
      chip.appendChild(dot);
      const label = document.createElement('span');
      label.textContent = 'Л' + line.line + ' · ' + line.count + '× ' + (Slots.reels.LABELS[line.symbol] || line.symbol);
      chip.appendChild(label);
      const amount = document.createElement('b');
      amount.textContent = '+' + fmt(line.win);
      chip.appendChild(amount);
      el.winLines.appendChild(chip);
    });
    if ((result.lines || []).length > 4) {
      const more = document.createElement('span');
      more.className = 'line-chip line-chip--more';
      more.textContent = '+' + (result.lines.length - 4) + ' линий';
      el.winLines.appendChild(more);
    }
    if (result.scatter && result.scatter.count >= 3) {
      const chip = document.createElement('span');
      chip.className = 'line-chip';
      chip.innerHTML = '<span class="line-chip__dot"></span><span>SCATTER ×' + result.scatter.count + '</span><b>+' + fmt(result.scatter.win) + '</b>';
      el.winLines.appendChild(chip);
    }

    if (Slots.reels) Slots.reels.highlight(result);

    let said = (m.fs ? 'Фриспин. ' : '') + 'Выигрыш ' + fmt(win) + ' монет.';
    if ((result.lines || []).length) said += ' Линий: ' + result.lines.length + '.';
    if (result.scatter && result.scatter.count >= 3) said += ' Скаттеров: ' + result.scatter.count + '.';
    announce(said);

    const tier = Slots.bonus.tierFor(multiplier);
    if (tier) showBanner(tier, win);
    if (!prefersReduce()) {
      if (tier) burstParticles(tier.id, 40);
      if (navigator.vibrate) {
        try {
          navigator.vibrate(tier ? 18 : 8);
        } catch (e) {
          /* ignore */
        }
      }
    }
  }

  function showBanner(tier, win) {
    if (!el.winBanner) return;
    clearTimeout(bannerTimer);
    el.winTier.textContent = tier.label;
    el.winAmount.textContent = fmt(win);
    el.winBanner.dataset.tier = tier.id;
    el.winBanner.hidden = false;
    el.winBanner.style.animation = 'none';
    void el.winBanner.offsetWidth;
    el.winBanner.style.animation = '';
    bannerTimer = setTimeout(() => {
      el.winBanner.hidden = true;
    }, 2300);
  }

  function burstParticles(tier, count) {
    if (!el.particles || prefersReduce()) return;
    const rect = el.reels.getBoundingClientRect();
    const originX = rect.left + rect.width / 2;
    const originY = rect.top + rect.height / 2;
    const palette = tier === 'epic'
      ? ['#d8a7ff', '#f5c56b', '#7ef0d0', '#ffffff']
      : tier === 'mega'
        ? ['#7ef0d0', '#f5c56b', '#9b7cf6']
        : ['#f5c56b', '#ffe6a8', '#2dd4a7'];
    const n = Math.min(40, count || 24);
    for (let i = 0; i < n; i++) {
      const p = document.createElement('span');
      p.className = 'particle';
      const angle = Math.random() * Math.PI * 2;
      const dist = 60 + Math.random() * 160;
      p.style.left = originX + 'px';
      p.style.top = originY + 'px';
      p.style.setProperty('--dx', Math.cos(angle) * dist + 'px');
      p.style.setProperty('--dy', Math.sin(angle) * dist - 40 + 'px');
      p.style.setProperty('--rot', Math.random() * 540 - 270 + 'deg');
      p.style.setProperty('--size', 4 + Math.random() * 6 + 'px');
      p.style.setProperty('--color', palette[i % palette.length]);
      p.style.setProperty('--d', 0.9 + Math.random() * 0.8 + 's');
      p.style.setProperty('--delay', Math.random() * 0.18 + 's');
      el.particles.appendChild(p);
      setTimeout(() => p.remove(), 2200);
    }
  }

  function clearWin() {
    el.winLabel.textContent = 'Готов к вращению';
    el.winText.textContent = '';
    el.winLines.innerHTML = '';
    clearTimeout(bannerTimer);
    el.winBanner.hidden = true;
    if (Slots.reels) Slots.reels.clearHighlight();
  }

  /* ---------- Refresh ---------- */

  function refresh(model) {
    if (model) Object.assign(view, model);
    el.balance.textContent = fmt(view.balance);
    el.betLine.textContent = fmt(view.betLine);
    el.betTotal.textContent = fmt(view.betTotal);
    el.quickButtons.forEach((b) => b.classList.toggle('is-active', Number(b.dataset.betIndex) === view.betIndex));

    el.turboBtn.setAttribute('aria-pressed', view.turbo ? 'true' : 'false');
    el.setTurbo.checked = !!view.turbo;

    const muted = !!view.sound.muted;
    el.soundBtn.setAttribute('aria-pressed', muted ? 'false' : 'true');
    el.soundBtn.setAttribute('aria-label', muted ? 'Включить звук' : 'Выключить звук');
    const on = $('.sound-on', el.soundBtn);
    const off = $('.sound-off', el.soundBtn);
    if (on) on.hidden = muted;
    if (off) off.hidden = !muted;
    el.setMute.checked = muted;
    el.setVolume.value = String(Math.round((view.sound.volume || 0) * 100));
    el.setHum.checked = !!view.sound.hum;

    el.spinBtn.disabled = !!view.spinDisabled;
    el.spinLabel.textContent = view.spinLabel;
    el.spinHint.textContent = view.spinHint;

    el.betDown.disabled = !!view.betLocked;
    el.betUp.disabled = !!view.betLocked;
    el.quickButtons.forEach((b) => {
      b.disabled = !!view.betLocked;
    });

    if (view.auto > 0) {
      el.autoBtn.setAttribute('aria-pressed', 'true');
      el.autoLabel.textContent = String(view.auto);
    } else {
      el.autoBtn.setAttribute('aria-pressed', 'false');
      el.autoLabel.textContent = 'Авто';
    }

    const fs = view.fs;
    const fsOn = !!(fs && fs.active);
    el.machine.classList.toggle('machine--fs', fsOn);
    el.fsBadge.hidden = !fsOn;
    if (fsOn) el.fsCount.textContent = String(fs.remaining);

    setDaily(view.daily);
    el.gambleBtn.hidden = !view.gambleVisible;
    if (view.history) lastHistory = view.history;
    if (view.stats) lastStats = view.stats;
    if (!el.historyPanel.hidden) renderHistory();
  }

  function setDaily(daily) {
    if (!daily) return;
    view.daily = daily;
    el.dailyBtn.hidden = !daily.visible;
    if (!daily.visible) return;
    el.dailyBtn.textContent = daily.text;
    el.dailyBtn.disabled = !!daily.disabled;
  }

  function setAutoPanel(open) {
    autoPanelOpen = !!open;
    el.autoPanel.hidden = !autoPanelOpen;
  }

  /* ---------- History ---------- */

  function renderHistory() {
    if (!el.historyList) return;
    el.historyList.innerHTML = '';
    const entries = lastHistory.slice().reverse();
    el.historyEmpty.hidden = entries.length > 0;
    entries.forEach((e) => {
      const li = document.createElement('li');
      li.className = 'history__row' + (e.fs ? ' history__row--fs' : '');
      const time = document.createElement('span');
      time.textContent = timeOf(e.t) + (e.fs ? ' · FS' : '');
      const bet = document.createElement('span');
      bet.textContent = 'ставка ' + fmt(e.bet);
      const win = document.createElement('b');
      win.className = 'history__win';
      win.textContent = e.win > 0 ? '+' + fmt(e.win) : '—';
      const x = document.createElement('span');
      x.className = 'history__x';
      x.textContent = e.win > 0 ? '×' + (Math.round(e.x * 10) / 10) : '';
      li.appendChild(time);
      li.appendChild(bet);
      li.appendChild(win);
      li.appendChild(x);
      el.historyList.appendChild(li);
    });
  }

  function toggleHistory(force) {
    const open = force == null ? el.historyPanel.hidden : !!force;
    el.historyPanel.hidden = !open;
    el.historyBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) {
      renderHistory();
      el.historyPanel.scrollIntoView({ behavior: prefersReduce() ? 'auto' : 'smooth', block: 'nearest' });
    }
  }

  /* ---------- Paytable ---------- */

  function buildPaytable() {
    if (!el.paytableBody) return;
    const math = Slots.math;
    const rows = ['seven', 'diamond', 'bell', 'bar', 'cherry', 'lemon', 'plum', 'wild'];
    let html = '<div class="pay-head"><span>Символ</span><span></span><span>3 · 4 · 5</span></div>';
    for (const sym of rows) {
      const pay = math.PAYTABLE[sym];
      html +=
        '<div class="pay-row">' +
        '<span class="pay-row__sym">' + Slots.reels.symbolMarkup(sym) + '</span>' +
        '<span class="pay-row__name">' + Slots.reels.LABELS[sym] + '</span>' +
        '<span class="pay-row__vals"><b>' + pay[3] + '</b><b>' + pay[4] + '</b><b>' + pay[5] + '</b></span>' +
        '</div>';
    }
    html +=
      '<div class="pay-special">' +
      Slots.reels.symbolMarkup('scatter') +
      '<span><b>Scatter</b> платит от общей ставки: 3 → 2×, 4 → 10×, 5 → 50×. Три и больше также дают <b>10 фриспинов</b> с множителем ×2; повторный триггер в бонусе добавляет +5.</span>' +
      '</div>';
    html +=
      '<p class="pay-lines"><b>Wild</b> заменяет любой символ, кроме scatter. Выплаты на линию указаны в ставках на линию; линия платит за непрерывную цепочку слева направо, минимум 3. <b>20 фиксированных линий.</b> Максимальный выигрыш ограничен 5000× общей ставки.</p>';
    el.paytableBody.innerHTML = html;
  }

  /* ---------- Stats ---------- */

  function renderStats(stats) {
    if (!el.statsBody || !stats) return;
    const rtp = stats.wagered > 0 ? (stats.won / stats.wagered) * 100 : 0;
    const cards = [
      { label: 'Спины', value: fmt(stats.spins) },
      { label: 'Возврат (RTP)', value: fmtPct(rtp), tone: 'emerald' },
      { label: 'Лучший выигрыш', value: fmt(stats.bestWin), tone: 'gold' },
      { label: 'Самый длинный минус', value: fmt(stats.longestLoss) },
      { label: 'Поставлено', value: fmt(stats.wagered) },
      { label: 'Выиграно', value: fmt(stats.won) },
    ];
    el.statsBody.innerHTML = cards
      .map(
        (c) =>
          '<div class="stat-card"><span class="stat-card__label">' + c.label + '</span><span class="stat-card__value' +
          (c.tone ? ' stat-card__value--' + c.tone : '') + '">' + c.value + '</span></div>'
      )
      .join('');
  }

  /* ---------- Gamble ---------- */

  function openGamble(amount, maxSteps) {
    el.gambleAmount.textContent = fmt(amount);
    el.gambleCollectAmount.textContent = fmt(amount);
    el.gambleResult.textContent = '';
    el.gambleResult.className = 'gamble__result';
    el.gambleSteps.innerHTML = '';
    for (let i = 0; i < (maxSteps || 5); i++) {
      const dot = document.createElement('span');
      dot.className = 'gamble__step';
      el.gambleSteps.appendChild(dot);
    }
    el.gambleCards.forEach((b) => (b.disabled = false));
    openOverlay('gambleOverlay');
  }

  function updateGamble(info) {
    const i = info || {};
    el.gambleAmount.textContent = fmt(i.stake);
    el.gambleCollectAmount.textContent = fmt(i.stake);
    const dots = $$('.gamble__step', el.gambleSteps);
    dots.forEach((dot, idx) => {
      dot.classList.toggle('is-done', idx < i.steps && !i.lost);
      dot.classList.toggle('is-lost', !!i.lost && idx === Math.max(0, i.steps - 1));
    });
    const res = el.gambleResult;
    res.className = 'gamble__result';
    if (i.lost) {
      res.textContent = 'Не угадал — выигрыш сгорел.';
      res.classList.add('is-lose');
    } else if (i.win) {
      res.textContent = 'Угадал! ' + (i.result === 'red' ? 'Красное' : 'Чёрное') + ' ×2';
      res.classList.add('is-win');
    } else if (i.result) {
      res.textContent = 'Выпало ' + (i.result === 'red' ? 'красное' : 'чёрное') + '. Забирай.';
    } else {
      res.textContent = '';
    }
    const locked = !!i.done || i.steps >= i.maxSteps || i.stake <= 0;
    el.gambleCards.forEach((b) => (b.disabled = locked));
  }

  /* ---------- Init ---------- */

  function init(h) {
    handlers = h || {};
    cache();
    buildPaytable();

    el.spinBtn.addEventListener('click', () => call('onSpin'));
    el.betDown.addEventListener('click', () => call('onBet', -1));
    el.betUp.addEventListener('click', () => call('onBet', 1));
    el.quickButtons.forEach((b) =>
      b.addEventListener('click', () => call('onBetIndex', Number(b.dataset.betIndex)))
    );
    el.turboBtn.addEventListener('click', () => call('onTurbo'));
    el.autoBtn.addEventListener('click', () => {
      if (view.auto > 0) {
        call('onAutoStop');
      } else {
        setAutoPanel(!autoPanelOpen);
      }
    });
    el.autoButtons.forEach((b) =>
      b.addEventListener('click', () => {
        setAutoPanel(false);
        call('onAutoPick', Number(b.dataset.auto));
      })
    );
    el.gambleBtn.addEventListener('click', () => call('onGamble'));
    el.dailyBtn.addEventListener('click', () => call('onDaily'));
    el.historyBtn.addEventListener('click', () => toggleHistory());
    el.historyClose.addEventListener('click', () => toggleHistory(false));
    el.statsBtn.addEventListener('click', () => {
      renderStats(lastStats);
      openOverlay('statsOverlay');
    });
    el.settingsBtn.addEventListener('click', () => {
      el.resetConfirm.hidden = true;
      el.resetBtn.disabled = false;
      openOverlay('settingsOverlay');
    });
    el.paytableBtn.addEventListener('click', () => openOverlay('paytableOverlay'));
    el.soundBtn.addEventListener('click', () => call('onToggleSound'));

    el.setVolume.addEventListener('input', () => call('onSetting', 'volume', Number(el.setVolume.value) / 100));
    el.setMute.addEventListener('change', () => call('onSetting', 'mute', el.setMute.checked));
    el.setHum.addEventListener('change', () => call('onSetting', 'hum', el.setHum.checked));
    el.setTurbo.addEventListener('change', () => call('onSetting', 'turbo', el.setTurbo.checked));
    el.setTheme.addEventListener('change', () => call('onSetting', 'theme', el.setTheme.value));

    el.resetBtn.addEventListener('click', () => {
      el.resetConfirm.hidden = false;
      el.resetBtn.disabled = true;
    });
    el.resetCancel.addEventListener('click', () => {
      el.resetConfirm.hidden = true;
      el.resetBtn.disabled = false;
    });
    el.resetConfirmBtn.addEventListener('click', () => {
      el.resetConfirm.hidden = true;
      el.resetBtn.disabled = false;
      call('onReset');
    });

    el.gambleCards.forEach((b) =>
      b.addEventListener('click', () => call('onGamblePick', b.dataset.color))
    );
    el.gambleCollect.addEventListener('click', () => call('onGambleCollect'));
    el.gambleClose.addEventListener('click', () => call('onGambleCollect'));
    el.fsContinue.addEventListener('click', () => {
      closeOverlay(el.fsOverlay);
      call('onFsContinue');
    });

    $$('[data-close]', document).forEach((node) =>
      node.addEventListener('click', () => {
        const ov = node.closest('.overlay');
        if (ov) closeOverlay(ov);
      })
    );

    document.addEventListener('pointerdown', (e) => {
      const btn = e.target.closest && e.target.closest('button');
      if (btn) ripple(btn, e);
    });

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab' || !overlays.length) return;
      const ov = overlays[overlays.length - 1];
      const list = $$('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])', ov).filter(
        (node) => node.offsetParent !== null
      );
      if (!list.length) return;
      const first = list[0];
      const last = list[list.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });

    window.addEventListener('resize', () => {
      if (Slots.reels) Slots.reels.measure();
    });

    return api;
  }

  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme === 'light' ? 'light' : 'dark';
    el.setTheme.value = theme === 'light' ? 'light' : 'dark';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'light' ? '#f4efe7' : '#0b0a12');
  }

  const api = {
    init,
    refresh,
    setDaily,
    showWin,
    clearWin,
    announce,
    toast,
    countUp,
    openOverlay,
    closeOverlay,
    closeTop,
    closeAll,
    topOverlayId,
    hasOverlay,
    applyTheme,
    toggleHistory,
    renderHistory,
    renderStats,
    openGamble,
    updateGamble,
    setAutoPanel,
  };

  Slots.ui = api;
})();
