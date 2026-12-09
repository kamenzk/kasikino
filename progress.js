/* progress.js — ежедневные задания и одноразовые достижения. */
(function () {
  'use strict';
  const Slots = window.Slots;

  const MISSIONS = {
    spins: { label: 'Сделать 20 платных спинов', goal: 20, reward: 250 },
    scatter: { label: 'Собрать 3 Scatter', goal: 3, reward: 150 },
    won: { label: 'Выиграть 500 монет суммарно', goal: 500, reward: 200 },
    free: { label: 'Сыграть 2 фриспина', goal: 2, reward: 300 },
    crown: { label: 'Поймать корону на барабанах', goal: 1, reward: 150 },
  };
  const ACHIEVEMENTS = {
    win: { label: 'Первый выигрыш', hint: 'Получить монеты за спин' },
    bonus: { label: 'Первый бонус', hint: 'Запустить фриспины с помощью Scatter' },
    big: { label: 'BIG WIN', hint: 'Получить выигрыш тира BIG' },
    mega: { label: 'MEGA WIN', hint: 'Получить выигрыш тира MEGA' },
    epic: { label: 'EPIC WIN', hint: 'Получить выигрыш тира EPIC' },
    spins1000: { label: '1000 спинов', hint: 'Сделать 1000 платных спинов' },
    jackpots5: { label: '5 джекпотов', hint: 'Поймать 5 выигрышей любого джекпот-тира' },
    streak50: { label: 'Серия 50', hint: 'Сделать 50 платных спинов за один сеанс игры' },
    maxBet: { label: 'Максимальная ставка', hint: 'Сыграть на самой высокой ставке' },
    allMissions: { label: 'Все задания дня', hint: 'Выполнить все 3 задания за один день' },
  };

  function dayKey(now = new Date()) {
    const pad = (n) => String(n).padStart(2, '0');
    return now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());
  }

  function createDay(date, saved) {
    if (typeof date !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(date) || !Number.isFinite(Date.parse(date))) {
      date = dayKey();
      saved = null;
    }
    const ids = Object.keys(MISSIONS);
    const day = Date.parse(date) / 86400000;
    const progress = {};
    for (let i = 0; i < 3; i++) {
      const id = ids[((day + i * 2) % ids.length + ids.length) % ids.length];
      const n = saved && saved[id];
      progress[id] = Number.isFinite(n) ? Math.min(MISSIONS[id].goal, Math.max(0, Math.floor(n))) : 0;
    }
    return { date, progress };
  }

  function advance(missions, result, isFree) {
    const increments = {
      spins: isFree ? 0 : 1,
      scatter: result.scatter.count,
      won: result.win,
      free: isFree ? 1 : 0,
      crown: result.grid.some((col) => col.includes('crown')) ? 1 : 0,
    };
    const progress = missions.progress;
    let reward = 0;
    for (const id of Object.keys(progress)) {
      const mission = MISSIONS[id];
      if (progress[id] >= mission.goal) continue;
      progress[id] = Math.min(mission.goal, progress[id] + increments[id]);
      if (progress[id] === mission.goal) reward += mission.reward;
    }
    return reward;
  }

  function unlock(achievements, stats, missions, { tier, bonus, sessionSpins, maxBet }) {
    const qualifies = {
      win: stats.won > 0,
      bonus,
      big: tier === 'big',
      mega: tier === 'mega',
      epic: tier === 'epic',
      spins1000: stats.spins >= 1000,
      jackpots5: stats.jackpots >= 5,
      streak50: sessionSpins >= 50,
      maxBet,
      allMissions: Object.entries(missions.progress).every(([id, n]) => n >= MISSIONS[id].goal),
    };
    return Object.keys(ACHIEVEMENTS).filter((id) => {
      if (!qualifies[id] || achievements[id]) return false;
      achievements[id] = true;
      return true;
    });
  }

  Slots.progress = { MISSIONS, ACHIEVEMENTS, dayKey, createDay, advance, unlock };
})();
