/* state.js — сохранение в localStorage, version = 2.
   Битый или старый сейв никогда не ломает игру: поля проверяются и заменяются дефолтами. */
(function () {
  'use strict';
  const Slots = (window.Slots = window.Slots || {});
  const KEY = 'slots.save.v2';
  const LEGACY_KEY = 'slots.save.v1';
  const VERSION = 2;

  const defaults = () => ({
    version: VERSION,
    balance: 10000,
    betIndex: 3,
    sound: { volume: 0.7, muted: false, hum: false },
    turbo: false,
    theme: 'dark',
    lastBonusAt: 0,
    stats: {
      spins: 0,
      wagered: 0,
      won: 0,
      bestWin: 0,
      longestLoss: 0,
      lossStreak: 0,
      freeSpins: 0,
      jackpots: 0,
      bestMultiplier: 0,
    },
    history: [],
    missions: Slots.progress.createDay(),
    achievements: {},
  });

  function num(value, fallback, min, max) {
    const n = typeof value === 'string' && value.trim() ? Number(value) : value;
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function int(value, fallback, min, max) {
    return Math.round(num(value, fallback, min, max));
  }

  function bool(value, fallback) {
    return typeof value === 'boolean' ? value : fallback;
  }

  function sanitizeHistory(raw) {
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((e) => e && typeof e === 'object')
      .slice(-20)
      .map((e) => ({
        t: num(e.t, Date.now(), 0, 8.64e15),
        bet: num(e.bet, 20, 0, 1e9),
        win: num(e.win, 0, 0, 1e12),
        x: num(e.x, 0, 0, 1e6),
        fs: bool(e.fs, false),
      }));
  }

  function sanitize(raw) {
    const d = defaults();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return d;
    const s = raw.sound && typeof raw.sound === 'object' ? raw.sound : {};
    const st = raw.stats && typeof raw.stats === 'object' ? raw.stats : {};
    const achievements = {};
    for (const id of Object.keys(Slots.progress.ACHIEVEMENTS)) {
      if (raw.achievements?.[id] === true) achievements[id] = true;
    }
    return {
      version: VERSION,
      balance: num(raw.balance, d.balance, 0, 1e12),
      betIndex: int(raw.betIndex, d.betIndex, 0, 6),
      sound: {
        volume: num(s.volume, d.sound.volume, 0, 1),
        muted: bool(s.muted, d.sound.muted),
        hum: bool(s.hum, d.sound.hum),
      },
      turbo: bool(raw.turbo, d.turbo),
      theme: raw.theme === 'light' ? 'light' : 'dark',
      lastBonusAt: num(raw.lastBonusAt, 0, 0, 8.64e15),
      stats: {
        spins: int(st.spins, 0, 0, 1e12),
        wagered: num(st.wagered, 0, 0, 1e15),
        won: num(st.won, 0, 0, 1e15),
        bestWin: num(st.bestWin, 0, 0, 1e15),
        longestLoss: int(st.longestLoss, 0, 0, 1e12),
        lossStreak: int(st.lossStreak, 0, 0, 1e12),
        freeSpins: int(st.freeSpins, 0, 0, 1e12),
        jackpots: int(st.jackpots, 0, 0, 1e12),
        bestMultiplier: num(st.bestMultiplier, 0, 0, 5000),
      },
      history: sanitizeHistory(raw.history),
      missions: Slots.progress.createDay(raw.missions?.date, raw.missions?.progress),
      achievements,
    };
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw !== null) {
        const data = JSON.parse(raw);
        return data?.version === VERSION ? sanitize(data) : defaults();
      }
      const legacy = JSON.parse(localStorage.getItem(LEGACY_KEY));
      if (legacy?.version !== 1) return defaults();
      const migrated = sanitize(legacy);
      save(migrated);
      return migrated;
    } catch (err) {
      return defaults();
    }
  }

  function save(data) {
    try {
      const payload = sanitize(data);
      localStorage.setItem(KEY, JSON.stringify(payload));
      return true;
    } catch (err) {
      return false; // приватный режим / переполнение — игра продолжает работать без сейва
    }
  }

  function reset() {
    try {
      localStorage.removeItem(KEY);
      localStorage.removeItem(LEGACY_KEY);
    } catch (err) {
      /* ignore */
    }
    return defaults();
  }

  Slots.state = { KEY, VERSION, defaults, sanitize, load, save, reset };
})();
