/* math.js — ленты барабанов, таблица выплат, 20 линий, оценка спина и Монте-Карло.
   Всё честно: стоп барабана — равномерная случайная позиция на ленте.
   Никаких near-miss подкруток: «напряжение» на последнем барабане решается только таймингом анимации. */
(function () {
  'use strict';
  const Slots = (window.Slots = window.Slots || {});

  const PAY_SYMBOLS = ['crown', 'seven', 'diamond', 'bell', 'bar', 'cherry', 'lemon', 'clover', 'plum', 'wild'];
  const SYMBOLS = [...PAY_SYMBOLS, 'scatter'];
  const MINI_WIN_X = 100;

  // Выплаты на линию в единицах «ставка на линию».
  const PAYTABLE = {
    crown: { 3: 120, 4: 500, 5: 2000 },
    seven: { 3: 54, 4: 220, 5: 780 },
    diamond: { 3: 34, 4: 112, 5: 420 },
    bell: { 3: 22, 4: 78, 5: 320 },
    bar: { 3: 17, 4: 50, 5: 195 },
    cherry: { 3: 15, 4: 40, 5: 128 },
    lemon: { 3: 11, 4: 27, 5: 78 },
    clover: { 3: 6, 4: 16, 5: 48 },
    plum: { 3: 5, 4: 13, 5: 40 },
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

  // Ленты по 50 позиций; Scatter разнесены, чтобы не выпадать дважды в одном окне.
  const STRIPS = [
    ['plum', 'cherry', 'lemon', 'clover', 'bar', 'cherry', 'diamond', 'clover', 'cherry', 'plum', 'bell', 'cherry', 'lemon', 'plum', 'cherry', 'bar', 'seven', 'lemon', 'lemon', 'scatter', 'plum', 'bell', 'seven', 'cherry', 'plum', 'lemon', 'lemon', 'plum', 'clover', 'wild', 'plum', 'cherry', 'bar', 'clover', 'plum', 'lemon', 'plum', 'bar', 'clover', 'crown', 'cherry', 'diamond', 'plum', 'cherry', 'bell', 'lemon', 'cherry', 'plum', 'bar', 'lemon'],
    ['bar', 'plum', 'cherry', 'diamond', 'bell', 'clover', 'plum', 'plum', 'seven', 'cherry', 'lemon', 'bar', 'bell', 'lemon', 'plum', 'cherry', 'clover', 'bar', 'lemon', 'crown', 'clover', 'plum', 'bell', 'wild', 'cherry', 'diamond', 'cherry', 'scatter', 'plum', 'lemon', 'cherry', 'bell', 'lemon', 'seven', 'cherry', 'lemon', 'crown', 'diamond', 'bar', 'cherry', 'seven', 'lemon', 'cherry', 'lemon', 'clover', 'plum', 'seven', 'bar', 'lemon', 'diamond'],
    ['lemon', 'bar', 'bell', 'lemon', 'seven', 'cherry', 'bar', 'plum', 'lemon', 'clover', 'cherry', 'lemon', 'wild', 'diamond', 'plum', 'bell', 'seven', 'crown', 'diamond', 'cherry', 'lemon', 'plum', 'seven', 'bell', 'cherry', 'bell', 'bar', 'bar', 'cherry', 'seven', 'clover', 'cherry', 'lemon', 'crown', 'lemon', 'scatter', 'plum', 'bell', 'diamond', 'plum', 'cherry', 'seven', 'wild', 'clover', 'cherry', 'diamond', 'seven', 'bar', 'diamond', 'clover'],
    ['seven', 'clover', 'scatter', 'seven', 'cherry', 'bell', 'diamond', 'seven', 'plum', 'bell', 'bar', 'seven', 'lemon', 'clover', 'bell', 'diamond', 'crown', 'scatter', 'diamond', 'bar', 'cherry', 'bell', 'diamond', 'seven', 'bell', 'bar', 'cherry', 'crown', 'seven', 'lemon', 'scatter', 'wild', 'plum', 'bar', 'lemon', 'plum', 'diamond', 'wild', 'seven', 'diamond', 'clover', 'cherry', 'plum', 'lemon', 'crown', 'cherry', 'bell', 'seven', 'bar', 'seven'],
    ['scatter', 'seven', 'seven', 'cherry', 'clover', 'seven', 'bell', 'seven', 'crown', 'lemon', 'seven', 'diamond', 'scatter', 'seven', 'bar', 'bell', 'wild', 'cherry', 'crown', 'bar', 'wild', 'lemon', 'seven', 'crown', 'bell', 'seven', 'cherry', 'bar', 'bell', 'diamond', 'plum', 'seven', 'diamond', 'clover', 'lemon', 'plum', 'diamond', 'scatter', 'cherry', 'bar', 'diamond', 'plum', 'bar', 'clover', 'diamond', 'lemon', 'cherry', 'crown', 'bell', 'bell'],
  ];

  const BET_LEVELS = [1, 2, 5, 10, 25, 50, 100];
  const LINES_COUNT = LINES.length;
  const MAX_WIN_X = 5000;
  const FREE_SPINS = { award: 10, retrigger: 5, trail: [2, 3, 5], step: 4, stickyReel: 2 };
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
    let wilds = 0;
    while (symbols[wilds] === 'wild') wilds++;
    const wild = wilds >= 3 ? { symbol: 'wild', count: wilds, win: PAYTABLE.wild[wilds] * lineBet } : null;
    const symbol = symbols[wilds];
    const pay = PAYTABLE[symbol];
    if (!pay) return wild;
    let count = wilds + 1;
    while (symbols[count] === symbol || symbols[count] === 'wild') count++;
    if (count < 3) return wild;
    const win = pay[count] * lineBet;
    return wild && wild.win >= win ? wild : { symbol, count, win };
  }

  function evaluateGrid(grid, totalBet) {
    const bet = Math.max(0, Number(totalBet) || 0);
    const lineBet = bet / LINES_COUNT;
    const lines = [];
    let lineWin = 0;
    let miniWin = 0;

    LINES.forEach((rows, index) => {
      const symbols = rows.map((row, reel) => grid[reel][row]);
      const hit = evaluateLine(symbols, lineBet);
      if (hit) {
        const mini = hit.symbol === 'crown' && hit.count === 5 && symbols.every((symbol) => symbol === 'crown');
        const win = mini ? MINI_WIN_X * bet : hit.win;
        lines.push({
          ...hit,
          index,
          line: index + 1,
          win,
          mini,
          positions: rows.slice(0, hit.count).map((row, reel) => [reel, row]),
        });
        lineWin += win;
        if (mini) miniWin += win;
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
      miniWin,
      scatter: { count: scatterCount, win: scatterWin, positions: scatterPositions },
      scatterWin,
      freeSpinsAward,
      win,
    };
  }

  function spin(totalBet, sticky) {
    const stops = STRIPS.map((strip) => Slots.rng.int(strip.length));
    const grid = gridFromStops(stops);
    if (sticky) sticky.forEach((held, row) => {
      if (held) grid[FREE_SPINS.stickyReel][row] = 'wild';
    });
    const result = evaluateGrid(grid, totalBet);
    result.stops = stops;
    return result;
  }

  function createFreeSpins(bet, base) {
    const rules = FREE_SPINS;
    const state = {
      remaining: base.freeSpinsAward,
      played: 0,
      retriggers: 0,
      totalWon: 0,
      sticky: Array(ROWS).fill(false),
      get active() { return this.remaining > 0; },
      get multiplier() { return rules.trail[Math.min(rules.trail.length - 1, Math.floor(this.played / rules.step))]; },
    };
    return {
      state,
      spin: () => spin(bet, state.sticky),
      settle(result) {
        const mult = state.multiplier;
        const cap = Math.max(0, bet * MAX_WIN_X - base.win - state.totalWon);
        const uncapped = (result.win - result.miniWin) * mult + result.miniWin;
        const win = Math.min(uncapped, cap);
        state.totalWon += win;
        state.played++;
        state.remaining--;
        if (result.freeSpinsAward) {
          state.remaining += rules.retrigger;
          state.retriggers++;
        }
        result.grid[rules.stickyReel].forEach((symbol, row) => {
          if (symbol === 'wild') state.sticky[row] = true;
        });
        return {
          ...result,
          win,
          capped: win < uncapped,
          multiplier: mult,
          lineWin: (result.lineWin - result.miniWin) * mult + result.miniWin,
          lines: result.lines.map((line) => line.mini ? line : { ...line, win: line.win * mult }),
          scatterWin: result.scatterWin * mult,
          scatter: { ...result.scatter, win: result.scatterWin * mult },
        };
      },
    };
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

    for (let i = 0; i < n; i++) {
      wagered += totalBet;
      const base = spin(totalBet);
      let win = base.win;

      if (base.freeSpinsAward) {
        triggers++;
        const free = createFreeSpins(totalBet, base);
        while (free.state.active) free.settle(free.spin());
        win += free.state.totalWon;
      }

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
    MINI_WIN_X,
    FREE_SPINS,
    gridFromStops,
    evaluateLine,
    evaluateGrid,
    spin,
    createFreeSpins,
    simulate,
  };
  // Экспорт для отладки: Slots.simulate(100000)
  Slots.simulate = simulate;
})();
