/* bonus.js — гэмбл и тиры джекпот-празднования. */
(function () {
  'use strict';
  const Slots = (window.Slots = window.Slots || {});

  // Тиры считаются от множителя выигрыша к общей ставке.
  const JACKPOT_TIERS = [
    { id: 'mini', label: 'MINI JACKPOT', hint: '5 натуральных корон · ×' + Slots.math.MINI_WIN_X },
    { id: 'epic', min: 200, label: 'EPIC WIN', hint: '×200 и выше' },
    { id: 'mega', min: 50, label: 'MEGA WIN', hint: '×50 и выше' },
    { id: 'big', min: 10, label: 'BIG WIN', hint: '×10 и выше' },
  ];

  function tierFor(multiplier, mini) {
    const m = Number(multiplier) || 0;
    for (const tier of JACKPOT_TIERS) {
      if (tier.id === 'mini' ? mini : m >= tier.min) return tier;
    }
    return null;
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

  Slots.bonus = { JACKPOT_TIERS, tierFor, createGamble };
})();
