// DRIFTLIGHT — state, the fixed-step simulation, vehicles, interactions and the frame loop.
import { VIEW, TILE, T, TERRAIN, FOOT, CAR, BOAT, DAY, STEP, DEFAULT_SEED } from './config.js';
import { buildWorld, tileAt, blocked, routeBetween, inGrid } from './worldgen.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';
import { drawHud } from './hud.js';
import { STEPS, KEEPER_NAME, keeperLines, IDLE, ACTIONS } from './quest.js';
import { startShots } from './shots.js';

const canvas = document.getElementById('stage');
const renderer = createRenderer(canvas);
renderer.resize();
window.addEventListener('resize', () => renderer.resize());
const input = createInput(canvas);

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed')) || DEFAULT_SEED;
const world = buildWorld(seed);
const worldW = world.cols * TILE;
const worldH = world.rows * TILE;

const tilePx = (t) => (t + 0.5) * TILE;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// Where the rower steps off the pier: the pier tile closest to the skiff's mooring.
const dockEnd = (() => {
  let best = null;
  let bd = Infinity;
  for (const p of world.dock.pier) {
    const c = { x: tilePx(p.x), y: tilePx(p.y) };
    const d = Math.hypot(c.x - world.boat.x, c.y - world.boat.y);
    if (d < bd) {
      bd = d;
      best = c;
    }
  }
  return best || { x: world.boat.x, y: world.boat.y };
})();

const game = {
  world,
  time: 0,
  dayT: DAY.start,
  mode: 'title',
  player: { x: world.player.x, y: world.player.y, angle: -Math.PI / 2, speed: 0, cloak: '#2e6f8e', pack: '#c8553d', hair: '#3a2a20' },
  keeper: { x: world.keeper.x, y: world.keeper.y, angle: Math.PI / 2, speed: 0, cloak: '#8c3d5a', pack: '#6b4a33', hair: '#d8d2c8' },
  car: { x: world.car.x, y: world.car.y, angle: world.car.angle, speed: 0 },
  boat: { x: world.boat.x, y: world.boat.y, angle: world.boat.angle, speed: 0 },
  riding: null,
  step: 0,
  stages: {},
  lighthouseOn: false,
  observatoryOn: false,
  chestOpen: false,
  hasLight: false,
  hasShard: false,
  visited: new Set(['harbor']),
  prompt: null,
  dialogue: null,
  toast: null,
  target: null,
  route: [],
  routeTimer: 0,
  routeKey: '',
  cam: { x: 0, y: 0 },
  nearSite: null,
  walkedPx: 0,
  carPx: 0,
  boatPx: 0,
  walked: 0,
  ridesRoad: 0,
  ridesSea: 0,
  stats: { clock: '0:00' },
  mapReturn: null,
};

/* ---------- helpers ---------- */

function toast(title, sub, life = 3.2) {
  game.toast = { title, sub: sub || '', age: 0, life };
}

function refreshTarget() {
  const st = STEPS[Math.min(game.step, STEPS.length - 1)];
  if (st.id === 'keeper') {
    game.target = { id: 'keeper', name: KEEPER_NAME, x: game.keeper.x, y: game.keeper.y, site: world.siteById.harbor };
  } else if (st.target) {
    const s = world.siteById[st.target];
    const chest = st.target === 'islet';
    game.target = { id: s.id, name: s.name, x: chest ? world.chest.x : s.x, y: chest ? world.chest.y : s.y, site: s };
  } else game.target = null;
}

function waterNear(site, minT, maxT) {
  for (let r = minT; r <= maxT; r += 1) {
    for (let dy = -r; dy <= r; dy += 1) {
      for (let dx = -r; dx <= r; dx += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const tx = site.tx + dx;
        const ty = site.ty + dy;
        if (!inGrid(tx, ty)) continue;
        if (world.grid[ty * world.cols + tx] === T.SEA) return { x: tilePx(tx), y: tilePx(ty) };
      }
    }
  }
  return null;
}

