// Builds the island of Driftlight from a seed: coast and biomes from smooth noise, landmarks
// snapped onto fitting ground, dirt roads and bridges laid by A* between them, and the town of
// Harbor's Rest with its plaza, houses, dock, car, boat and Keeper.
import { T, TILE, WORLD, TERRAIN, SITE_PLAN, ROAD_CHAIN, FOOT, CAR, BOAT } from './config.js';
import { fbm, hash2, clamp } from './random.js';

const { cols, rows } = WORLD;
const idxOf = (tx, ty) => ty * cols + tx;
const inGrid = (tx, ty) => tx >= 0 && ty >= 0 && tx < cols && ty < rows;
const isWater = (t) => t === T.DEEP || t === T.SEA;
const isLand = (t) => t >= T.SAND && t <= T.PEAK;

/** Three small outer islets, as [tileX, tileY, radiusX, radiusY]. Gull Rock holds the chest. */
const ISLETS = [
  [27, 124, 7, 5.5],
  [172, 26, 6, 5],
  [148, 128, 5.5, 4.5],
];

/** Elevation at fractional tile coordinates: noise shaped into one main island plus islets. */
function elevation(x, y, seed) {
  const nx = (x / cols - 0.5) / 0.47;
  const ny = (y / rows - 0.5) / 0.45;
  const d2 = nx * nx + ny * ny;
  let e = 0.58 * fbm(x, y, 1 / 26, 5, seed) + 0.42 * (1 - d2 * 0.95);
  for (let i = 0; i < ISLETS.length; i += 1) {
    const [cx, cy, rx, ry] = ISLETS[i];
    const r2 = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
    const bump = 0.615 - 0.85 * r2 + 0.09 * (fbm(x, y, 1 / 9, 3, seed + 41) - 0.5);
    if (bump > e) e = bump;
  }
  return e;
}

/** Turns the elevation and moisture fields into a terrain code for each tile. */
function paintBiomes(seed) {
  const grid = new Uint8Array(cols * rows);
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const e = elevation(x + 0.5, y + 0.5, seed);
      const wet = fbm(x, y, 1 / 19, 4, seed + 77);
      let t;
      if (e < 0.44) t = T.DEEP;
      else if (e < 0.487) t = T.SEA;
      else if (e < 0.516) t = T.SAND;
      else if (e > 0.83) t = T.PEAK;
      else if (e > 0.69) t = T.HILL;
      else if (wet > 0.565) t = T.FOREST;
      else if (wet < 0.43) t = T.MEADOW;
      else t = T.GRASS;
      grid[idxOf(x, y)] = t;
    }
  }
  return grid;
}

/** How many tiles of the given predicate sit within `r` tiles (square window, cheap and stable). */
function countNear(grid, tx, ty, r, pred) {
  let n = 0;
  for (let y = ty - r; y <= ty + r; y += 1) {
    for (let x = tx - r; x <= tx + r; x += 1) {
      if (inGrid(x, y) && pred(grid[idxOf(x, y)])) n += 1;
    }
  }
  return n;
}

/** Is the tile a fit for this kind of landmark? */
function fits(grid, plan, tx, ty) {
  const t = grid[idxOf(tx, ty)];
  switch (plan.kind) {
    case 'town': {
      if (t !== T.GRASS && t !== T.MEADOW && t !== T.SAND && t !== T.FOREST) return false;
      let land = 0;
      for (let y = ty - 5; y <= ty + 5; y += 1) for (let x = tx - 7; x <= tx + 7; x += 1) {
        if (inGrid(x, y) && !isWater(grid[idxOf(x, y)])) land += 1;
      }
      // A harbor town sits on the shore: at least a few tiles of water within nine tiles.
      return land === 15 * 11 && countNear(grid, tx, ty, 9, isWater) >= 3;
    }
    case 'lighthouse':
      return isLand(t) && t !== T.PEAK && countNear(grid, tx, ty, 3, isWater) >= 6;
    case 'arch':
      return isLand(t) && t !== T.PEAK && countNear(grid, tx, ty, 3, isWater) >= 10;
    case 'islet': {
      if (!isLand(t)) return false;
      const water = countNear(grid, tx, ty, 6, isWater);
      const land = countNear(grid, tx, ty, 4, isLand);
      return water >= 90 && land >= 10 && land <= 60;
    }
    case 'windmill':
      return t === T.HILL || t === T.GRASS || t === T.MEADOW;
    case 'observatory':
      return t === T.HILL || t === T.GRASS;
    case 'stones':
      return t === T.GRASS || t === T.MEADOW || t === T.HILL;
    case 'grove':
      return t === T.FOREST;
    default:
      return isLand(t);
  }
}

