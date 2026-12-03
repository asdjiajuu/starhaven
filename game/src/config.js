// STARHAVEN — static config: grid, terrain, buildings, milestones, events.
export const GRID_W = 16;
export const GRID_H = 12;
export const TILE = 44; // px per tile on canvas
export const DAY_SECONDS = 24; // one game day at 1x speed
export const START = {
  wood: 60, stone: 40, food: 80, gold: 30, energy: 0,
  pop: 6, day: 1, morale: 70,
};
export const TERRAIN = { PLAINS: 0, FOREST: 1, ROCK: 2, WATER: 3, FERTILE: 4 };

// id, name, icon, cost, workers, needs, produces per day, desc, buildableOn
export const BUILDINGS = {
  lumber:  { name: 'Lumber Camp', icon: '🪓', cost: { wood: 20 },              workers: 2, produces: { wood: 14 }, terrain: [TERRAIN.PLAINS, TERRAIN.FOREST], bonus: 'forest', desc: '+14 wood/day (+6 next to forest)' },
  quarry:  { name: 'Quarry',      icon: '⛏️', cost: { wood: 15, stone: 10 },   workers: 2, produces: { stone: 10 }, terrain: [TERRAIN.PLAINS, TERRAIN.ROCK],  bonus: 'rock',   desc: '+10 stone/day (+5 next to rock)' },
  farm:    { name: 'Farm',        icon: '🌾', cost: { wood: 25 },              workers: 2, produces: { food: 16 }, terrain: [TERRAIN.PLAINS, TERRAIN.FERTILE], bonus: 'fertile', desc: '+16 food/day (+8 on fertile soil)' },
  house:   { name: 'House',       icon: '🏠', cost: { wood: 30, stone: 10 },   workers: 0, housing: 4, terrain: [TERRAIN.PLAINS, TERRAIN.FOREST, TERRAIN.FERTILE], desc: 'Houses 4 settlers' },
  market:  { name: 'Market',      icon: '🪙', cost: { wood: 30, stone: 20 },   workers: 1, produces: { gold: 12 }, terrain: [TERRAIN.PLAINS], desc: '+12 gold/day, +2 morale' },
  well:    { name: 'Well',        icon: '💧', cost: { stone: 15 },             workers: 0, produces: {}, terrain: [TERRAIN.PLAINS, TERRAIN.FERTILE], desc: '+6 morale, farms nearby +4 food' },
  solar:   { name: 'Solar Array', icon: '🔆', cost: { stone: 25, gold: 15 },   workers: 0, produces: { energy: 6 }, terrain: [TERRAIN.PLAINS, TERRAIN.ROCK], desc: '+6 energy/day; powers labs & sawmill' },
  sawmill: { name: 'Sawmill',     icon: '🪚', cost: { wood: 40, stone: 20 },   workers: 2, produces: { wood: 10 }, needsEnergy: 2, terrain: [TERRAIN.PLAINS], desc: '+10 wood/day, needs 2 energy' },
  granary: { name: 'Granary',     icon: '🏚️', cost: { wood: 35, stone: 25 },   workers: 1, produces: {}, terrain: [TERRAIN.PLAINS], desc: 'Food cap +200, no spoilage' },
  lab:     { name: 'Research Lab',icon: '🔬', cost: { wood: 30, stone: 30, gold: 25 }, workers: 2, produces: { research: 4 }, needsEnergy: 3, terrain: [TERRAIN.PLAINS], desc: '+4 research/day, needs 3 energy' },
  tower:   { name: 'Watchtower',  icon: '🗼', cost: { wood: 20, stone: 30 },   workers: 1, produces: {}, terrain: [TERRAIN.PLAINS, TERRAIN.ROCK], desc: 'Warns of raids & meteors, +4 morale' },
};
export const BUILD_ORDER = ['lumber', 'quarry', 'farm', 'house', 'market', 'well', 'solar', 'sawmill', 'granary', 'lab', 'tower'];

export const MILESTONES = [
  { id: 'first-house',  name: 'First Roof',      desc: 'Build your first House',            check: (w) => w.stats.built.house >= 1 },
  { id: 'pop-12',       name: 'A Dozen Souls',   desc: 'Reach 12 settlers',                check: (w) => w.pop >= 12 },
  { id: 'ten-buildings',name: 'Boom Town',       desc: 'Build 10 buildings',               check: (w) => w.stats.totalBuilt >= 10 },
  { id: 'food-300',     name: 'Full Barns',      desc: 'Stockpile 300 food',               check: (w) => w.res.food >= 300 },
  { id: 'research-40',  name: 'Bright Minds',    desc: 'Reach 40 research',                check: (w) => w.res.research >= 40 },
  { id: 'day-30',       name: 'One Month In',    desc: 'Survive to Day 30',                check: (w) => w.day >= 30 },
  { id: 'pop-30',       name: 'Thriving Colony', desc: 'Reach 30 settlers at 75+ morale',  check: (w) => w.pop >= 30 && w.morale >= 75 },
];
export const WIN_MILESTONES = 5; // complete any 5 milestones to win
export const FOOD_CAP_BASE = 200;
export const RESEARCH_WIN_HINT = 'Complete any 5 milestones to found a Thriving Colony!';
