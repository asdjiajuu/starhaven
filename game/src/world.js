// STARHAVEN — pure deterministic colony-sim logic (no DOM, Node-testable).
import { mulberry32, hashSeed } from './rng.js';
import {
  GRID_W, GRID_H, TERRAIN, BUILDINGS, MILESTONES, WIN_MILESTONES,
  START, FOOD_CAP_BASE, DAY_SECONDS,
} from './config.js';

export const STATES = ['title', 'play', 'paused', 'won', 'lost'];

export function neighbors(x, y) {
  const out = [];
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = x + dx, ny = y + dy;
    if (nx >= 0 && nx < GRID_W && ny >= 0 && ny < GRID_H) out.push([nx, ny]);
  }
  return out;
}

export function genTerrain(seed) {
  const rnd = mulberry32(hashSeed('terrain:' + seed));
  const g = [];
  for (let y = 0; y < GRID_H; y++) {
    const row = [];
    for (let x = 0; x < GRID_W; x++) row.push(TERRAIN.PLAINS);
    g.push(row);
  }
  const blob = (terrain, count, size) => {
    for (let i = 0; i < count; i++) {
      let cx = 1 + Math.floor(rnd() * (GRID_W - 2));
      let cy = 1 + Math.floor(rnd() * (GRID_H - 2));
      for (let j = 0; j < size; j++) {
        g[cy][cx] = terrain;
        const d = Math.floor(rnd() * 4);
        cx = Math.min(GRID_W - 1, Math.max(0, cx + [1, -1, 0, 0][d]));
        cy = Math.min(GRID_H - 1, Math.max(0, cy + [0, 0, 1, -1][d]));
      }
    }
  };
  blob(TERRAIN.WATER, 2, 9);
  blob(TERRAIN.FOREST, 4, 12);
  blob(TERRAIN.ROCK, 3, 7);
  blob(TERRAIN.FERTILE, 3, 8);
  // Clear a plaza around the town hall so the opening is always buildable.
  const hx = Math.floor(GRID_W / 2), hy = Math.floor(GRID_H / 2);
  for (let y = hy - 2; y <= hy + 2; y++)
    for (let x = hx - 2; x <= hx + 2; x++)
      if (x >= 0 && x < GRID_W && y >= 0 && y < GRID_H) g[y][x] = TERRAIN.PLAINS;
  return g;
}

export function createWorld(seed = 7) {
  const terrain = genTerrain(seed);
  const tiles = terrain.map((row) => row.map((t) => ({ terrain: t, building: null })));
  const hx = Math.floor(GRID_W / 2), hy = Math.floor(GRID_H / 2);
  tiles[hy][hx].building = { type: 'hall', hp: 100 };
  const w = {
    seed, state: 'title', day: 1, dayFrac: 0, speed: 1,
    res: { wood: START.wood, stone: START.stone, food: START.food, gold: START.gold, energy: START.energy, research: 0 },
    pop: START.pop, morale: START.morale,
    tiles, hall: { x: hx, y: hy },
    log: [{ day: 1, text: 'Landing party touches down. The Town Hall is raised — build a colony!' }],
    events: [],
    milestones: MILESTONES.map((m) => ({ id: m.id, done: false })),
    stats: { totalBuilt: 0, built: {}, daysSurvived: 0, migrants: 0, eventsSeen: 0 },
    selected: null, buildChoice: null, lastEvent: null, blightDays: 0,
    _rnd: mulberry32(hashSeed('world:' + seed)),
    _dayCount: 0,
  };
  return w;
}