/** Find the closest fitting tile to the planned position (searched exhaustively, deterministic). */
function snapSite(grid, plan) {
  let best = null;
  let bestCost = Infinity;
  const R = 46;
  for (let dy = -R; dy <= R; dy += 1) {
    for (let dx = -R; dx <= R; dx += 1) {
      const tx = plan.x + dx;
      const ty = plan.y + dy;
      if (!inGrid(tx, ty)) continue;
      const dist = Math.hypot(dx, dy);
      if (dist >= bestCost) continue;
      if (!fits(grid, plan, tx, ty)) continue;
      bestCost = dist;
      best = { tx, ty };
    }
  }
  return best ?? { tx: plan.x, ty: plan.y };
}

/** A binary min-heap of [priority, value] pairs used by the path finder. */
function heapPush(heap, item) {
  heap.push(item);
  let i = heap.length - 1;
  while (i > 0) {
    const p = (i - 1) >> 1;
    if (heap[p][0] <= heap[i][0]) break;
    [heap[p], heap[i]] = [heap[i], heap[p]];
    i = p;
  }
}

function heapPop(heap) {
  const top = heap[0];
  const last = heap.pop();
  if (heap.length > 0) {
    heap[0] = last;
    let i = 0;
    for (;;) {
      const l = i * 2 + 1;
      const r = l + 1;
      let m = i;
      if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
      if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
      if (m === i) break;
      [heap[m], heap[i]] = [heap[i], heap[m]];
      i = m;
    }
  }
  return top;
}