/** Plans the dashed line to the current objective for whatever the player is riding right now. */
function computeRoute() {
  const t = game.target;
  const P = { x: game.player.x, y: game.player.y };
  game.routeKey = `${game.step}:${game.riding}`;
  game.routeTimer = 0.7;
  if (!t || !t.site) {
    game.route = [];
    return;
  }
  const site = t.site;
  let pts = [];
  if (t.id === 'islet') {
    const approach = waterNear(site, 4, 10) || { x: game.boat.x, y: game.boat.y };
    if (game.riding === 'boat') {
      pts = routeBetween(world, game.boat.x, game.boat.y, approach.x, approach.y, 'boat') || [];
    } else if (game.riding === 'car') {
      pts = routeBetween(world, P.x, P.y, dockEnd.x, dockEnd.y, 'foot') || [];
      const row = routeBetween(world, game.boat.x, game.boat.y, approach.x, approach.y, 'boat');
      if (row) pts = pts.concat(row);
    } else {
      pts = routeBetween(world, P.x, P.y, dockEnd.x, dockEnd.y, 'foot') || [];
      const row = routeBetween(world, game.boat.x, game.boat.y, approach.x, approach.y, 'boat');
      if (row) pts = pts.concat(row);
    }
    pts.push([t.x, t.y]);
  } else if (game.riding === 'boat') {
    pts = routeBetween(world, game.boat.x, game.boat.y, game.boat.x, game.boat.y, 'boat') || [];
    const row = routeBetween(world, game.boat.x, game.boat.y, dockEnd.x - 150, dockEnd.y, 'boat');
    pts = row || [];
    pts.push([dockEnd.x, dockEnd.y]);
  } else {
    const mode = game.riding === 'car' ? 'car' : 'foot';
    pts = routeBetween(world, P.x, P.y, t.x, t.y, mode) || routeBetween(world, P.x, P.y, t.x, t.y, 'foot') || [];
  }
  game.route = pts.map((p) => (Array.isArray(p) ? p : [p.x, p.y]));
}

function setStep(n) {
  game.step = Math.max(0, Math.min(n, STEPS.length - 1));
  refreshTarget();
  computeRoute();
}

function openDialogue(who, lines, after) {
  game.dialogue = { who, lines, page: 0, age: 0, after: after || null };
  game.mode = 'dialogue';
  game.prompt = null;
}

function closeDialogue() {
  const d = game.dialogue;
  game.dialogue = null;
  game.mode = 'play';
  if (d && d.after) d.after();
}

function advanceAfter(doneId) {
  const next = STEPS[Math.min(game.step + 1, STEPS.length - 1)];
  setStep(game.step + 1);
  game.routeTimer = 0;
  if (next.id === 'done') {
    game.mode = 'ending';
    game.stats.clock = `${Math.floor(game.time / 60)}:${String(Math.floor(game.time % 60)).padStart(2, '0')}`;
  } else {
    toast(`New objective — ${next.title}`, '', 3.6);
  }
  if (doneId && ACTIONS[doneId]) game.routeKey = '';
}

/* ---------- interaction ---------- */

function findPrompt() {
  const p = game.player;
  if (game.riding) return null;
  if (dist(p, game.keeper) < 82) return { key: 'E', text: `Talk to ${KEEPER_NAME}`, act: 'keeper' };
  const st = STEPS[Math.min(game.step, STEPS.length - 1)];
  for (const s of world.sites) {
    if (s.kind === 'town') continue;
    const near = st.target === s.id ? 96 : 84;
    const d = s.id === 'islet' ? dist(p, world.chest) : dist(p, s);
    if (d > near) continue;
    if (st.id === s.id && s.id !== 'done') return { key: 'E', text: ACTIONS[s.id].prompt, act: s.id };
    return { key: 'E', text: 'Look around', act: `idle:${s.id}` };
  }
  if (dist(p, game.car) < 72) return { key: 'F', text: 'Take the roadster', act: 'car' };
  if (dist(p, game.boat) < 86) return { key: 'F', text: 'Board the skiff', act: 'boat' };
  return null;
}

