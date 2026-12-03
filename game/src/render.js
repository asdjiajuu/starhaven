// STARHAVEN — canvas renderer (DOM only; logic lives in world.js).
import { GRID_W, GRID_H, TILE, TERRAIN, BUILDINGS, MILESTONES } from './config.js';
import { housingCap, foodCap, workersNeeded, efficiency, energyProduced, energyNeeded, completedMilestones } from './world.js';

const TERRAIN_COLORS = {
  [TERRAIN.PLAINS]: '#7da95c', [TERRAIN.FOREST]: '#4c7a3d',
  [TERRAIN.ROCK]: '#8a8d94', [TERRAIN.WATER]: '#3f7fb8', [TERRAIN.FERTILE]: '#a8b45a',
};
const TERRAIN_DOT = {
  [TERRAIN.FOREST]: '🌲', [TERRAIN.ROCK]: '🪨', [TERRAIN.WATER]: '〜', [TERRAIN.FERTILE]: '✿',
};
const BUILD_EMOJI = { hall: '🏛️' };
for (const [k, v] of Object.entries(BUILDINGS)) BUILD_EMOJI[k] = v.icon;

export function drawWorld(ctx, w, view) {
  const ox = view.ox, oy = view.oy;
  // Sky-tinted ground
  ctx.fillStyle = '#20301c'; ctx.fillRect(0, 0, view.w, view.h);
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      const t = w.tiles[y][x];
      const px = ox + x * TILE, py = oy + y * TILE;
      ctx.fillStyle = TERRAIN_COLORS[t.terrain];
      ctx.fillRect(px + 1, py + 1, TILE - 2, TILE - 2);
      // subtle checker tint
      if ((x + y) % 2 === 0) { ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(px + 1, py + 1, TILE - 2, TILE - 2); }
      if (t.terrain === TERRAIN.FOREST || t.terrain === TERRAIN.ROCK) {
        ctx.font = '20px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(TERRAIN_DOT[t.terrain], px + TILE / 2, py + TILE / 2);
      } else if (t.terrain === TERRAIN.WATER) {
        ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.font = '16px sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('〜', px + TILE / 2, py + TILE / 2);
      } else if (t.terrain === TERRAIN.FERTILE) {
        ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.font = '14px sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('✿', px + TILE / 2, py + TILE / 2);
      }
      const b = t.building;
      if (b) {
        // building base
        ctx.fillStyle = b.type === 'hall' ? '#c9a227' : '#5b4636';
        ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6);
        ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1;
        ctx.strokeRect(px + 3.5, py + 3.5, TILE - 7, TILE - 7);
        ctx.font = b.type === 'hall' ? '26px sans-serif' : '24px sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(BUILD_EMOJI[b.type] || '?', px + TILE / 2, py + TILE / 2 - 1);
        if (b.hp < 100) {
          ctx.fillStyle = '#222'; ctx.fillRect(px + 6, py + TILE - 9, TILE - 12, 4);
          ctx.fillStyle = b.hp > 50 ? '#7ed957' : '#e74c3c';
          ctx.fillRect(px + 6, py + TILE - 9, (TILE - 12) * (b.hp / 100), 4);
        }
      }
    }
  }
  // selection highlight
  if (w.selected) {
    const [sx, sy] = w.selected;
    ctx.strokeStyle = '#ffd54a'; ctx.lineWidth = 3;
    ctx.strokeRect(ox + sx * TILE + 1, oy + sy * TILE + 1, TILE - 2, TILE - 2);
  }
  // build ghost
  if (w.buildChoice && w.hover) {
    const [hx, hy] = w.hover;
    const ok = hx >= 0 && hx < GRID_W && hy >= 0 && hy < GRID_H;
    ctx.fillStyle = ok ? 'rgba(255,213,74,0.35)' : 'rgba(231,76,60,0.35)';
    if (ok) ctx.fillRect(ox + hx * TILE, oy + hy * TILE, TILE, TILE);
  }
  // day/night tint
  const night = w.dayFrac > 0.75 ? (w.dayFrac - 0.75) / 0.25 : 0;
  if (night > 0) { ctx.fillStyle = `rgba(10,16,60,${(night * 0.35).toFixed(2)})`; ctx.fillRect(ox, oy, GRID_W * TILE, GRID_H * TILE); }
}