const DIRS = [
  [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
  [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2],
];

/**
 * A* between two tiles. `costOf(tx, ty, code)` returns a per-tile cost, Infinity for blocked.
 * Diagonal steps may not cut corners through blocked tiles.
 */
function findPath(grid, from, to, costOf) {
  const n = cols * rows;
  const g = new Float32Array(n).fill(Infinity);
  const came = new Int32Array(n).fill(-1);
  const closed = new Uint8Array(n);
  const start = idxOf(from.tx, from.ty);
  const goal = idxOf(to.tx, to.ty);
  g[start] = 0;
  const open = [];
  heapPush(open, [Math.hypot(to.tx - from.tx, to.ty - from.ty), start]);
  while (open.length > 0) {
    const [, cur] = heapPop(open);
    if (cur === goal) break;
    if (closed[cur]) continue;
    closed[cur] = 1;
    const cx = cur % cols;
    const cy = (cur / cols) | 0;
    for (let d = 0; d < 8; d += 1) {
      const [dx, dy, mult] = DIRS[d];
      const nx = cx + dx;
      const ny = cy + dy;
      if (!inGrid(nx, ny)) continue;
      const step = costOf(nx, ny, grid[idxOf(nx, ny)]);
      if (!Number.isFinite(step)) continue;
      if (dx !== 0 && dy !== 0) {
        if (!Number.isFinite(costOf(cx + dx, cy, grid[idxOf(cx + dx, cy)]))) continue;
        if (!Number.isFinite(costOf(cx, cy + dy, grid[idxOf(cx, cy + dy)]))) continue;
      }
      const ni = idxOf(nx, ny);
      if (closed[ni]) continue;
      const ng = g[cur] + step * mult;
      if (ng < g[ni]) {
        g[ni] = ng;
        came[ni] = cur;
        heapPush(open, [ng + Math.hypot(to.tx - nx, to.ty - ny), ni]);
      }
    }
  }
  if (came[goal] === -1 && goal !== start) return null;
  const out = [];
  for (let cur = goal; cur !== -1; cur = came[cur]) out.push({ tx: cur % cols, ty: (cur / cols) | 0 });
  out.reverse();
  return out;
}

/** Drops interior points of straight runs so a road is stored as corners only. */
function simplify(path) {
  if (path.length <= 2) return path;
  const out = [path[0]];
  for (let i = 1; i < path.length - 1; i += 1) {
    const a = path[i - 1];
    const b = path[i];
    const c = path[i + 1];
    if (b.tx - a.tx !== c.tx - b.tx || b.ty - a.ty !== c.ty - b.ty) out.push(b);
  }
  out.push(path[path.length - 1]);
  return out;
}

/** Per-tile cost of a road cutting through this terrain; bridges are expensive but allowed. */
function roadCost(code) {
  switch (code) {
    case T.ROAD:
    case T.BRICK:
    case T.BRIDGE:
      return 0.4;
    case T.DOCK:
      return Infinity;
    case T.DEEP:
      return 30;
    case T.SEA:
      return 12;
    case T.SAND:
      return 1.1;
    case T.GRASS:
    case T.MEADOW:
      return 1;
    case T.FOREST:
      return 1.7;
    case T.HILL:
      return 2.0;
    case T.PEAK:
      return 3.4;
    default:
      return 1;
  }
}

const tileToPx = (t) => (t + 0.5) * TILE;

/** Makes sure walking is possible on a landmark's own tile and its four neighbours. */
function clearSiteGround(grid, tx, ty) {
  const t = grid[idxOf(tx, ty)];
  if (t === T.FOREST || t === T.HILL || t === T.PEAK) grid[idxOf(tx, ty)] = T.GRASS;
}

/** Lays the roads of the chain and returns their polylines in pixels. */
function layRoads(grid, siteAt) {
  const paths = [];
  for (let i = 0; i < ROAD_CHAIN.length - 1; i += 1) {
    const a = siteAt[ROAD_CHAIN[i]];
    const b = siteAt[ROAD_CHAIN[i + 1]];
    const tiles = findPath(grid, a, b, (_x, _y, code) => roadCost(code));
    if (!tiles) continue;
    const corners = simplify(tiles);
    paths.push({
      from: ROAD_CHAIN[i],
      to: ROAD_CHAIN[i + 1],
      tiles,
      points: corners.map((p) => [tileToPx(p.tx), tileToPx(p.ty)]),
    });
    for (const p of tiles) {
      const idx = idxOf(p.tx, p.ty);
      const code = grid[idx];
      if (isWater(code)) grid[idx] = T.BRIDGE;
      else if (code !== T.BRIDGE) grid[idx] = T.ROAD;
    }
  }
  return paths;
}

/** Flattens the town rectangle into cobbles, keeping the roads that cross it. */
function makeTownSquare(grid, cx, cy, halfW, halfH) {
  for (let y = cy - halfH; y <= cy + halfH; y += 1) {
    for (let x = cx - halfW; x <= cx + halfW; x += 1) {
      if (!inGrid(x, y)) continue;
      const idx = idxOf(x, y);
      if (grid[idx] === T.ROAD || grid[idx] === T.BRIDGE) continue;
      grid[idx] = T.BRICK;
    }
  }
}

/** A house is placed only if every tile under it is free cobble (no road, no water). */
function placeHouse(grid, buildings, cx, cy, wTiles, hTiles, roof, kind) {
  const x0 = cx - Math.floor((wTiles - 1) / 2);
  const x1 = cx + Math.ceil((wTiles - 1) / 2);
  const y0 = cy - Math.floor((hTiles - 1) / 2);
  const y1 = cy + Math.ceil((hTiles - 1) / 2);
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      if (!inGrid(x, y) || grid[idxOf(x, y)] !== T.BRICK) return false;
    }
  }
  const b = { x: tileToPx(cx), y: tileToPx(cy), w: wTiles * TILE, h: hTiles * TILE, roof, kind };
  for (const other of buildings) {
    if (Math.abs(other.x - b.x) < (other.w + b.w) / 2 + TILE && Math.abs(other.y - b.y) < (other.h + b.h) / 2 + TILE) return false;
  }
  buildings.push(b);
  return true;
}