function doInteract(act) {
  if (act === 'keeper') {
    const lines = keeperLines(game.step);
    const wasFirst = game.step === 0;
    openDialogue(KEEPER_NAME, lines, () => {
      if (wasFirst && game.step === 0) {
        setStep(1);
        toast(`New objective — ${STEPS[1].title}`, '', 3.6);
      }
    });
    return;
  }
  if (act === 'car' || act === 'boat') {
    board(act);
    return;
  }
  if (act.startsWith('idle:')) {
    const id = act.slice(5);
    const s = world.siteById[id];
    toast(s.name, IDLE[id], 3.4);
    return;
  }
  const a = ACTIONS[act];
  const s = world.siteById[act];
  if (!a || !s) return;
  if (act === 'islet' && !game.hasShard) {
    openDialogue(s.name, [IDLE.islet, 'The tide shard sleeps in the Whispering Grove, south-east of town.']);
    return;
  }
  openDialogue(s.name, a.lines, () => {
    a.apply(game);
    if (act === 'islet') {
      advanceAfter(act);
      // leave the ending card a moment to settle over the opened chest
    } else {
      advanceAfter(act);
    }
  });
}

/* ---------- vehicles ---------- */

function board(kind) {
  const v = kind === 'car' ? game.car : game.boat;
  game.riding = kind;
  game.prompt = null;
  game.routeKey = '';
  computeRoute();
  toast(kind === 'car' ? 'Roadster' : 'Skiff', kind === 'car' ? 'W A S D to drive  ·  F to step out' : 'W A S D to row  ·  F to step ashore');
}

function stepOut() {
  const p = game.player;
  const v = game.riding === 'car' ? game.car : game.boat;
  const cands = [];
  for (const r of [30, 42, 54]) {
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      cands.push([v.x + Math.cos(a) * r, v.y + Math.sin(a) * r]);
    }
  }
  let spot = null;
  for (const [x, y] of cands) {
    if (!blocked(world, x, y, 'foot', FOOT.radius + 1)) {
      spot = { x, y };
      break;
    }
  }
  if (!spot) {
    toast('Nowhere to step off here', 'Pull closer to shore or the pier');
    return;
  }
  p.x = spot.x;
  p.y = spot.y;
  p.speed = 0;
  game.riding = null;
  v.speed = 0;
  game.routeKey = '';
  computeRoute();
}

/* ---------- movement ---------- */

function moveFoot(dt) {
  const p = game.player;
  const ax = input.axis();
  if (!ax.x && !ax.y) {
    p.speed = 0;
    return;
  }
  const sprint = input.isDown('ShiftLeft', 'ShiftRight');
  const code = tileAt(world, p.x, p.y);
  const rule = TERRAIN[code] || TERRAIN[T.GRASS];
  const speed = (sprint ? FOOT.sprint : FOOT.speed) * Math.max(0.4, rule.foot || 0.5);
  const dx = ax.x * speed * dt;
  const dy = ax.y * speed * dt;
  const ox = p.x;
  const oy = p.y;
  if (!blocked(world, p.x + dx, p.y + dy, 'foot', FOOT.radius)) {
    p.x += dx;
    p.y += dy;
  } else if (!blocked(world, p.x + dx, p.y, 'foot', FOOT.radius)) p.x += dx;
  else if (!blocked(world, p.x, p.y + dy, 'foot', FOOT.radius)) p.y += dy;
  p.angle = Math.atan2(ay, ax);
  p.speed = Math.hypot(p.x - ox, p.y - oy) / dt;
  game.walkedPx += Math.hypot(p.x - ox, p.y - oy);
}

