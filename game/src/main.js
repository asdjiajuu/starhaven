// STARHAVEN — DOM wiring: canvas loop, build menu, log, milestones, input.
import { createWorld, startGame, togglePause, setSpeed, restart, build, demolish, canBuild, dailyReport, tick } from './world.js';
import { drawWorld, drawHUD, drawTitle, drawEnd } from './render.js';
import { BUILDINGS, BUILD_ORDER, MILESTONES, GRID_W, GRID_H, TILE, RESEARCH_WIN_HINT } from './config.js';
import { ensureAudio, setMuted, isMuted, sfx } from './audio.js';
import { stageShot } from './shots.js';

const seed = new URLSearchParams(location.search).get('seed') || '7';
const world = createWorld(seed);
const shot = new URLSearchParams(location.search).get('shot');
if (shot) stageShot(world, shot);
window.__starhaven = { world };
window.__errs = [];
window.onerror = (m) => window.__errs.push(String(m));

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
const OX = Math.floor((W - GRID_W * TILE) / 2);
const OY = 44;
const view = { w: W, h: H, ox: OX, oy: OY };

const buildBar = document.getElementById('build-bar');
const logEl = document.getElementById('log');
const mileEl = document.getElementById('milestones');
const infoEl = document.getElementById('info');
const toastEl = document.getElementById('toast');