/** Finds the nearest water tile to (tx, ty) within `maxR`, searching rings outwards. */
function nearestWater(grid, tx, ty, maxR) {
  for (let r = 1; r <= maxR; r += 1) {
    for (let dy = -r; dy <= r; dy += 1) {
      for (let dx = -r; dx <= r; dx += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = tx + dx;
        const y = ty + dy;
        if (inGrid(x, y) && isWater(grid[idxOf(x, y)])) return { x, y, dx, dy, dist: r };
      }
    }
  }
  return null;
}

/** The direction from the town to the water, snapped to the nearest of the four axes. */
function dockDirection(dx, dy) {
  return Math.abs(dx) >= Math.abs(dy) ? [Math.sign(dx) || 1, 0] : [0, Math.sign(dy) || 1];
}

/** Lays a wooden pier from the shore into the water; returns the pier tiles and the mooring. */
function buildDock(grid, water, townCx, townCy) {
  const [ux, uy] = dockDirection(water.dx, water.dy);
  const side = ux !== 0 ? [0, 1] : [1, 0];
  const pier = [];
  for (let i = -2; i <= 4; i += 1) {
    for (let s = 0; s <= 1; s += 1) {
      const x = water.x + ux * i + side[0] * s;
      const y = water.y + uy * i + side[1] * s;
      if (!inGrid(x, y) || grid[idxOf(x, y)] === T.BRICK || grid[idxOf(x, y)] === T.ROAD) continue;
      if (i < 0 && !isWater(grid[idxOf(x, y)]) && !isLand(grid[idxOf(x, y)])) continue;
      grid[idxOf(x, y)] = T.DOCK;
      pier.push({ x, y });
    }
  }
  let moor = { x: water.x + ux * 6, y: water.y + uy * 6 };
  for (let r = 0; r < 6; r += 1) {
    const cand = { x: moor.x + side[0] * r, y: moor.y + side[1] * r };
    if (inGrid(cand.x, cand.y) && isWater(grid[idxOf(cand.x, cand.y)])) { moor = cand; break; }
  }
  const shoreDist = Math.hypot(water.x - townCx, water.y - townCy);
  return { pier, moor, dir: [ux, uy], shoreDist };
}

