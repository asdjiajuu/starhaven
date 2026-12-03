// STARHAVEN — staged scenes for the 4 screenshots (?shot=start|build|event|win).
import { createWorld, startGame, build, endDay } from './world.js';
import { BUILDINGS } from './config.js';

export function stageShot(world, shot) {
  startGame(world);
  const H = world.hall;
  const flatten = (x, y) => { // staged scenes need buildable ground
    if (world.tiles[y] && world.tiles[y][x]) world.tiles[y][x].terrain = 0;
  };
  const place = (x, y, t) => { flatten(x, y); build(world, x, y, t); };
  if (shot === 'start') {
    // Fresh landing: hall + a few starter buildings around it.
    place(H.x - 2, H.y - 1, 'lumber');
    place(H.x + 2, H.y + 1, 'farm');
    place(H.x - 1, H.y + 2, 'house');
    world.res.wood = 120; world.res.stone = 80;
  } else if (shot === 'build') {
    // A busy mid-game colony.
    world.res.wood = 500; world.res.stone = 400; world.res.gold = 200; world.res.food = 300;
    const spots = [
      [H.x - 2, H.y - 1, 'lumber'], [H.x - 3, H.y, 'lumber'], [H.x + 2, H.y + 1, 'farm'],
      [H.x + 3, H.y, 'farm'], [H.x - 1, H.y + 2, 'house'], [H.x + 1, H.y + 2, 'house'],
      [H.x - 2, H.y + 1, 'quarry'], [H.x + 2, H.y - 1, 'market'], [H.x, H.y + 2, 'well'],
      [H.x - 3, H.y - 1, 'solar'], [H.x + 3, H.y + 1, 'sawmill'], [H.x + 1, H.y - 2, 'tower'],
      [H.x - 2, H.y + 2, 'house'],
    ];
    for (const [x, y, t] of spots) place(x, y, t);
    world.pop = 18; world.day = 14; world.morale = 82; world.res.energy = 8;
    world.log.unshift({ day: 14, text: '🚶 2 settlers arrived, drawn by the colony\'s warmth.' });
    world.log.unshift({ day: 13, text: '⚡ A wandering trader passes through: +40 gold, −20 food.' });
    world.milestones[0].done = true; world.milestones[1].done = true;
    world.selected = [H.x + 2, H.y + 1];
  } else if (shot === 'event') {
    // Meteor shower night, tower warning.
    world.res.wood = 300; world.res.stone = 200;
    place(H.x - 2, H.y - 1, 'lumber');
    place(H.x + 2, H.y + 1, 'farm');
    place(H.x - 1, H.y + 2, 'house');
    place(H.x + 1, H.y - 2, 'tower');
    world.day = 9; world.dayFrac = 0.85; world.morale = 74; world.pop = 10;
    world.lastEvent = { id: 'meteor', text: 'Meteor shower! A building is damaged.', day: 9 };
    world.log.unshift({ day: 9, text: '🗼 Watchtower warning let everyone shelter — no damage from the meteors.' });
    world.log.unshift({ day: 9, text: '⚡ Meteor shower! A building is damaged.' });
  } else if (shot === 'win') {
    // Thriving colony victory.
    world.res.wood = 800; world.res.stone = 600; world.res.gold = 400; world.res.food = 480; world.res.research = 52;
    const spots = [
      [H.x - 2, H.y - 1, 'lumber'], [H.x - 3, H.y, 'lumber'], [H.x + 2, H.y + 1, 'farm'],
      [H.x + 3, H.y, 'farm'], [H.x - 1, H.y + 2, 'house'], [H.x + 1, H.y + 2, 'house'],
      [H.x - 2, H.y + 1, 'quarry'], [H.x + 2, H.y - 1, 'market'], [H.x, H.y + 2, 'well'],
      [H.x - 3, H.y - 1, 'solar'], [H.x + 3, H.y + 1, 'sawmill'], [H.x + 1, H.y - 2, 'tower'],
      [H.x - 1, H.y - 2, 'lab'], [H.x + 2, H.y + 2, 'granary'],
      [H.x - 2, H.y + 2, 'house'], [H.x - 3, H.y + 2, 'house'],
      [H.x + 3, H.y + 2, 'house'], [H.x - 3, H.y - 2, 'house'],
    ];
    for (const [x, y, t] of spots) place(x, y, t);
    world.pop = 30; world.day = 31; world.morale = 84; world.res.energy = 12;
    world.milestones.forEach((m, i) => { if (i < 5) m.done = true; });
    world.state = 'won';
    world.log.unshift({ day: 31, text: '🎉 THRIVING COLONY! Your settlement is a beacon on this world.' });
  }
  return world;
}
