/* reels.js — отрисовка барабанов, SVG-символы и анимация остановки.
   Один requestAnimationFrame на всё вращение; анимируются только transform и opacity. */
(function () {
  'use strict';
  const Slots = (window.Slots = window.Slots || {});

  const LABELS = {
    seven: 'Семь',
    diamond: 'Алмаз',
    bell: 'Колокол',
    bar: 'Бар',
    cherry: 'Вишня',
    lemon: 'Лимон',
    plum: 'Слива',
    wild: 'Wild',
    scatter: 'Scatter',
  };

  const SVG = {
    seven:
      '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M13 11h40L30 55H19l19-34H13z" fill="#f6c453"/><path d="M13 11h40l-3 7H16z" fill="#fff" opacity=".4"/><path d="M34 20h15L30 55h-6z" fill="#c98a1e" opacity=".4"/></svg>',
    diamond:
      '<svg viewBox="0 0 64 64" aria-hidden="true"><polygon points="32,7 55,27 32,57 9,27" fill="#5eead4"/><polygon points="32,7 55,27 32,36 9,27" fill="#a7f3d0" opacity=".75"/><polygon points="9,27 32,36 32,57" fill="#0d9488" opacity=".6"/><path d="M22 20l7-6" stroke="#fff" stroke-width="3.5" stroke-linecap="round" opacity=".6"/></svg>',
    bell:
      '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 8c-3.3 0-6 2.7-6 6v1.6C18.5 18.6 14 26 14 35v5l-5 7v4h46v-4l-5-7v-5c0-9-4.5-16.4-12-19.4V14c0-3.3-2.7-6-6-6z" fill="#fbbf24"/><rect x="12" y="47" width="40" height="6" rx="3" fill="#d97706"/><circle cx="32" cy="57" r="4" fill="#b45309"/><path d="M26 20c-5 4-7 9-7 15" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".5"/></svg>',
    bar:
      '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="8" y="13" width="48" height="11" rx="5.5" fill="#f1f5f9"/><rect x="13" y="27" width="38" height="11" rx="5.5" fill="#cbd5e1"/><rect x="8" y="41" width="48" height="11" rx="5.5" fill="#94a3b8"/><rect x="13" y="16" width="24" height="3" rx="1.5" fill="#fff" opacity=".7"/><rect x="18" y="30" width="18" height="3" rx="1.5" fill="#fff" opacity=".5"/></svg>',
    cherry:
      '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M31 15c-3 9-9 13-9 21M31 15c3 8 11 13 11 23" stroke="#4ade80" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M31 15c-1-5 4-9 10-8" stroke="#22c55e" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="20" cy="43" r="11" fill="#fb7185"/><circle cx="44" cy="45" r="11" fill="#f43f5e"/><circle cx="16" cy="39" r="3.4" fill="#fff" opacity=".45"/><circle cx="40" cy="41" r="3.4" fill="#fff" opacity=".38"/></svg>',
    lemon:
      '<svg viewBox="0 0 64 64" aria-hidden="true"><ellipse cx="30" cy="37" rx="20" ry="13" transform="rotate(-16 30 37)" fill="#fde047"/><ellipse cx="28" cy="33" rx="11" ry="5" transform="rotate(-16 28 33)" fill="#fef9c3" opacity=".65"/><path d="M45 21c6-5 13-3 14 2-5 1-9 3-11 7z" fill="#4ade80"/><path d="M16 27l4 5" stroke="#a16207" stroke-width="2.5" stroke-linecap="round" opacity=".5"/></svg>',
    plum:
      '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="39" r="18" fill="#a855f7"/><ellipse cx="25" cy="32" rx="6" ry="4" transform="rotate(-30 25 32)" fill="#fff" opacity=".32"/><path d="M32 23c1-7 6-11 13-11-1 8-6 12-13 11z" fill="#34d399"/><path d="M32 23c-2-6-7-9-12-8 1 7 5 10 12 8z" fill="#10b981"/><path d="M32 23v-7" stroke="#065f46" stroke-width="2" stroke-linecap="round"/></svg>',
    wild:
      '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="7" y="7" width="50" height="50" rx="15" fill="#6d28d9"/><rect x="7" y="7" width="50" height="50" rx="15" fill="none" stroke="#e9d5ff" stroke-width="2" opacity=".7"/><path d="M32 13l4.2 11.2L48 28.5l-11.8 4.3L32 44l-4.2-11.2L16 28.5l11.8-4.3z" fill="#f5d0fe"/><text x="32" y="52" text-anchor="middle" font-family="system-ui, sans-serif" font-size="8" font-weight="800" letter-spacing="1" fill="#f5d0fe">WILD</text><circle cx="47" cy="17" r="2.5" fill="#f0abfc"/><circle cx="17" cy="45" r="2" fill="#f0abfc"/></svg>',
    scatter:
      '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 4c2 14 12 24 28 28-16 4-26 14-28 28-2-14-12-24-28-28 16-4 26-14 28-28z" fill="#fbbf24"/><circle cx="32" cy="32" r="9" fill="#fff7ed"/><circle cx="32" cy="32" r="5" fill="#b45309"/><circle cx="50" cy="13" r="2.5" fill="#fde68a"/><circle cx="14" cy="51" r="2" fill="#fde68a"/></svg>',
  };

  const SPIN_CELLS = 12;
  let root = null;
  let reels = [];
  let cellH = 64;
  let rafId = 0;
  let spinning = false;
  let currentGrid = null;

  function prefersReduce() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function symbolMarkup(name) {
    const label = LABELS[name] || name;
    return '<span class="symbol symbol--' + name + '" role="img" aria-label="' + label + '">' + (SVG[name] || '') + '</span>';
  }

  function cellMarkup(name) {
    return '<div class="cell"><span class="cell__glow" aria-hidden="true"></span>' + symbolMarkup(name) + '</div>';
  }

  function measure() {
    if (!reels.length) return;
    const h = reels[0].el.getBoundingClientRect().height;
    if (h > 0) {
      cellH = h / 3;
      root.style.setProperty('--cell-h', cellH + 'px');
    }
  }

  function init(el) {
    root = el;
    root.innerHTML = '';
    reels = [];
    for (let i = 0; i < 5; i++) {
      const reel = document.createElement('div');
      reel.className = 'reel';
      reel.dataset.reel = String(i);
      const strip = document.createElement('div');
      strip.className = 'reel__strip';
      reel.appendChild(strip);
      root.appendChild(reel);
      reels.push({ el: reel, strip, stopped: true, start: 0, duration: 0, target: 0, result: null, timeout: 0 });
    }
    measure();
    setGrid([
      ['plum', 'lemon', 'cherry'],
      ['bell', 'seven', 'bar'],
      ['diamond', 'cherry', 'plum'],
      ['lemon', 'wild', 'bell'],
      ['bar', 'diamond', 'seven'],
    ]);
  }

  function setReel(index, symbols) {
    const r = reels[index];
    if (!r) return;
    r.strip.style.transform = 'translate3d(0,0,0)';
    r.strip.innerHTML = symbols.map(cellMarkup).join('');
    r.stopped = true;
    r.el.classList.remove('is-spinning', 'is-settling');
  }

  function setGrid(grid) {
    if (!grid) return;
    grid.forEach((col, i) => setReel(i, col));
    currentGrid = grid.map((col) => col.slice());
  }

  function easeOutCubic(p) {
    return 1 - Math.pow(1 - p, 3);
  }

  function spin(grid, opts) {
    if (!reels.length) return;
    opts = opts || {};
    if (rafId) cancelAnimationFrame(rafId);
    measure();
    spinning = true;
    const reduce = prefersReduce();
    const turbo = !!opts.turbo;
    const base = reduce ? 300 : turbo ? 760 : 1450;
    const stagger = reduce ? 60 : turbo ? 80 : 165;
    const now = performance.now();

    reels.forEach((r, i) => {
      if (r.timeout) clearTimeout(r.timeout);
      const prev = currentGrid ? currentGrid[i] : ['plum', 'lemon', 'cherry'];
      const strip = Slots.math.STRIPS[i];
      const offset = Slots.rng.int(strip.length);
      const stream = [];
      for (let k = 0; k < SPIN_CELLS; k++) stream.push(strip[(offset + k) % strip.length]);
      const result = grid[i];
      const cells = prev.concat(stream, result, [result[0]]);

      r.strip.innerHTML = cells.map(cellMarkup).join('');
      r.strip.style.transform = 'translate3d(0,0,0)';
      r.el.classList.add('is-spinning');
      r.el.classList.remove('is-settling');
      r.stopped = false;
      r.start = now;
      r.duration = base + i * stagger + (i === 4 && !reduce ? 220 : 0);
      r.target = (prev.length + SPIN_CELLS) * cellH;
      r.result = result;
    });

    function step(t) {
      for (let i = 0; i < reels.length; i++) {
        const r = reels[i];
        if (r.stopped) continue;
        const p = Math.min(1, (t - r.start) / r.duration);
        const y = -r.target * easeOutCubic(p);
        r.strip.style.transform = 'translate3d(0,' + y.toFixed(2) + 'px,0)';
        if (p >= 1) {
          r.stopped = true;
          r.el.classList.remove('is-spinning');
          if (!reduce) {
            r.el.classList.add('is-settling');
            r.timeout = setTimeout(() => {
              r.el.classList.remove('is-settling');
              r.timeout = 0;
            }, 300);
          }
          r.strip.innerHTML = r.result.map(cellMarkup).join('');
          r.strip.style.transform = 'translate3d(0,0,0)';
          if (opts.onReelStop) opts.onReelStop(i);
        }
      }
      if (reels.every((r) => r.stopped)) {
        spinning = false;
        rafId = 0;
        currentGrid = grid.map((col) => col.slice());
        if (opts.onComplete) opts.onComplete();
        return;
      }
      rafId = requestAnimationFrame(step);
    }

    rafId = requestAnimationFrame(step);
  }

  function clearHighlight() {
    for (const r of reels) {
      for (const cell of r.strip.children) {
        cell.classList.remove('cell--win', 'cell--win-stack', 'cell--scatter');
      }
    }
  }

  function highlight(result) {
    clearHighlight();
    if (!result) return;
    const counts = new Map();
    for (const line of result.lines || []) {
      for (const pos of line.positions) {
        const key = pos[0] + ':' + pos[1];
        counts.set(key, (counts.get(key) || 0) + 1);
      }
    }
    for (const entry of counts) {
      const parts = entry[0].split(':');
      const reel = reels[Number(parts[0])];
      const cell = reel && reel.strip.children[Number(parts[1])];
      if (cell) {
        cell.classList.add('cell--win');
        if (entry[1] > 1) cell.classList.add('cell--win-stack');
      }
    }
    if (result.scatter && result.scatter.count >= 3) {
      for (const pos of result.scatter.positions) {
        const reel = reels[pos[0]];
        const cell = reel && reel.strip.children[pos[1]];
        if (cell) cell.classList.add('cell--scatter');
      }
    }
  }

  function isSpinning() {
    return spinning;
  }

  Slots.reels = {
    init,
    spin,
    setGrid,
    highlight,
    clearHighlight,
    measure,
    isSpinning,
    symbolMarkup,
    SVG,
    LABELS,
  };
})();
