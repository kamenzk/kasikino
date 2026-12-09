// Run: node slots/tools/check.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const store = new Map();
const context = vm.createContext({
  localStorage: {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value),
    removeItem: (key) => store.delete(key),
  },
});
context.window = context;
for (const name of ['rng', 'progress', 'state', 'math', 'bonus']) {
  const file = path.join(__dirname, '..', name + '.js');
  vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: file });
}
const { math, bonus, rng, progress, state, simulate } = context.Slots;
const { STRIPS, LINES, evaluateGrid, createFreeSpins, gridFromStops } = math;
const bet = 20;
const grid = ['plum', 'clover', 'lemon', 'cherry', 'bell'].map((s) => [s, 'crown', s]);
const mini = evaluateGrid(grid, bet);
assert.equal(mini.miniWin, bet * 100);
assert.equal(mini.win, bet * 100);
assert.equal(bonus.tierFor(mini.win / bet, true).id, 'mini');
assert.equal(bonus.tierFor(100).id, 'mega');
grid[2][1] = 'wild';
const substituted = evaluateGrid(grid, bet);
assert.equal(substituted.miniWin, 0);
assert.equal(substituted.win, mini.win);
assert.equal(math.evaluateLine(['wild', 'wild', 'wild', 'scatter', 'crown'], 1).symbol, 'wild');
assert.equal(LINES.length, 20);
assert.equal(STRIPS.length, 5);
for (const strip of STRIPS) {
  assert.equal(strip.length, 50);
  assert.ok(strip.includes('crown') && strip.includes('clover'));
  assert.ok(strip.filter((s) => s === 'crown').length < strip.filter((s) => s === 'seven').length);
}

const base = { win: 2 * bet, freeSpinsAward: 10 };
const free = createFreeSpins(bet, base);
assert.equal(free.settle(mini).win, mini.win);
assert.equal(free.settle(substituted).win, substituted.win * 2);
assert.equal(free.state.sticky[1], true);
const scatterStop = STRIPS[2].indexOf('scatter') - 1;
rng.int = (() => { let i = 0; return () => [0, 0, scatterStop, 0, 0][i++]; })();
assert.equal(gridFromStops([0, 0, scatterStop, 0, 0])[2][1], 'scatter');
assert.equal(free.spin().grid[2][1], 'wild');
const trigger = evaluateGrid(Array.from({ length: 5 }, (_, i) => [i < 3 ? 'scatter' : 'bar', 'wild', 'lemon']), bet);
assert.equal(trigger.freeSpinsAward, 10);
assert.equal(free.settle(trigger).multiplier, 2);
assert.equal(free.state.remaining, 12);
assert.equal(free.state.retriggers, 1);
const stages = [];
while (free.state.active) stages.push(free.settle(substituted).multiplier);
assert.deepEqual(stages, [2, 3, 3, 3, 3, 5, 5, 5, 5, 5, 5, 5]);
assert.equal(createFreeSpins(bet, base).state.sticky[1], false);
const capped = createFreeSpins(bet, { ...base, win: bet * 5000 - 1 });
assert.equal(capped.settle(mini).win, 1);
assert.equal(capped.settle(mini).win, 0);

const missions = progress.createDay('2026-12-09');
const nextDay = progress.createDay(progress.dayKey(new Date(2026, 11, 10, 0, 1)));
assert.equal(nextDay.date, '2026-12-10');
assert.equal(Object.keys(nextDay.progress).length, 3);
assert.notDeepEqual(Object.keys(nextDay.progress), Object.keys(missions.progress));
assert.ok(Object.values(nextDay.progress).every((n) => n === 0));
const hit = { win: 500, scatter: { count: 3 }, grid: [['crown']] };
let rewards = 0;
for (let i = 0; i < 20; i++) rewards += progress.advance(missions, hit, false);
for (let i = 0; i < 2; i++) rewards += progress.advance(missions, hit, true);
assert.equal(rewards, Object.keys(missions.progress).reduce((sum, id) => sum + progress.MISSIONS[id].reward, 0));
assert.equal(progress.advance(missions, hit, false), 0);
const achievements = {};
const stats = { won: 1, spins: 1000, jackpots: 5 };
const event = { tier: 'big', bonus: true, sessionSpins: 50, maxBet: true };
assert.equal(progress.unlock(achievements, stats, missions, event).length, 8);
assert.equal(progress.unlock(achievements, stats, missions, event).length, 0);
for (const tier of ['mega', 'epic']) assert.equal(progress.unlock(achievements, stats, missions, { ...event, tier })[0], tier);
assert.equal(Object.keys(achievements).length, 10);

const legacy = {
  version: 1, balance: 1234, betIndex: 6, turbo: true, theme: 'light', lastBonusAt: 1235,
  sound: { volume: .2, muted: true, hum: true }, stats: { spins: 786, wagered: 3432, won: 2334, bestWin: 600, lossStreak: 1, longestLoss: 17 },
  history: [{ t: 1230, bet, win: 100, x: 5, fs: false }],
};
store.set('slots.save.v1', JSON.stringify(legacy));
assert.equal(state.load().balance, 1234);
const migrated = JSON.parse(store.get('slots.save.v2'));
for (const key of ['balance', 'betIndex', 'turbo', 'theme', 'lastBonusAt', 'sound', 'history']) {
  assert.deepEqual(migrated[key], legacy[key]);
}
assert.deepEqual(migrated.stats, { ...legacy.stats, freeSpins: 0, jackpots: 0, bestMultiplier: 0 });
assert.equal(state.save({ ...migrated, missions, achievements }), true);
assert.equal(progress.advance(state.load().missions, hit, false), 0);
assert.equal(Object.keys(state.load().achievements).length, 10);
store.set('slots.save.v2', 'broken');
assert.equal(state.load().balance, 10000);
assert.equal(state.sanitize({ balance: { toString: null } }).balance, 10000);
state.reset();
assert.equal(state.load().balance, 10000);

// Same reproducible draw stream for release comparisons; game RNG is unchanged.
let seed = 20261209;
rng.int = (n) => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return Math.floor(seed / 2 ** 32 * n);
};
const sample = simulate(200000);
assert.ok(sample.rtp >= .97 && sample.rtp <= .978, 'RTP: ' + sample.rtp);
assert.ok(sample.hitRate >= .33 && sample.hitRate <= .40, 'hitRate: ' + sample.hitRate);
assert.ok(1 / sample.fsFrequency >= 100 && 1 / sample.fsFrequency <= 140, 'fsFrequency: ' + sample.fsFrequency);
assert.ok(sample.maxWinX <= 5000);
console.log('Slots.simulate(200000), seed 20261209:', sample);
console.log('OK: reels, Mini, free spins, cap, missions, achievements, migration');