function driveVehicle(v, kind, dt) {
  const tune = kind === 'car' ? CAR : BOAT;
  const throttle = (input.isDown('KeyW', 'ArrowUp') ? 1 : 0) - (input.isDown('KeyS', 'ArrowDown') ? 1 : 0);
  const steer = (input.isDown('KeyD', 'ArrowRight') ? 1 : 0) - (input.isDown('KeyA', 'ArrowLeft') ? 1 : 0);
  const code = tileAt(world, v.x, v.y);
  const rule = TERRAIN[code] || { car: 0.5, boat: 0 };
  const grip = kind === 'car' ? Math.max(0.3, rule.car) : 1;
  const max = tune.max * grip;
  if (throttle > 0) v.speed += tune.accel * dt * (v.speed < 0 ? 2.2 : 1);
  else if (throttle < 0) v.speed -= (v.speed > 0 ? (kind === 'car' ? CAR.brake : tune.accel) : tune.accel * 0.55) * dt;
  else v.speed *= Math.max(0, 1 - tune.drag * 2.1 * dt);
  // off-road drag on the grass and sand
  if (kind === 'car' && (code === T.GRASS || code === T.MEADOW || code === T.SAND || code === T.FOREST || code === T.HILL || code === T.PEAK)) v.speed *= Math.max(0, 1 - 0.7 * dt);
  v.speed = Math.max(-tune.reverse, Math.min(max, v.speed));
  const steerGrip = Math.min(1, Math.abs(v.speed) / (kind === 'car' ? 170 : 110));
  v.angle += steer * tune.turn * dt * steerGrip * (v.speed < 0 ? -1 : 1);
  const ox = v.x;
  const oy = v.y;
  const nx = v.x + Math.cos(v.angle) * v.speed * dt;
  const ny = v.y + Math.sin(v.angle) * v.speed * dt;
  if (!blocked(world, nx, ny, kind, tune.radius)) {
    v.x = nx;
    v.y = ny;
  } else if (!blocked(world, nx, v.y, kind, tune.radius)) {
    v.x = nx;
    v.speed *= 0.93;
  } else if (!blocked(world, v.x, ny, kind, tune.radius)) {
    v.y = ny;
    v.speed *= 0.93;
  } else v.speed *= -0.28;
  const moved = Math.hypot(v.x - ox, v.y - oy);
  if (kind === 'car') game.carPx += moved;
  else game.boatPx += moved;
}

/* ---------- the simulation step ---------- */

function updateDay(dt) {
  game.dayT = (DAY.start + game.time / DAY.seconds) % 1;
  if (game.dayOverride != null) game.dayT = game.dayOverride;
}

function fixedStep(dt) {
  const mode = game.mode;
  if (mode === 'title') {
    game.dayT = DAY.start;
    // the harbor drifts slowly behind the title card
    const k = 1 - Math.exp(-dt * 0.5);
    game.cam.x += (world.siteById.harbor.x - 640 + Math.sin(game.time * 0.11) * 90 - game.cam.x) * k;
    game.cam.y += (world.siteById.harbor.y - 360 + 30 - game.cam.y) * k;
    return;
  }
  if (mode === 'play' || mode === 'ending') updateDay(dt);
  if (game.toast) {
    game.toast.age += dt;
    if (game.toast.age >= game.toast.life) game.toast = null;
  }
  if (mode === 'play' || mode === 'ending' || mode === 'dialogue') {
    // the Keeper turns to face the player when they are close
    const k = game.keeper;
    const dx = game.player.x - k.x;
    const dy = game.player.y - k.y;
    const d = Math.hypot(dx, dy);
    if (d < 150) k.angle += Math.atan2(Math.sin(Math.atan2(dy, dx) - k.angle), Math.cos(Math.atan2(dy, dx) - k.angle)) * Math.min(1, dt * 6);
    k.speed = 0;
  }
  if (game.dialogue) game.dialogue.age += dt;
  if (mode !== 'play') return;

  if (game.riding === 'car') {
    driveVehicle(game.car, 'car', dt);
    game.player.x = game.car.x;
    game.player.y = game.car.y;
    game.player.angle = game.car.angle;
    game.player.speed = 0;
  } else if (game.riding === 'boat') {
    driveVehicle(game.boat, 'boat', dt);
    game.player.x = game.boat.x;
    game.player.y = game.boat.y;
    game.player.angle = game.boat.angle;
    game.player.speed = 0;
  } else {
    moveFoot(dt);
  }

  // discoveries
  for (const s of world.sites) {
    if (game.visited.has(s.id)) continue;
    const reach = s.kind === 'town' ? 200 : 130;
    if (dist(game.player, s) < reach) {
      game.visited.add(s.id);
      toast(s.name, s.blurb, 3.6);
    }
  }

  // prompts
  game.prompt = findPrompt();

  // keep the dashed route fresh: replan when it is missing, the riding changed, or the line starts far away
  game.routeTimer -= dt;
  const key = `${game.step}:${game.riding}`;
  const r0 = game.route[0];
  const stale = key !== game.routeKey || !r0 || Math.hypot(r0[0] - game.player.x, r0[1] - game.player.y) > 320;
  if (game.routeTimer <= 0 && stale) computeRoute();

  // camera
  const k = 1 - Math.exp(-dt * 6.5);
  const tx = Math.max(0, Math.min(worldW - VIEW.width, game.player.x - VIEW.width / 2));
  const ty = Math.max(0, Math.min(worldH - VIEW.height, game.player.y - VIEW.height / 2));
  game.cam.x += (tx - game.cam.x) * k;
  game.cam.y += (ty - game.cam.y) * k;

  game.walked = Math.round(game.walkedPx / 16);
  game.ridesRoad = Math.round(game.carPx / 16);
  game.ridesSea = Math.round(game.boatPx / 16);
}

