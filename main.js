/* main.js — связка модулей, игровой цикл, горячие клавиши и жесты. */
(function () {
  'use strict';
  const Slots = window.Slots;
  const MATH = Slots.math;
  const AUDIO = Slots.audio;
  const REELS = Slots.reels;
  const UI = Slots.ui;
  const BONUS = Slots.bonus;
  const SAVE = Slots.state;
  const DAY = 24 * 60 * 60 * 1000;

  const fmt = (n) =>
    Math.round(Number(n) || 0)
      .toString()
      .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

  const saved = SAVE.load();
  let balance = saved.balance;
  let betIndex = saved.betIndex;
  let stats = saved.stats;
  let history = saved.history;
  let lastBonusAt = saved.lastBonusAt;
  let sound = saved.sound;
  let turbo = saved.turbo;
  let theme = saved.theme;

  let spinning = false;
  let autospins = 0;
  let free = null;
  let fsBet = 0;
  let fsEventWon = 0;
  let gamble = null;
  let lastWin = 0;

  let autoTimer = 0;
  let fsTimer = 0;
  let triggerTimer = 0;

  const betLine = () => MATH.BET_LEVELS[betIndex];
  const betTotal = () => betLine() * MATH.LINES_COUNT;
  const fsActive = () => !!(free && free.active);

  function persist() {
    SAVE.save({
      version: SAVE.VERSION,
      balance,
      betIndex,
      sound,
      turbo,
      theme,
      lastBonusAt,
      stats,
      history,
    });
  }

  function refresh() {
    const fsState = free ? free.state : null;
    const on = fsActive();
    const auto = autospins;
    const label = on ? (spinning ? '...' : 'ФРИСПИН') : auto > 0 ? 'СТОП' : 'SPIN';
    const hint = on ? 'осталось ' + (fsState ? fsState.remaining : 0) : auto > 0 ? String(auto) : spinning ? '...' : 'Space';
    UI.refresh({
      balance,
      betLine: betLine(),
      betTotal: betTotal(),
      betIndex,
      turbo,
      sound,
      spinning,
      spinLabel: label,
      spinHint: hint,
      spinDisabled: on || !!gamble || (spinning && auto === 0),
      betLocked: spinning || on || auto > 0,
      auto,
      fs: fsState,
      daily: dailyInfo(),
      gambleVisible: lastWin > 0 && !spinning && !on && auto === 0 && !gamble,
      history,
      stats,
    });
  }

  /* ---------- Бонус дня ---------- */

  function clock(ms) {
    const s = Math.max(0, Math.ceil(ms / 1000));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return h + ':' + String(m).padStart(2, '0') + ':' + String(sec).padStart(2, '0');
  }

  function dailyInfo() {
    const left = DAY - (Date.now() - lastBonusAt);
    const ready = left <= 0;
    return {
      visible: balance < 500,
      disabled: !ready,
      text: ready ? 'Бонус дня +2000' : 'Бонус через ' + clock(left),
    };
  }

  function claimDaily() {
    if (balance >= 500) return;
    if (Date.now() - lastBonusAt < DAY) {
      UI.toast('Бонус дня уже получен. Возвращайся позже.');
      return;
    }
    balance += 2000;
    lastBonusAt = Date.now();
    AUDIO.unlock();
    AUDIO.daily();
    UI.toast('Бонус дня: +2000 монет', 'gold');
    persist();
    refresh();
  }

  /* ---------- Ставка ---------- */

  function setBetIndex(index, silent) {
    if (spinning || fsActive() || autospins > 0) return;
    const next = Math.max(0, Math.min(MATH.BET_LEVELS.length - 1, index));
    if (next === betIndex) return;
    betIndex = next;
    if (!silent) AUDIO.click();
    persist();
    refresh();
  }

  /* ---------- Спины ---------- */

  function onSpin() {
    AUDIO.unlock();
    if (UI.hasOverlay()) return;
    if (autospins > 0) {
      stopAutos();
      return;
    }
    if (spinning || fsActive() || gamble) return;
    if (balance < betTotal()) {
      UI.toast('Недостаточно монет для этой ставки', 'gold');
      return;
    }
    startPaidSpin();
  }

  function startPaidSpin() {
    if (spinning || free || gamble) return;
    const bet = betTotal();
    if (balance < bet) {
      autospins = 0;
      UI.toast('Недостаточно монет. Уменьши ставку или возьми бонус дня.', 'gold');
      refresh();
      return;
    }
    UI.clearWin();
    lastWin = 0;
    balance -= bet;
    stats.spins += 1;
    stats.wagered += bet;
    spinning = true;
    persist();
    refresh();
    const result = MATH.spin(bet);
    REELS.spin(result.grid, {
      turbo,
      onReelStop: (i) => AUDIO.reelStop(i),
      onComplete: () => resolveSpin(result, bet, false),
    });
  }

  function resolveSpin(result, bet, isFree) {
    spinning = false;

    if (isFree && free) {
      const mult = free.state.multiplier || MATH.FREE_SPINS.multiplier;
      const cap = bet * MATH.MAX_WIN_X;
      const allowed = Math.max(0, cap - fsEventWon);
      const win = Math.min(result.win * mult, allowed);
      fsEventWon += win;
      free.credit(win);
      balance += win;
      stats.won += win;
      stats.bestWin = Math.max(stats.bestWin, win);
      history.push({ t: Date.now(), bet, win, x: win / bet, fs: true });
      if (history.length > 20) history = history.slice(-20);

      const display = Object.assign({}, result, {
        win,
        lines: result.lines.map((line) => Object.assign({}, line, { win: line.win * mult })),
        scatter: Object.assign({}, result.scatter, { win: result.scatter.win * mult }),
      });

      if (result.freeSpinsAward) {
        free.add(MATH.FREE_SPINS.retrigger);
        UI.toast('Ретриггер: +5 фриспинов', 'gold');
        AUDIO.bonus();
      }
      if (win > 0) {
        AUDIO.win(win);
        UI.showWin(display, { totalBet: bet, fs: true });
      } else {
        UI.clearWin();
      }
      free.consume();
      persist();
      refresh();
      if (free.state.remaining > 0) scheduleFreeSpin(950);
      else scheduleFinishFreeSpins(1250);
      return;
    }

    const win = result.win;
    balance += win;
    lastWin = win;
    stats.won += win;
    stats.bestWin = Math.max(stats.bestWin, win);
    if (win > 0) {
      stats.lossStreak = 0;
    } else {
      stats.lossStreak += 1;
      stats.longestLoss = Math.max(stats.longestLoss, stats.lossStreak);
    }
    history.push({ t: Date.now(), bet, win, x: win / bet, fs: false });
    if (history.length > 20) history = history.slice(-20);

    if (win > 0) {
      AUDIO.win(win);
      UI.showWin(result, { totalBet: bet, fs: false });
    } else {
      UI.clearWin();
      UI.announce('Без выигрыша.');
    }
    persist();
    refresh();

    if (result.freeSpinsAward) {
      autospins = 0;
      clearTimeout(autoTimer);
      triggerTimer = setTimeout(() => beginFreeSpins(bet, win), 1000);
      return;
    }

    if (autospins > 0) {
      if (win >= bet * 10) {
        autospins = 0;
        UI.toast('Автоспины остановлены: крупный выигрыш');
        refresh();
      } else {
        autospins -= 1;
        if (autospins > 0) {
          scheduleAuto(turbo ? 320 : 620);
        } else {
          UI.toast('Автоспины завершены');
          refresh();
        }
      }
    }
  }

  function scheduleAuto(delay) {
    clearTimeout(autoTimer);
    autoTimer = setTimeout(function tick() {
      if (autospins <= 0) return;
      if (spinning) {
        autoTimer = setTimeout(tick, 250);
        return;
      }
      if (UI.hasOverlay()) {
        autoTimer = setTimeout(tick, 500);
        return;
      }
      if (balance < betTotal()) {
        autospins = 0;
        UI.toast('Автоспины остановлены: мало монет', 'gold');
        refresh();
        return;
      }
      startPaidSpin();
    }, delay);
  }

  function stopAutos(message) {
    autospins = 0;
    clearTimeout(autoTimer);
    UI.toast(message || 'Автоспины остановлены');
    refresh();
  }

  function onAutoPick(n) {
    if (spinning || fsActive() || gamble) return;
    if (balance < betTotal()) {
      UI.toast('Недостаточно монет для автоспинов', 'gold');
      return;
    }
    autospins = n;
    UI.toast('Автоспины: ' + n);
    startPaidSpin();
  }

  /* ---------- Фриспины ---------- */

  function beginFreeSpins(bet, baseWin) {
    autospins = 0;
    clearTimeout(autoTimer);
    UI.closeAll();
    free = BONUS.createFreeSpins();
    free.start(MATH.FREE_SPINS.award);
    fsBet = bet;
    fsEventWon = baseWin || 0;
    AUDIO.bonus();
    UI.toast('10 фриспинов · множитель ×2', 'gold');
    persist();
    refresh();
    scheduleFreeSpin(1300);
  }

  function scheduleFreeSpin(delay) {
    clearTimeout(fsTimer);
    fsTimer = setTimeout(function tick() {
      if (!free) return;
      if (!free.active) {
        finishFreeSpins();
        return;
      }
      if (spinning) {
        fsTimer = setTimeout(tick, 300);
        return;
      }
      if (UI.hasOverlay()) {
        fsTimer = setTimeout(tick, 500);
        return;
      }
      startFreeSpin();
    }, delay);
  }

  function startFreeSpin() {
    if (!free) return;
    if (!free.active) {
      finishFreeSpins();
      return;
    }
    if (spinning) return;
    UI.clearWin();
    spinning = true;
    refresh();
    const result = MATH.spin(fsBet);
    REELS.spin(result.grid, {
      turbo,
      onReelStop: (i) => AUDIO.reelStop(i),
      onComplete: () => resolveSpin(result, fsBet, true),
    });
  }

  function scheduleFinishFreeSpins(delay) {
    clearTimeout(fsTimer);
    fsTimer = setTimeout(() => {
      if (free && !free.active) finishFreeSpins();
    }, delay);
  }

  function finishFreeSpins() {
    if (!free) return;
    const total = free.state.totalWon;
    free = null;
    spinning = false;
    lastWin = total;
    UI.clearWin();
    document.getElementById('fsSummaryAmount').textContent = fmt(total);
    UI.openOverlay('fsOverlay');
    AUDIO.win(total);
    persist();
    refresh();
  }

  function onFsContinue() {
    // Общий выигрыш за фриспины остаётся доступен для гэмбла, пока не начат новый спин.
    refresh();
  }

  /* ---------- Гэмбл ---------- */

  function onGamble() {
    if (lastWin <= 0 || spinning || fsActive() || autospins > 0 || gamble) return;
    gamble = BONUS.createGamble(lastWin);
    AUDIO.unlock();
    AUDIO.click();
    UI.openGamble(lastWin, gamble.maxSteps);
    refresh();
  }

  function onGamblePick(color) {
    if (!gamble || gamble.done) return;
    const before = gamble.stake;
    const res = gamble.pick(color);
    if (res.win) {
      balance += before;
      AUDIO.gambleWin();
    } else {
      balance = Math.max(0, balance - before);
      AUDIO.gambleLose();
    }
    UI.updateGamble({
      stake: gamble.stake,
      steps: gamble.steps,
      maxSteps: gamble.maxSteps,
      result: res.result,
      win: res.win,
      done: gamble.done,
      lost: !res.win,
    });
    persist();
    refresh();
    if (!res.win) {
      const current = gamble;
      setTimeout(() => {
        if (gamble === current) collectGamble();
      }, 1700);
    }
  }

  function collectGamble() {
    if (!gamble) return;
    gamble.collect();
    gamble = null;
    lastWin = 0;
    UI.closeOverlay(document.getElementById('gambleOverlay'));
    refresh();
  }

  /* ---------- Настройки ---------- */

  function applySound() {
    AUDIO.setVolume(sound.volume);
    AUDIO.setMuted(sound.muted);
    AUDIO.setHum(sound.hum && !sound.muted);
  }

  function onToggleSound() {
    sound.muted = !sound.muted;
    applySound();
    persist();
    refresh();
  }

  function onSetting(key, value) {
    if (key === 'volume') {
      sound.volume = Math.min(1, Math.max(0, Number(value) || 0));
      AUDIO.setVolume(sound.volume);
    } else if (key === 'mute') {
      sound.muted = !!value;
      AUDIO.setMuted(sound.muted);
      if (!sound.muted) AUDIO.setHum(!!sound.hum);
    } else if (key === 'hum') {
      sound.hum = !!value;
      AUDIO.setHum(sound.hum && !sound.muted);
    } else if (key === 'turbo') {
      turbo = !!value;
    } else if (key === 'theme') {
      theme = value === 'light' ? 'light' : 'dark';
      UI.applyTheme(theme);
    }
    persist();
    if (key !== 'theme') refresh();
  }

  function onReset() {
    if (spinning) {
      UI.toast('Сначала дождись окончания спина');
      return;
    }
    clearTimeout(autoTimer);
    clearTimeout(fsTimer);
    clearTimeout(triggerTimer);
    const fresh = SAVE.reset();
    balance = fresh.balance;
    betIndex = fresh.betIndex;
    stats = fresh.stats;
    history = fresh.history;
    lastBonusAt = fresh.lastBonusAt;
    sound = fresh.sound;
    turbo = fresh.turbo;
    theme = fresh.theme;
    autospins = 0;
    free = null;
    gamble = null;
    lastWin = 0;
    UI.applyTheme(theme);
    applySound();
    UI.closeAll();
    UI.toggleHistory(false);
    UI.toast('Прогресс сброшен');
    persist();
    refresh();
  }

  /* ---------- Клавиатура и жесты ---------- */

  function onKeyDown(e) {
    if (e.key === 'Escape') {
      if (UI.hasOverlay()) {
        if (UI.topOverlayId() === 'gambleOverlay') collectGamble();
        else UI.closeTop();
      }
      return;
    }
    const tag = (e.target && e.target.tagName ? e.target.tagName : '').toLowerCase();
    if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
    if (UI.hasOverlay()) return;
    if (e.code === 'Space' || e.key === ' ') {
      e.preventDefault();
      onSpin();
      return;
    }
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      e.preventDefault();
      setBetIndex(betIndex + 1);
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
      e.preventDefault();
      setBetIndex(betIndex - 1);
    }
  }

  function bindSwipe() {
    const zone = document.getElementById('reels');
    let start = null;
    zone.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches.length !== 1) return;
        start = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      },
      { passive: true }
    );
    zone.addEventListener(
      'touchend',
      (e) => {
        if (!start) return;
        const t = e.changedTouches[0];
        const dx = t.clientX - start.x;
        const dy = t.clientY - start.y;
        start = null;
        if (dy < -44 && Math.abs(dy) > Math.abs(dx) * 1.4) onSpin();
      },
      { passive: true }
    );
  }

  /* ---------- Boot ---------- */

  REELS.init(document.getElementById('reels'));
  UI.init({
    onSpin,
    onBet: (delta) => setBetIndex(betIndex + delta),
    onBetIndex: (index) => setBetIndex(index),
    onTurbo: () => {
      turbo = !turbo;
      AUDIO.click();
      persist();
      refresh();
    },
    onAutoPick,
    onAutoStop: () => stopAutos(),
    onGamble,
    onGamblePick,
    onGambleCollect: collectGamble,
    onDaily: claimDaily,
    onToggleSound,
    onSetting,
    onReset,
    onFsContinue,
  });
  UI.applyTheme(theme);
  applySound();
  refresh();

  document.addEventListener('keydown', onKeyDown);
  bindSwipe();
  window.addEventListener('pointerdown', () => AUDIO.unlock(), { once: true });
  window.addEventListener('keydown', () => AUDIO.unlock(), { once: true });

  setInterval(() => {
    if (balance < 500) UI.setDaily(dailyInfo());
  }, 1000);

  Slots.app = {
    spin: onSpin,
    refresh,
    getBalance: () => balance,
    getFreeSpins: () => (free ? free.state : null),
  };
})();
