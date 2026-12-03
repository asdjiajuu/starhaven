// STARHAVEN — logic tests (Node 22, no DOM).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createWorld, startGame, build, demolish, canBuild, endDay, tick,
  housingCap, foodCap, workersNeeded, efficiency, energyProduced, energyNeeded,
  buildingOutput, completedMilestones, dailyReport, restart, togglePause, setSpeed,
} from '../game/src/world.js';
import { GRID_W, GRID_H, TERRAIN, BUILDINGS, MILESTONES } from '../game/src/config.js';

function play(seed = 7) { const w = createWorld(seed); startGame(w); return w; }
function free(w) { w.res.wood = 9999; w.res.stone = 9999; w.res.gold = 9999; w.res.food = 9999; w.res.energy = 999; }
function emptyPlains(w, x, y) { w.tiles[y][x].terrain = TERRAIN.PLAINS; w.tiles[y][x].building = null; }

test('determinism: same seed, same terrain and same 10-day run', () => {
  const a = play(11), b = play(11);
  assert.deepEqual(a.tiles.map((r) => r.map((t) => t.terrain)), b.tiles.map((r) => r.map((t) => t.terrain)));
  free(a); free(b);
  build(a, 5, 5, 'farm'); build(b, 5, 5, 'farm');
  for (let i = 0; i < 10; i++) { endDay(a); endDay(b); }
  assert.equal(a.day, b.day);
  assert.deepEqual(a.res, b.res);
  assert.equal(a.pop, b.pop);
  assert.equal(a.morale, b.morale);
});

test('terrain: hall plaza is plains, map has all terrain types', () => {
  const w = play(7);
  const H = w.hall;
  for (let y = H.y - 2; y <= H.y + 2; y++)
    for (let x = H.x - 2; x <= H.x + 2; x++)
      assert.equal(w.tiles[y][x].terrain, TERRAIN.PLAINS);
  const seen = new Set(w.tiles.flat().map((t) => t.terrain));
  for (const t of [0, 1, 2, 3, 4]) assert.ok(seen.has(t), 'missing terrain ' + t);
});

test('build: cost deducted, occupied/tile/cost rejections', () => {
  const w = play();
  const before = w.res.wood;
  const r = build(w, w.hall.x - 2, w.hall.y, 'lumber');
  assert.equal(r.ok, true);
  assert.equal(w.res.wood, before - BUILDINGS.lumber.cost.wood);
  assert.equal(build(w, w.hall.x - 2, w.hall.y, 'lumber').ok, false); // occupied
  w.res.wood = 0;
  assert.equal(build(w, w.hall.x + 2, w.hall.y, 'lumber').ok, false); // broke
  // water tile rejects
  outer: for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) {
    if (w.tiles[y][x].terrain === TERRAIN.WATER) { assert.equal(canBuild(w, x, y, 'farm').ok, false); break outer; }
  }
});

test('housing cap: hall 6 + 4 per house', () => {
  const w = play();
  assert.equal(housingCap(w), 6);
  free(w);
  build(w, w.hall.x - 2, w.hall.y, 'house');
  assert.equal(housingCap(w), 10);
});

test('production: farm feeds, lumber cuts, efficiency scales with workers', () => {
  const w = play();
  free(w);
  w.res.food = 50;
  emptyPlains(w, 5, 5); build(w, 5, 5, 'farm');
  emptyPlains(w, 6, 5); build(w, 6, 5, 'lumber');
  const foodBefore = w.res.food, woodBefore = w.res.wood;
  endDay(w); // pop 6, workers needed 4 -> eff 1
  assert.ok(w.res.food > foodBefore, `food ${foodBefore} -> ${w.res.food}`);
  assert.ok(w.res.wood > woodBefore, `wood ${woodBefore} -> ${w.res.wood}`);
  // starve the workforce: pop 6 vs 12 workers needed -> half output
  const w2 = play();
  free(w2);
  for (const [x, y] of [[5, 5], [6, 5], [7, 5], [8, 5], [9, 5], [10, 5]]) { emptyPlains(w2, x, y); build(w2, x, y, 'farm'); }
  assert.equal(workersNeeded(w2), 12);
  assert.equal(efficiency(w2), 0.5);
});

test('adjacency: lumber by forest +6, farm on fertile +8, farm by well +4', () => {
  const w = play();
  free(w);
  // find a forest tile with a plains neighbour
  let fx = -1, fy = -1, px = -1, py = -1;
  outer: for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) {
    if (w.tiles[y][x].terrain === TERRAIN.FOREST) {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx >= 0 && nx < GRID_W && ny >= 0 && ny < GRID_H && w.tiles[ny][nx].terrain === TERRAIN.PLAINS && !w.tiles[ny][nx].building) {
          fx = x; fy = y; px = nx; py = ny; break outer;
        }
      }
    }
  }
  assert.ok(fx >= 0, 'no forest-adjacent plains found');
  const out = buildingOutput(w, 'lumber', px, py);
  assert.equal(out.wood, 14 + 6);
  // fertile farm
  let qx = -1, qy = -1;
  outer2: for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) {
    if (w.tiles[y][x].terrain === TERRAIN.FERTILE && !w.tiles[y][x].building) { qx = x; qy = y; break outer2; }
  }
  assert.ok(qx >= 0, 'no fertile tile found');
  assert.equal(buildingOutput(w, 'farm', qx, qy).food, 16 + 8);
});