/* ---------- edge actions, once per frame ---------- */

function advanceDialogue() {
  const d = game.dialogue;
  if (!d) return;
  const line = d.lines[d.page] || '';
  if (d.age * 62 < line.length) {
    d.age = 99;
    return;
  }
  if (d.page < d.lines.length - 1) {
    d.page += 1;
    d.age = 0;
  } else closeDialogue();
}

function handleEdges() {
  if (game.mode === 'title') {
    if (input.pressed('Enter', 'Space', 'Pointer') || input.takeClick()) {
      game.mode = 'play';
      game.cam.x = clampCam(game.player.x - VIEW.width / 2, worldW - VIEW.width);
      game.cam.y = clampCam(game.player.y - VIEW.height / 2, worldH - VIEW.height);
      refreshTarget();
      computeRoute();
      toast(KEEPER_NAME, 'By the fountain on the plaza, in Harbor\'s Rest', 3.8);
    }
    return;
  }
  if (game.mode === 'dialogue') {
    if (input.pressed('KeyE', 'Space', 'Enter')) advanceDialogue();
    return;
  }
  if (game.mode === 'ending') {
    if (input.pressed('Enter', 'Space', 'KeyE')) game.mode = 'play';
    return;
  }
  if (game.mode === 'map') {
    if (input.pressed('KeyM', 'Escape', 'Tab')) game.mode = 'play';
    return;
  }
  // mode === 'play'
  if (input.pressed('KeyM')) {
    game.mode = 'map';
    return;
  }
  if (input.pressed('KeyE')) {
    if (game.dialogue) advanceDialogue();
    else if (game.prompt && game.prompt.key === 'E') doInteract(game.prompt.act);
  }
  if (input.pressed('KeyF')) {
    if (game.riding) stepOut();
    else if (game.prompt && (game.prompt.act === 'car' || game.prompt.act === 'boat')) board(game.prompt.act);
    else {
      // also allow boarding without the prompt if the vehicle is close enough
      if (dist(game.player, game.car) < 72) board('car');
      else if (dist(game.player, game.boat) < 86) board('boat');
    }
  }
}

function clampCam(v, max) {
  return Math.max(0, Math.min(max, v));
}

/* ---------- the frame loop ---------- */

let lastNow = 0;
let acc = 0;

function frame(now) {
  const dt = lastNow ? Math.min(0.1, Math.max(0, (now - lastNow) / 1000)) : STEP;
  lastNow = now;
  game.time += dt;
  handleEdges();
  acc += dt;
  let n = 0;
  while (acc >= STEP && n < 6) {
    fixedStep(STEP);
    acc -= STEP;
    n += 1;
  }
  if (n >= 6) acc = 0;
  renderFrame();
  input.endFrame();
  requestAnimationFrame(frame);
}

function renderFrame() {
  renderer.resizeIfNeeded?.();
  renderer.drawWorld(game, game.cam);
  renderer.withHud((ctx) => drawHud(ctx, game));
}

refreshTarget();
game.cam.x = clampCam(world.siteById.harbor.x - VIEW.width / 2, worldW - VIEW.width);
game.cam.y = clampCam(world.siteById.harbor.y - VIEW.height / 2, worldH - VIEW.height);

// a small handle for the screenshot script and the curious: read state, jump around, start steps
window.__driftlight = {
  game,
  world,
  STEPS,
  setStep,
  renderFrame,
  computeRoute,
  toast,
  openDialogue(who, lines) {
    openDialogue(who, lines, null);
  },
  teleport(x, y) {
    game.player.x = x;
    game.player.y = y;
    game.cam.x = clampCam(x - VIEW.width / 2, worldW - VIEW.width);
    game.cam.y = clampCam(y - VIEW.height / 2, worldH - VIEW.height);
  },
};

startShots(window.__driftlight);
requestAnimationFrame(frame);