export function housingCap(w) {
  let cap = 6; // town hall
  forEachBuilding(w, (b) => { if (b.type === 'house') cap += 4; });
  return cap;
}
export function foodCap(w) {
  let cap = FOOD_CAP_BASE;
  forEachBuilding(w, (b) => { if (b.type === 'granary') cap += 200; });
  return cap;
}
export function forEachBuilding(w, fn) {
  for (let y = 0; y < GRID_H; y++)
    for (let x = 0; x < GRID_W; x++) {
      const b = w.tiles[y][x].building;
      if (b) fn(b, x, y);
    }
}
export function workersNeeded(w) {
  let n = 0;
  forEachBuilding(w, (b) => { const def = BUILDINGS[b.type]; if (def) n += def.workers; });
  return n;
}
export function energyProduced(w) {
  let e = 0;
  forEachBuilding(w, (b) => { if (b.type === 'solar') e += 6; });
  return e;
}
export function energyNeeded(w) {
  let e = 0;
  forEachBuilding(w, (b) => { const def = BUILDINGS[b.type]; if (def && def.needsEnergy) e += def.needsEnergy; });
  return e;
}
export function efficiency(w) {
  const need = workersNeeded(w);
  if (need === 0) return 1;
  return Math.min(1, w.pop / need);
}
export function energyBanked(w) {
  return w.res.energy;
}

// Daily output of one building (before worker efficiency), with adjacency.
export function buildingOutput(w, type, x, y) {
  const def = BUILDINGS[type];
  if (!def || !def.produces) return {};
  const out = { ...def.produces };
  const tile = w.tiles[y][x];
  if (type === 'lumber' && neighbors(x, y).some(([nx, ny]) => w.tiles[ny][nx].terrain === TERRAIN.FOREST)) out.wood = (out.wood || 0) + 6;
  if (type === 'quarry' && neighbors(x, y).some(([nx, ny]) => w.tiles[ny][nx].terrain === TERRAIN.ROCK)) out.stone = (out.stone || 0) + 5;
  if (type === 'farm') {
    if (tile.terrain === TERRAIN.FERTILE) out.food = (out.food || 0) + 8;
    if (neighbors(x, y).some(([nx, ny]) => w.tiles[ny][nx].building && w.tiles[ny][nx].building.type === 'well')) out.food = (out.food || 0) + 4;
    if (w.blightDays > 0) out.food = Math.floor((out.food || 0) / 2);
  }
  return out;
}

export function canAfford(w, cost) {
  return Object.entries(cost).every(([k, v]) => (w.res[k] ?? 0) >= v);
}
export function canBuild(w, x, y, type) {
  if (x < 0 || x >= GRID_W || y < 0 || y >= GRID_H) return { ok: false, why: 'Outside the map' };
  const tile = w.tiles[y][x];
  if (tile.building) return { ok: false, why: 'Tile occupied' };
  const def = BUILDINGS[type];
  if (!def) return { ok: false, why: 'Unknown building' };
  if (!def.terrain.includes(tile.terrain)) return { ok: false, why: `${def.name} can't go on this terrain` };
  if (!canAfford(w, def.cost)) return { ok: false, why: 'Not enough resources' };
  return { ok: true };
}
export function build(w, x, y, type) {
  const chk = canBuild(w, x, y, type);
  if (!chk.ok) return chk;
  const def = BUILDINGS[type];
  for (const [k, v] of Object.entries(def.cost)) w.res[k] -= v;
  w.tiles[y][x].building = { type, hp: 100 };
  w.stats.totalBuilt++;
  w.stats.built[type] = (w.stats.built[type] || 0) + 1;
  pushLog(w, `Built ${def.name} at (${x + 1},${y + 1}).`);
  checkMilestones(w);
  return { ok: true };
}
export function demolish(w, x, y) {
  const tile = w.tiles[y] && w.tiles[y][x];
  if (!tile || !tile.building || tile.building.type === 'hall') return { ok: false, why: 'Nothing to demolish' };
  const def = BUILDINGS[tile.building.type];
  w.res.wood += Math.floor((def.cost.wood || 0) / 2);
  w.res.stone += Math.floor((def.cost.stone || 0) / 2);
  pushLog(w, `Demolished ${def.name} (half materials refunded).`);
  tile.building = null;
  return { ok: true };
}
export function pushLog(w, text) {
  w.log.unshift({ day: w.day, text });
  if (w.log.length > 40) w.log.length = 40;
}
export function completedMilestones(w) {
  return w.milestones.filter((m) => m.done).length;
}
export function checkMilestones(w) {
  for (let i = 0; i < MILESTONES.length; i++) {
    if (!w.milestones[i].done && MILESTONES[i].check(w)) {
      w.milestones[i].done = true;
      pushLog(w, `🏆 Milestone: ${MILESTONES[i].name} — ${MILESTONES[i].desc}`);
      if (completedMilestones(w) >= WIN_MILESTONES && w.state === 'play') {
        w.state = 'won';
        pushLog(w, '🎉 THRIVING COLONY! Your settlement is a beacon on this world.');
      }
    }
  }
}