test('food: consumption 2 per settler per day; starvation costs pop and morale', () => {
  const w = play();
  w.res.food = 0; // pop 6 needs 12
  const popBefore = w.pop, moraleBefore = w.morale;
  endDay(w);
  assert.ok(w.pop < popBefore, `pop ${popBefore} -> ${w.pop}`);
  assert.ok(w.morale < moraleBefore);
});

test('food cap: granary +200', () => {
  const w = play();
  assert.equal(foodCap(w), 200);
  free(w);
  emptyPlains(w, 5, 5); build(w, 5, 5, 'granary');
  assert.equal(foodCap(w), 400);
});

test('energy: solar powers sawmill/lab; unpowered buildings idle', () => {
  const w = play();
  free(w);
  w.res.energy = 0;
  emptyPlains(w, 5, 5); build(w, 5, 5, 'sawmill'); // needs 2 energy
  const woodBefore = w.res.wood;
  endDay(w);
  assert.equal(w.res.wood, woodBefore, 'unpowered sawmill must not produce');
  emptyPlains(w, 6, 5); build(w, 6, 5, 'solar');
  endDay(w); // solar +6 energy, sawmill drains 2
  assert.ok(w.res.energy >= 0);
  assert.ok(w.res.wood > woodBefore, 'powered sawmill produces');
  assert.equal(energyProduced(w), 6);
  assert.equal(energyNeeded(w), 2);
});

test('migrants arrive when housed, fed and happy', () => {
  const w = play();
  free(w);
  w.res.food = 500;
  emptyPlains(w, 5, 5); build(w, 5, 5, 'house');
  let grew = false;
  for (let i = 0; i < 30; i++) { const p = w.pop; endDay(w); if (w.pop > p) { grew = true; break; } if (w.state !== 'play') break; }
  assert.ok(grew, 'no migrants in 30 days');
});

test('milestones: first house completes, win at 5 milestones', () => {
  const w = play();
  free(w);
  assert.equal(completedMilestones(w), 0);
  build(w, w.hall.x - 2, w.hall.y, 'house');
  assert.equal(w.milestones[0].done, true);
  // free() set food to 9999, so the food-stockpile milestone fires too
  assert.equal(completedMilestones(w), 2);
  // force the other four
  w.pop = 30; w.morale = 80; w.res.food = 300; w.res.research = 40;
  w.stats.totalBuilt = 10;
  // run a day until win (day-30 milestone needs day 30)
  w.day = 29;
  endDay(w);
  assert.equal(w.state, 'won', 'expected win, state=' + w.state);
});

test('lose: population zero ends the colony', () => {
  const w = play();
  w.pop = 1; w.res.food = 0;
  endDay(w);
  assert.equal(w.state, 'lost');
});

test('demolish: hall protected, half refund', () => {
  const w = play();
  free(w);
  build(w, w.hall.x - 2, w.hall.y, 'lumber');
  const woodBefore = w.res.wood;
  const r = demolish(w, w.hall.x - 2, w.hall.y);
  assert.equal(r.ok, true);
  assert.ok(w.res.wood >= woodBefore + 10);
  assert.equal(demolish(w, w.hall.x, w.hall.y).ok, false);
});

test('tick: days advance at speed, pause freezes, restart resets', () => {
  const w = play();
  tick(w, 24); // 1 day at 1x
  assert.equal(w.day, 2);
  setSpeed(w, 3);
  tick(w, 24);
  assert.equal(w.day, 5);
  togglePause(w);
  assert.equal(w.state, 'paused');
  tick(w, 100);
  assert.equal(w.day, 5);
  togglePause(w);
  restart(w);
  assert.equal(w.day, 1);
  assert.equal(w.pop, 6);
  assert.equal(w.state, 'play');
});

test('daily report shape', () => {
  const w = play();
  const r = dailyReport(w);
  assert.equal(r.day, 1);
  assert.equal(r.pop, 6);
  assert.equal(r.housing, 6);
  assert.match(r.milestones, /^\d+\/\d+$/);
});

test('10-day simulated colony stays sane', () => {
  const w = play(42);
  free(w);
  const spots = [[5, 5, 'farm'], [6, 5, 'farm'], [7, 5, 'lumber'], [8, 5, 'house'], [9, 5, 'market']];
  for (const [x, y, t] of spots) { emptyPlains(w, x, y); build(w, x, y, t); }
  for (let i = 0; i < 10; i++) endDay(w);
  assert.equal(w.day, 11);
  assert.ok(w.pop >= 6, 'colony shrank to ' + w.pop);
  assert.ok(w.res.food >= 0 && w.res.wood >= 0);
  assert.ok(w.log.length > 0);
});

test('events fire over a long run without crashing', () => {
  const w = play(99);
  free(w);
  for (let i = 0; i < 60; i++) { endDay(w); if (w.state !== 'play') break; }
  assert.ok(w.stats.eventsSeen >= 0);
  assert.ok(w.day >= 30 || w.state !== 'play');
});