/** Builds the whole world for a seed. Pure data: no canvas, so it also runs outside a browser. */
export function buildWorld(seed) {
  const grid = paintBiomes(seed);

  // 1. Snap every planned landmark onto fitting ground.
  const sites = [];
  const siteAt = {};
  for (const plan of SITE_PLAN) {
    const snapped = snapSite(grid, plan);
    clearSiteGround(grid, snapped.tx, snapped.ty);
    const site = {
      id: plan.id, name: plan.name, kind: plan.kind, blurb: plan.blurb,
      tx: snapped.tx, ty: snapped.ty, x: tileToPx(snapped.tx), y: tileToPx(snapped.ty),
    };
    sites.push(site);
    siteAt[site.id] = snapped;
  }

  // 2. The town square and the dock, then the roads that connect everything.
  const harbor = siteAt.harbor;
  const halfW = 8;
  const halfH = 7;
  makeTownSquare(grid, harbor.tx, harbor.ty, halfW, halfH);
  const water = nearestWater(grid, harbor.tx, harbor.ty, 12);
  const dock = water ? buildDock(grid, water, harbor.tx, harbor.ty) : null;

  // 3. The road loop, then houses placed in the free cobble around the open plaza centre.
  const roads = layRoads(grid, siteAt);
  const buildings = [];
  const roofs = ['#b5533c', '#3f7c8c', '#c98a3d', '#8a4f6e', '#4f7a4a', '#a45a3a'];
  const spots = [];
  for (let oy = -5; oy <= 5; oy += 4) {
    for (let ox = -6; ox <= 6; ox += 4) {
      spots.push({ tx: harbor.tx + ox, ty: harbor.ty + oy, d: Math.hypot(ox, oy) });
    }
  }
  spots.sort((a, b) => b.d - a.d || a.ty - b.ty || a.tx - b.tx);
  const wantHouses = 7;
  let placed = 0;
  for (const s of spots) {
    if (placed >= wantHouses) break;
    if (s.d < 3) continue;
    if (placeHouse(grid, buildings, s.tx, s.ty, 4, 3, roofs[placed % roofs.length], 'house')) placed += 1;
  }
  for (const s of spots) {
    if (s.d >= 3 && s.d <= 7 && placeHouse(grid, buildings, s.tx, s.ty, 4, 3, '#7a3b2e', 'hall')) break;
  }

  // 4. Tile mask of buildings, so spawns and routing never land inside a house.
  const buildingMask = new Uint8Array(cols * rows);
  for (const b of buildings) {
    const x0 = Math.max(0, Math.floor((b.x - b.w / 2) / TILE));
    const x1 = Math.min(cols - 1, Math.floor((b.x + b.w / 2) / TILE));
    const y0 = Math.max(0, Math.floor((b.y - b.h / 2) / TILE));
    const y1 = Math.min(rows - 1, Math.floor((b.y + b.h / 2) / TILE));
    for (let y = y0; y <= y1; y += 1) for (let x = x0; x <= x1; x += 1) buildingMask[idxOf(x, y)] = 1;
  }

  // 5. Spawns: the Keeper and the player on the plaza, the car at the town's edge on the road,
  //    the boat moored off the pier.
  const freePx = (ox, oy) => {
    for (let r = 0; r <= 6; r += 1) {
      for (let dy = -r; dy <= r; dy += 1) {
        for (let dx = -r; dx <= r; dx += 1) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const tx = harbor.tx + ox + dx;
          const ty = harbor.ty + oy + dy;
          if (!inGrid(tx, ty)) continue;
          const i = idxOf(tx, ty);
          if (grid[i] === T.BRICK && !buildingMask[i]) return { x: tileToPx(tx), y: tileToPx(ty), tx, ty };
        }
      }
    }
    const tx = harbor.tx + ox;
    const ty = harbor.ty + oy;
    return { x: tileToPx(tx), y: tileToPx(ty), tx, ty };
  };
  const keeper = freePx(2, -1);
  const player = freePx(-1, 2);
  let car = { x: keeper.x, y: keeper.y, angle: 0 };
  let boat = { x: keeper.x, y: keeper.y, angle: 0 };

  const firstRoad = roads[0];
  if (firstRoad) {
    let leave = firstRoad.tiles.findIndex((p) => Math.hypot(p.tx - harbor.tx, p.ty - harbor.ty) > 8.5);
    if (leave < 0 || leave >= firstRoad.tiles.length - 1) leave = Math.max(0, firstRoad.tiles.length - 2);
    const p = firstRoad.tiles[leave];
    const q = firstRoad.tiles[Math.min(leave + 1, firstRoad.tiles.length - 1)];
    car = { x: tileToPx(p.tx), y: tileToPx(p.ty), angle: Math.atan2(q.ty - p.ty, q.tx - p.tx) };
  }
  if (dock) {
    boat = { x: tileToPx(dock.moor.x), y: tileToPx(dock.moor.y), angle: Math.atan2(-dock.dir[1], -dock.dir[0]) };
  }

  // 5. Clear zones keep trees and flowers out of landmarks and the plaza.
  const clearZones = [{ x: tileToPx(harbor.tx), y: tileToPx(harbor.ty), r: Math.max(halfW, halfH) * TILE + 20 }];
  for (const s of sites) if (s.kind !== 'town') clearZones.push({ x: s.x, y: s.y, r: 2.6 * TILE });
  if (dock) for (const p of dock.pier) clearZones.push({ x: tileToPx(p.x), y: tileToPx(p.y), r: TILE * 1.2 });

  const isletSite = sites.find((s) => s.id === 'islet');
  const mill = siteAt.windmill;
  const millSite = sites.find((s) => s.id === 'windmill');
  millSite.angle = Math.atan2(siteAt.harbor.ty - mill.ty, siteAt.harbor.tx - mill.tx) + 0.4;
  return {
    seed, cols, rows, grid, sites, siteById: Object.fromEntries(sites.map((s) => [s.id, s])),
    roads, buildings, clearZones, buildingMask,
    dock, keeper, player, car, boat,
    chest: { x: isletSite.x, y: isletSite.y + 4, taken: false },
  };
}