const EVENT_POOL = [
  { id: 'trader', weight: 3, text: 'A wandering trader passes through: +40 gold, −20 food.', apply(w) { w.res.gold += 40; w.res.food = Math.max(0, w.res.food - 20); } },
  { id: 'wanderers', weight: 3, text: 'Wanderers join the colony: +2 settlers!', apply(w) { if (w.pop < housingCap(w)) { w.pop += 2; w.stats.migrants += 2; } } },
  { id: 'festival', weight: 2, text: 'Harvest festival under the twin moons: +8 morale.', apply(w) { w.morale = Math.min(100, w.morale + 8); } },
  { id: 'meteor', weight: 2, text: 'Meteor shower! A building is damaged.', apply(w) {
    const hasTower = (() => { let t = false; forEachBuilding(w, (b) => { if (b.type === 'tower') t = true; }); return t; })();
    if (hasTower) { pushLog(w, '🗼 Watchtower warning let everyone shelter — no damage from the meteors.'); return; }
    const spots = [];
    forEachBuilding(w, (b, x, y) => { if (b.type !== 'hall') spots.push([x, y]); });
    if (spots.length) {
      const [x, y] = spots[Math.floor(w._rnd() * spots.length)];
      const b = w.tiles[y][x].building;
      b.hp -= 50;
      if (b.hp <= 0) { pushLog(w, `☄️ A meteor destroyed the ${BUILDINGS[b.type].name}!`); w.tiles[y][x].building = null; }
      else pushLog(w, `☄️ A meteor cracked the ${BUILDINGS[b.type].name} (50 damage).`);
    }
  } },
  { id: 'blight', weight: 2, text: 'Crop blight! Farms produce half food for 2 days.', apply(w) { w.blightDays = 2; } },
  { id: 'good-harvest', weight: 2, text: 'A bumper harvest: +60 food.', apply(w) { w.res.food = Math.min(foodCap(w), w.res.food + 60); } },
];

function rollEvent(w) {
  // ~35% chance of an event each new day (never on day 1).
  if (w.day <= 1 || w._rnd() > 0.35) return;
  const total = EVENT_POOL.reduce((s, e) => s + e.weight, 0);
  let r = w._rnd() * total;
  let pick = EVENT_POOL[0];
  for (const e of EVENT_POOL) { r -= e.weight; if (r <= 0) { pick = e; break; } }
  w.lastEvent = { id: pick.id, text: pick.text, day: w.day };
  pushLog(w, '⚡ ' + pick.text);
  pick.apply(w);
  w.stats.eventsSeen++;
}