function costText(cost) {
  const icons = { wood: '🪵', stone: '🪨', food: '🌾', gold: '🪙', energy: '⚡' };
  return Object.entries(cost).map(([k, v]) => `${icons[k] || k}${v}`).join(' ');
}
function refreshBuildBar() {
  buildBar.innerHTML = '';
  for (const id of BUILD_ORDER) {
    const def = BUILDINGS[id];
    const b = document.createElement('button');
    b.className = 'build-btn' + (world.buildChoice === id ? ' active' : '');
    b.innerHTML = `<span class="ico">${def.icon}</span><span class="nm">${def.name}</span><span class="ct">${costText(def.cost)}</span><span class="ds">${def.desc}</span>`;
    b.title = `${def.name} — ${def.desc}`;
    b.onclick = () => {
      ensureAudio(); sfx.click();
      world.buildChoice = world.buildChoice === id ? null : id;
      world.selected = null;
      refreshBuildBar();
    };
    buildBar.appendChild(b);
  }
}
function refreshMilestones() {
  mileEl.innerHTML = '<b>Milestones</b> — ' + RESEARCH_WIN_HINT + '<br>';
  MILESTONES.forEach((m, i) => {
    const done = world.milestones[i].done;
    const s = document.createElement('span');
    s.className = 'mile' + (done ? ' done' : '');
    s.textContent = (done ? '✅ ' : '⬜ ') + m.name;
    s.title = m.desc;
    mileEl.appendChild(s);
  });
}
let lastLogLen = -1;
function refreshLog() {
  if (world.log.length === lastLogLen) return;
  lastLogLen = world.log.length;
  logEl.innerHTML = world.log.slice(0, 8).map((e) => `<div><b>Day ${e.day}</b> — ${e.text}</div>`).join('');
}
let toastTimer = null;
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.style.opacity = '1';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.style.opacity = '0'; }, 2200);
}
function refreshInfo() {
  const r = dailyReport(world);
  const sel = world.selected ? world.tiles[world.selected[1]][world.selected[0]] : null;
  let extra = '';
  if (sel) {
    if (sel.building) {
      const t = sel.building.type;
      extra = t === 'hall' ? 'Town Hall — heart of the colony. Houses 6 settlers.'
        : `${BUILDINGS[t].name} — ${BUILDINGS[t].desc}${sel.building.hp < 100 ? ` · HP ${sel.building.hp}` : ''} (right-click to demolish)`;
    } else {
      const names = ['Plains', 'Forest', 'Rock', 'Water', 'Fertile soil'];
      extra = `${names[sel.terrain]} — empty tile. Pick a building below, then click here.`;
    }
  }
  infoEl.textContent = `Efficiency ${r.efficiency}% · Workers ${r.workers} · Energy ${r.energy}/day · ${extra || 'Click a tile to inspect it.'}`;
}
function tileFromEvent(e) {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor((e.clientX - rect.left - OX) / TILE);
  const y = Math.floor((e.clientY - rect.top - OY) / TILE);
  return [x, y];
}
canvas.addEventListener('mousemove', (e) => { world.hover = tileFromEvent(e); });
canvas.addEventListener('click', (e) => {
  ensureAudio();
  if (world.state === 'title') { startGame(world); sfx.build(); refreshBuildBar(); return; }
  if (world.state !== 'play') return;
  const [x, y] = tileFromEvent(e);
  if (x < 0 || x >= GRID_W || y < 0 || y >= GRID_H) return;
  if (world.buildChoice) {
    const res = build(world, x, y, world.buildChoice);
    if (res.ok) { sfx.build(); toast(`Built ${BUILDINGS[world.buildChoice].name}!`); }
    else { sfx.error(); toast(res.why); }
    refreshMilestones();
  } else {
    world.selected = [x, y];
    sfx.click();
  }
  refreshInfo();
});
canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (world.state !== 'play') return;
  const [x, y] = tileFromEvent(e);
  if (x < 0 || x >= GRID_W || y < 0 || y >= GRID_H) return;
  const res = demolish(world, x, y);
  if (res.ok) { sfx.coin(); toast('Demolished — half the materials refunded.'); }
  else { sfx.error(); toast(res.why); }
  refreshInfo(); refreshMilestones();
});
window.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && world.state === 'title') { ensureAudio(); startGame(world); sfx.build(); }
  else if (e.key === 'p' || e.key === 'P') { togglePause(world); }
  else if (e.key === 'r' || e.key === 'R') { restart(world); refreshBuildBar(); refreshMilestones(); toast('A new colony is founded.'); }
  else if (e.key === 'm' || e.key === 'M') { ensureAudio(); setMuted(!isMuted()); toast(isMuted() ? 'Muted' : 'Sound on'); }
  else if (e.key === '1') setSpeed(world, 1);
  else if (e.key === '2') setSpeed(world, 2);
  else if (e.key === '3') setSpeed(world, 3);
  else if (e.key === ' ') { e.preventDefault(); setSpeed(world, world.speed === 0 ? 1 : 0); }
  else if (e.key === 'Escape') { world.buildChoice = null; world.selected = null; refreshBuildBar(); }
});
document.getElementById('btn-pause').onclick = () => { ensureAudio(); togglePause(world); };
document.getElementById('btn-speed').onclick = () => { ensureAudio(); setSpeed(world, world.speed >= 3 ? 1 : world.speed + 1); };
document.getElementById('btn-restart').onclick = () => { ensureAudio(); restart(world); refreshBuildBar(); refreshMilestones(); toast('A new colony is founded.'); };
document.getElementById('btn-mute').onclick = () => { ensureAudio(); setMuted(!isMuted()); toast(isMuted() ? 'Muted' : 'Sound on'); };

let last = performance.now();
let lastDay = world.day;
let lastState = world.state;
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  tick(world, dt);
  if (world.day !== lastDay) { lastDay = world.day; if (world.state === 'play') sfx.day(); }
  if (world.state !== lastState) {
    if (world.state === 'won') sfx.win();
    if (world.state === 'lost') sfx.lose();
    lastState = world.state;
  }
  ctx.clearRect(0, 0, W, H);
  drawWorld(ctx, world, view);
  drawHUD(ctx, world, view);
  if (world.state === 'title') drawTitle(ctx, view);
  if (world.state === 'won' || world.state === 'lost') drawEnd(ctx, world, view);
  if (world.state === 'paused') {
    ctx.fillStyle = 'rgba(8,14,8,0.55)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffd54a'; ctx.font = 'bold 34px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('❚❚ PAUSED — press P to resume', W / 2, H / 2);
  }
  refreshLog(); refreshInfo();
  if (!window.__shotReady) window.__shotReady = true;
  requestAnimationFrame(loop);
}
refreshBuildBar();
refreshMilestones();
refreshLog();
requestAnimationFrame(loop);
