/* rng.js — честный генератор случайных чисел + утилита Монте-Карло.
   Источник: crypto.getRandomValues, если доступен, иначе Math.random.
   Никаких подкруток и near-miss: результат спина полностью случаен. */
(function () {
  'use strict';
  const Slots = (window.Slots = window.Slots || {});
  const cryptoObj = typeof crypto !== 'undefined' && crypto.getRandomValues ? crypto : null;
  let buffer = null;
  let cursor = 0;

  function refill() {
    if (cryptoObj) {
      buffer = new Uint32Array(512);
      cryptoObj.getRandomValues(buffer);
      cursor = 0;
    } else {
      buffer = null;
    }
  }

  function uint32() {
    if (!buffer || cursor >= buffer.length) refill();
    if (buffer) return buffer[cursor++];
    return (Math.random() * 0x100000000) >>> 0;
  }

  /* Равномерное целое 0..n-1 без смещения (rejection sampling). */
  function int(n) {
    if (!Number.isFinite(n) || n <= 0) return 0;
    n = Math.floor(n);
    const limit = Math.floor(0x100000000 / n) * n;
    let x;
    do {
      x = uint32();
    } while (x >= limit);
    return x % n;
  }

  function random() {
    return uint32() / 0x100000000;
  }

  function pick(list) {
    if (!list || !list.length) return undefined;
    return list[int(list.length)];
  }

  function weighted(entries, weightOf) {
    const weight = weightOf || ((e) => e.weight);
    let total = 0;
    for (const e of entries) total += Math.max(0, weight(e));
    if (total <= 0) return entries.length ? entries[0] : undefined;
    let roll = random() * total;
    for (const e of entries) {
      roll -= Math.max(0, weight(e));
      if (roll < 0) return e;
    }
    return entries[entries.length - 1];
  }

  function shuffle(list) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = int(i + 1);
      const tmp = list[i];
      list[i] = list[j];
      list[j] = tmp;
    }
    return list;
  }

  /* Монте-Карло: runs прогонов trial(i) -> { average, min, max, sum } числовых результатов. */
  function monteCarlo(runs, trial) {
    runs = Math.max(1, Math.floor(runs));
    let sum = 0;
    let min = Infinity;
    let max = -Infinity;
    for (let i = 0; i < runs; i++) {
      const v = Number(trial(i)) || 0;
      sum += v;
      if (v < min) min = v;
      if (v > max) max = v;
    }
    return { runs, sum, average: sum / runs, min, max };
  }

  Slots.rng = { int, random, pick, weighted, shuffle, monteCarlo, hasCrypto: !!cryptoObj };
})();