export function endDay(w) {
  w.day++;
  w.stats.daysSurvived++;
  const eff = efficiency(w);
  // Production, two passes: energy producers first, so a solar array
  // built today can power a sawmill the same day.
  const gain = {};
  const collect = (b, x, y, pow) => {
    if (b.type === 'hall') return;
    const def = BUILDINGS[b.type];
    if (def.needsEnergy && !pow) return; // unpowered: idle
    const out = buildingOutput(w, b.type, x, y);
    for (const [k, v] of Object.entries(out)) gain[k] = (gain[k] || 0) + Math.round(v * eff);
  };
  forEachBuilding(w, (b, x, y) => { if (b.type === 'solar') collect(b, x, y, true); });
  const energyNow = (w.res.energy + (gain.energy || 0));
  const pow = energyNow >= energyNeeded(w) || energyNeeded(w) === 0;
  forEachBuilding(w, (b, x, y) => { if (b.type !== 'solar') collect(b, x, y, pow); });
  for (const [k, v] of Object.entries(gain)) {
    if (k === 'food') w.res.food = Math.min(foodCap(w), w.res.food + v);
    else if (k === 'energy') w.res.energy = Math.min(999, w.res.energy + v);
    else w.res[k] = (w.res[k] || 0) + v;
  }
  // Energy drain for powered buildings
  if (pow) w.res.energy = Math.max(0, w.res.energy - energyNeeded(w));
  // Food consumption
  const need = w.pop * 2;
  if (w.res.food >= need) {
    w.res.food -= need;
    w.morale = Math.min(100, w.morale + 1);
  } else {
    const short = need - w.res.food;
    w.res.food = 0;
    const lost = Math.min(w.pop, Math.ceil(short / 2));
    w.pop -= lost;
    w.morale = Math.max(0, w.morale - 10);
    pushLog(w, `🍽️ Food ran short — ${lost} settler${lost === 1 ? '' : 's'} left hungry. Morale falls.`);
  }
  // Morale drift from buildings
  let m = 0;
  forEachBuilding(w, (b) => { if (b.type === 'market') m += 2; if (b.type === 'well') m += 6; if (b.type === 'tower') m += 4; });
  w.morale = Math.max(0, Math.min(100, w.morale + (m > 0 ? 1 : 0) + (w.pop === 0 ? -5 : 0)));
  // Migrants: room + food + decent morale
  if (w.pop < housingCap(w) && w.res.food > w.pop * 2 && w.morale >= 50 && w._rnd() < 0.55) {
    const n = 1 + (w._rnd() < 0.3 ? 1 : 0);
    w.pop = Math.min(housingCap(w), w.pop + n);
    w.stats.migrants += n;
    pushLog(w, `🚶 ${n} settler${n === 1 ? '' : 's'} arrived, drawn by the colony's warmth.`);
  }
  if (w.blightDays > 0) w.blightDays--;
  rollEvent(w);
  checkMilestones(w);
  if (w.pop <= 0 && w.state === 'play') {
    w.state = 'lost';
    pushLog(w, '💀 The last settler has gone. The colony stands empty.');
  }
}

export function tick(w, dt) {
  if (w.state !== 'play' || w.speed === 0) return;
  w.dayFrac += (dt / DAY_SECONDS) * w.speed;
  while (w.dayFrac >= 1) { w.dayFrac -= 1; endDay(w); if (w.state !== 'play') return; }
}
export function startGame(w) { if (w.state === 'title') { w.state = 'play'; pushLog(w, 'Day 1 — the colony begins.'); } }
export function togglePause(w) {
  if (w.state === 'play') w.state = 'paused';
  else if (w.state === 'paused') w.state = 'play';
}
export function setSpeed(w, s) { w.speed = Math.max(0, Math.min(3, s)); }
export function restart(w) {
  const fresh = createWorld(w.seed);
  Object.keys(fresh).forEach((k) => { w[k] = fresh[k]; });
  w.state = 'play';
}
export function dailyReport(w) {
  const eff = efficiency(w);
  return {
    day: w.day, pop: w.pop, housing: housingCap(w), morale: w.morale,
    efficiency: Math.round(eff * 100), energy: `${energyProduced(w)}/${energyNeeded(w)}`,
    workers: `${Math.min(w.pop, workersNeeded(w))}/${workersNeeded(w)}`,
    milestones: `${completedMilestones(w)}/${MILESTONES.length}`,
  };
}
