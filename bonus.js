/* bonus.js — фриспины, гэмбл и тиры джекпот-празднования. */
(function () {
  'use strict';
  const Slots = (window.Slots = window.Slots || {});

  // Тиры считаются от множителя выигрыша к общей ставке.
  const JACKPOT_TIERS = [
    { id: 'epic', min: 200, label: 'EPIC WIN', hint: '×200 и выше' },
    { id: 'mega', min: 50, label: 'MEGA WIN', hint: '×50 и выше' },
    { id: 'big', min: 10, label: 'BIG WIN', hint: '×10 и выше' },
  ];

  function tierFor(multiplier) {
    const m = Number(multiplier) || 0;
    for (const tier of JACKPOT_TIERS) {
      if (m >= tier.min) return tier;
    }
    return null;
  }

  function createFreeSpins() {
    const s = {
      active: false,
      remaining: 0,
      multiplier: Slots.math ? Slots.math.FREE_SPINS.multiplier : 2,
      totalWon: 0,
      played: 0,
      retriggers: 0,
    };
    return {
      get state() {
        return s;
      },
      get active() {
        return s.active;
      },
      start(award) {
        s.active = true;
        s.remaining = award || 10;
        s.totalWon = 0;
        s.played = 0;
        s.retriggers = 0;
        return s;
      },
      add(n) {
        s.remaining += n;
        s.retriggers++;
        return s;
      },
      consume() {
        s.remaining = Math.max(0, s.remaining - 1);
        s.played++;
        if (!s.remaining) s.active = false;
        return s;
      },
      credit(win) {
        s.totalWon += Number(win) || 0;
        return s;
      },
      stop() {
        s.active = false;
        s.remaining = 0;
        return s;
      },
    };
  }

  function createGamble(amount, maxSteps) {
    const limit = maxSteps || 5;
    let stake = Math.max(0, Math.floor(Number(amount) || 0));
    let steps = 0;
    let done = false;
    return {
      get stake() {
        return stake;
      },
      get steps() {
        return steps;
      },
      get maxSteps() {
        return limit;
      },
      get done() {
        return done;
      },
      pick(color) {
        if (done || stake <= 0) return { win: false, result: null, stake, steps, done: true };
        const result = Slots.rng.int(2) === 0 ? 'red' : 'black';
        const win = result === color;
        if (win) {
          steps++;
          stake *= 2;
          if (steps >= limit) done = true;
        } else {
          stake = 0;
          done = true;
        }
        return { win, result, stake, steps, done };
      },
      collect() {
        done = true;
        return stake;
      },
    };
  }

  Slots.bonus = { JACKPOT_TIERS, tierFor, createFreeSpins, createGamble };
})();