export function drawHUD(ctx, w, view) {
  ctx.fillStyle = '#1c2b1a'; ctx.fillRect(0, 0, view.w, 34);
  ctx.fillStyle = '#f5f0dc'; ctx.font = 'bold 15px sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const r = w.res;
  const parts = [
    `☀️ Day ${w.day}`, `🪵 ${Math.floor(r.wood)}`, `🪨 ${Math.floor(r.stone)}`,
    `🌾 ${Math.floor(r.food)}/${foodCap(w)}`, `🪙 ${Math.floor(r.gold)}`,
    `⚡ ${Math.floor(r.energy)}`, `🔬 ${Math.floor(r.research)}`,
    `👥 ${w.pop}/${housingCap(w)}`, `😊 ${w.morale}%`,
    `⚒️ ${Math.min(w.pop, workersNeeded(w))}/${workersNeeded(w)}`,
    `🏆 ${completedMilestones(w)}/${MILESTONES.length}`,
  ];
  ctx.fillText(parts.join('   '), 10, 17);
  // speed + day progress
  ctx.textAlign = 'right';
  ctx.fillText(`⏩ ${w.speed === 0 ? '❚❚' : w.speed + '×'}`, view.w - 10, 17);
  ctx.fillStyle = '#ffd54a';
  ctx.fillRect(0, 34, view.w * w.dayFrac, 3);
}

export function drawTitle(ctx, view) {
  ctx.fillStyle = 'rgba(8,14,8,0.72)'; ctx.fillRect(0, 0, view.w, view.h);
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffd54a';
  ctx.font = 'bold 54px sans-serif';
  ctx.fillText('🌍 STARHAVEN', view.w / 2, view.h / 2 - 130);
  ctx.fillStyle = '#f5f0dc'; ctx.font = '22px sans-serif';
  ctx.fillText('Found a colony on a new world — build, feed and grow it.', view.w / 2, view.h / 2 - 88);
  ctx.font = '17px sans-serif'; ctx.fillStyle = '#cfe3b8';
  ctx.fillText('Click a tile, pick a building, keep your settlers fed and housed.', view.w / 2, view.h / 2 - 58);
  ctx.fillText('Complete any 5 milestones to win. Starvation empties the colony.', view.w / 2, view.h / 2 - 32);
  ctx.fillStyle = '#ffd54a'; ctx.font = 'bold 22px sans-serif';
  ctx.fillText('— Click or press ENTER to land —', view.w / 2, view.h / 2 + 20);
  ctx.fillStyle = '#9db98a'; ctx.font = '15px sans-serif';
  ctx.fillText('1/2/3 speed · P pause · R restart · M mute · right-click demolish', view.w / 2, view.h / 2 + 56);
}

export function drawEnd(ctx, w, view) {
  ctx.fillStyle = 'rgba(8,14,8,0.78)'; ctx.fillRect(0, 0, view.w, view.h);
  ctx.textAlign = 'center';
  const won = w.state === 'won';
  ctx.fillStyle = won ? '#ffd54a' : '#e74c3c';
  ctx.font = 'bold 46px sans-serif';
  ctx.fillText(won ? '🎉 THRIVING COLONY!' : '💀 THE COLONY IS LOST', view.w / 2, view.h / 2 - 90);
  ctx.fillStyle = '#f5f0dc'; ctx.font = '20px sans-serif';
  ctx.fillText(won
    ? `Your settlement stands as a beacon — ${completedMilestones(w)} milestones in ${w.day} days.`
    : `The last settler has gone after ${w.day} days.`, view.w / 2, view.h / 2 - 48);
  ctx.font = '17px sans-serif'; ctx.fillStyle = '#cfe3b8';
  ctx.fillText(`Population ${w.pop} · ${w.stats.totalBuilt} buildings raised · ${w.stats.migrants} migrants welcomed · ${w.stats.eventsSeen} events weathered`, view.w / 2, view.h / 2 - 14);
  ctx.fillStyle = '#ffd54a'; ctx.font = 'bold 20px sans-serif';
  ctx.fillText('Press R to found a new colony', view.w / 2, view.h / 2 + 30);
}
