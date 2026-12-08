/* math.js — ленты барабанов, таблица выплат, 20 линий, оценка спина и Монте-Карло.
   Всё честно: стоп барабана — равномерная случайная позиция на ленте.
   Никаких near-miss подкруток: «напряжение» на последнем барабане решается только таймингом анимации. */
(function () {
  'use strict';
  const Slots = (window.Slots = window.Slots || {});

  const SYMBOLS = ['seven', 'diamond', 'bell', 'bar', 'cherry', 'lemon', 'plum', 'wild', 'scatter'];
  const PAY_SYMBOLS = ['seven', 'diamond', 'bell', 'bar', 'cherry', 'lemon', 'plum', 'wild'];

  // Выплаты на линию в единицах «ставка на линию».
  const PAYTABLE = {
    seven: { 3: 54, 4: 220, 5: 860 },
    diamond: { 3: 34, 4: 112, 5: 420 },
    bell: { 3: 22, 4: 78, 5: 320 },
    bar: { 3: 17, 4: 50, 5: 195 },
    cherry: { 3: 15, 4: 40, 5: 128 },
    lemon: { 3: 11, 4: 27, 5: 78 },
    plum: { 3: 8, 4: 22, 5: 62 },
    wild: { 3: 70, 4: 280, 5: 1700 },
  };

  // Скаттер платит от ОБЩЕЙ ставки и запускает фриспины.
  const SCATTER_PAY = { 3: 2, 4: 10, 5: 50 };

  // 20 фиксированных линий: для каждого барабана индекс ряда (0 — верх, 2 — низ).
  const LINES = [
    [1, 1, 1, 1, 1],
    [0, 0, 0, 0, 0],
    [2, 2, 2, 2, 2],
    [0, 1, 0, 1, 0],
    [1, 0, 1, 0, 1],
    [2, 1, 2, 1, 2],
    [1, 2, 1, 2, 1],
    [0, 0, 1, 0, 0],
    [2, 2, 1, 2, 2],
    [1, 1, 0, 1, 1],
    [1, 1, 2, 1, 2],
    [0, 1, 1, 1, 0],
    [2, 1, 1, 1, 2],
    [0, 1, 2, 1, 0],
    [2, 1, 0, 1, 2],
    [1, 0, 0, 0, 1],
    [1, 2, 2, 2, 1],
    [0, 0, 1, 2, 2],
    [2, 2, 1, 0, 0],
    [2, 0, 2, 0, 2],
  ];

  // Ленты по 50 позиций (5 барабанов). Окно = 3 подряд с заворотом.
  const STRIPS = [
    ['cherry', 'lemon', 'bar', 'lemon', 'bar', 'wild', 'bar', 'bar', 'lemon', 'lemon', 'plum', 'plum', 'lemon', 'bell', 'seven', 'plum', 'cherry', 'bar', 'cherry', 'plum', 'plum', 'cherry', 'scatter', 'bell', 'plum', 'cherry', 'lemon', 'seven', 'plum', 'cherry', 'plum', 'bar', 'plum', 'lemon', 'lemon', 'bell', 'diamond', 'bar', 'lemon', 'plum', 'plum', 'cherry', 'bell', 'lemon', 'diamond', 'diamond', 'plum', 'cherry', 'bell', 'cherry'],
    ['diamond', 'bar', 'cherry', 'plum', 'plum', 'plum', 'lemon', 'seven', 'seven', 'scatter', 'cherry', 'bar', 'diamond', 'bell', 'cherry', 'plum', 'wild', 'plum', 'lemon', 'lemon', 'cherry', 'bell', 'bell', 'lemon', 'bar', 'diamond', 'bar', 'seven', 'diamond', 'cherry', 'bar', 'bell', 'bell', 'bar', 'scatter', 'plum', 'cherry', 'bar', 'cherry', 'lemon', 'lemon', 'bell', 'plum', 'seven', 'lemon', 'diamond', 'plum', 'lemon', 'diamond', 'cherry'],
    ['bar', 'bell', 'seven', 'bar', 'wild', 'bell', 'diamond', 'diamond', 'cherry', 'diamond', 'scatter', 'plum', 'wild', 'diamond', 'bar', 'diamond', 'plum', 'seven', 'bar', 'bell', 'diamond', 'seven', 'lemon', 'diamond', 'cherry', 'seven', 'cherry', 'diamond', 'lemon', 'lemon', 'plum', 'cherry', 'plum', 'seven', 'bell', 'bar', 'bell', 'bar', 'lemon', 'bell', 'seven', 'plum', 'cherry', 'bell', 'seven', 'seven', 'bar', 'lemon', 'cherry', 'lemon'],
    ['plum', 'diamond', 'wild', 'lemon', 'bar', 'seven', 'cherry', 'seven', 'lemon', 'seven', 'bar', 'seven', 'seven', 'bell', 'lemon', 'seven', 'seven', 'cherry', 'diamond', 'plum', 'lemon', 'bell', 'cherry', 'diamond', 'diamond', 'bar', 'bell', 'bell', 'bar', 'bar', 'plum', 'seven', 'seven', 'bell', 'bell', 'cherry', 'bar', 'scatter', 'plum', 'bell', 'diamond', 'scatter', 'lemon', 'cherry', 'seven', 'wild', 'plum', 'diamond', 'seven', 'diamond'],
    ['plum', 'wild', 'cherry', 'lemon', 'cherry', 'seven', 'diamond', 'bar', 'scatter', 'diamond', 'seven', 'bar', 'diamond', 'bell', 'diamond', 'bell', 'cherry', 'seven', 'bell', 'seven', 'seven', 'plum', 'cherry', 'plum', 'diamond', 'seven', 'bar', 'seven', 'plum', 'seven', 'scatter', 'seven', 'bell', 'cherry', 'wild', 'bar', 'bar', 'lemon', 'seven', 'bar', 'bell', 'lemon', 'bell', 'diamond', 'lemon', 'seven', 'bell', 'lemon', 'diamond', 'seven'],
  ];

  const BET_LEVELS = [1, 2, 5, 10, 25, 50, 100];
  const LINES_COUNT = LINES.length;
  const MAX_WIN_X = 5000;
  const FREE_SPINS = { award: 10, retrigger: 5, multiplier: 2 };
  const ROWS = 3;

  function gridFromStops(stops) {
    return stops.map((pos, reel) => {
      const strip = STRIPS[reel];
      const out = [];
      for (let row = 0; row < ROWS; row++) out.push(strip[(pos + row) % strip.length]);
      return out;
    });
  }

  /* Оценка одной линии: непрерывная цепочка слева направо, минимум 3.
     Wild заменяет любой символ, кроме scatter; из возможных трактовок берём лучшую. */
  function evaluateLine(symbols, lineBet) {
    let best = null;
    for (const sym of PAY_SYMBOLS) {
      const pay = PAYTABLE[sym];
      if (!pay) continue;
      let count = 0;
      for (const s of symbols) {
        if (s === sym || s === 'wild') count++;
        else break;
      }
      if (count >= 3) {
        const win = pay[count] * lineBet;
        if (!best || win > best.win) best = { symbol: sym, count, win };
      }
    }
    return best;
  }

  function evaluateGrid(grid, totalBet) {
    const bet = Math.max(0, Number(totalBet) || 0);
    const lineBet = bet / LINES_COUNT;
    const lines = [];
    let lineWin = 0;

    LINES.forEach((rows, index) => {
      const positions = [];
      const symbols = rows.map((row, reel) => {
        positions.push([reel, row]);
        return grid[reel][row];
      });
      const hit = evaluateLine(symbols, lineBet);
      if (hit) {
        const entry = {
          index,
          line: index + 1,
          symbol: hit.symbol,
          count: hit.count,
          win: hit.win,
          positions: positions.slice(0, hit.count),
        };
        lines.push(entry);
        lineWin += hit.win;
      }
    });

    const scatterPositions = [];
    for (let reel = 0; reel < grid.length; reel++) {
      for (let row = 0; row < grid[reel].length; row++) {
        if (grid[reel][row] === 'scatter') scatterPositions.push([reel, row]);
      }
    }
    const scatterCount = scatterPositions.length;
    const scatterWin = scatterCount >= 3 ? (SCATTER_PAY[Math.min(scatterCount, 5)] || 0) * bet : 0;
    const freeSpinsAward = scatterCount >= 3 ? FREE_SPINS.award : 0;
    const win = Math.min(lineWin + scatterWin, bet * MAX_WIN_X);

    return {
      grid,
      lines,
      lineWin,
      scatter: { count: scatterCount, win: scatterWin, positions: scatterPositions },
      scatterWin,
      freeSpinsAward,
      win,
    };
  }

  function spin(totalBet) {
    const stops = STRIPS.map((strip) => Slots.rng.int(strip.length));
    const grid = gridFromStops(stops);
    const result = evaluateGrid(grid, totalBet);
    result.stops = stops;
    return result;
  }

  function round(v, digits) {
    const m = Math.pow(10, digits);
    return Math.round(v * m) / m;
  }

  /* Slots.simulate(100000) -> { rtp, hitRate, fsFrequency, maxWinX } */
  function simulate(n) {
    n = Math.max(1, Math.floor(Number(n) || 100000));
    const totalBet = BET_LEVELS[0] * LINES_COUNT; // 20 монет: целая ставка на линию
    let wagered = 0;
    let won = 0;
    let hits = 0;
    let triggers = 0;
    let maxWinX = 0;
    let freeSpinsPlayed = 0;

    for (let i = 0; i < n; i++) {
      wagered += totalBet;
      const base = spin(totalBet);
      let win = base.win;

      if (base.freeSpinsAward) {
        triggers++;
        let remaining = base.freeSpinsAward;
        let guard = 0;
        while (remaining > 0 && guard < 2000) {
          remaining--;
          guard++;
          freeSpinsPlayed++;
          const fs = spin(totalBet);
          win += Math.min(fs.win * FREE_SPINS.multiplier, totalBet * MAX_WIN_X);
          if (fs.freeSpinsAward) remaining += FREE_SPINS.retrigger;
        }
      }

      win = Math.min(win, totalBet * MAX_WIN_X);
      won += win;
      if (win > 0) hits++;
      if (win / totalBet > maxWinX) maxWinX = win / totalBet;
    }

    return {
      rtp: round(won / wagered, 4),
      hitRate: round(hits / n, 4),
      fsFrequency: round(triggers / n, 4),
      maxWinX: round(maxWinX, 1),
    };
  }

  Slots.math = {
    SYMBOLS,
    PAY_SYMBOLS,
    PAYTABLE,
    SCATTER_PAY,
    LINES,
    STRIPS,
    BET_LEVELS,
    LINES_COUNT,
    MAX_WIN_X,
    FREE_SPINS,
    gridFromStops,
    evaluateLine,
    evaluateGrid,
    spin,
    simulate,
  };
  // Экспорт для отладки: Slots.simulate(100000)
  Slots.simulate = simulate;
})();