/** Terrain code at a pixel position, or -1 outside the world. */
export function tileAt(world, px, py) {
  const tx = Math.floor(px / TILE);
  const ty = Math.floor(py / TILE);
  if (!inGrid(tx, ty)) return -1;
  return world.grid[idxOf(tx, ty)];
}

/** Can a body of `radius` pixels stand centred at (px, py) in the given mode? */
export function blocked(world, px, py, mode, radius) {
  const pts = [[0, 0], [-radius, 0], [radius, 0], [0, -radius], [0, radius]];
  for (const [ox, oy] of pts) {
    const code = tileAt(world, px + ox, py + oy);
    if (code < 0) return true;
    if (mode === 'boat') { if (code !== T.DEEP && code !== T.SEA) return true; continue; }
    const rule = TERRAIN[code];
    if (mode === 'foot' ? rule.foot === 0 : rule.car === 0) return true;
  }
  if (mode === 'foot' || mode === 'car') {
    for (const b of world.buildings) {
      if (px + radius > b.x - b.w / 2 && px - radius < b.x + b.w / 2 && py + radius > b.y - b.h / 2 && py - radius < b.y + b.h / 2) return true;
    }
  }
  return false;
}

/** Finds a steppable path between two pixel positions and returns it as pixel points, or null. */
export function routeBetween(world, fromPx, fromPy, toPx, toPy, mode) {
  const from = { tx: clamp(Math.floor(fromPx / TILE), 0, cols - 1), ty: clamp(Math.floor(fromPy / TILE), 0, rows - 1) };
  const to = { tx: clamp(Math.floor(toPx / TILE), 0, cols - 1), ty: clamp(Math.floor(toPy / TILE), 0, rows - 1) };
  const costOf = (tx, ty, code) => {
    if (mode === 'boat') return code === T.DEEP || code === T.SEA ? 1 : Infinity;
    if (world.buildingMask[idxOf(tx, ty)] && !(tx === to.tx && ty === to.ty)) return Infinity;
    const rule = TERRAIN[code];
    const speed = mode === 'foot' ? rule.foot : rule.car;
    return speed > 0 ? 1 / Math.max(speed, 0.3) : Infinity;
  };
  const path = findPath(world.grid, from, to, costOf);
  if (!path) return null;
  const corners = simplify(path).map((p) => [tileToPx(p.tx), tileToPx(p.ty)]);
  corners[0] = [fromPx, fromPy];
  corners[corners.length - 1] = [toPx, toPy];
  return corners;
}

/** Squared distance from a pixel point to the nearest point of a road polyline, and the segment index. */
export function nearestOnRoad(road, px, py) {
  let best = Infinity;
  for (let i = 0; i < road.points.length - 1; i += 1) {
    const [ax, ay] = road.points[i];
    const [bx, by] = road.points[i + 1];
    const dx = bx - ax;
    const dy = by - ay;
    const t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    const qx = ax + dx * t;
    const qy = ay + dy * t;
    const d = (px - qx) ** 2 + (py - qy) ** 2;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

export { FOOT, CAR, BOAT, idxOf, inGrid };

