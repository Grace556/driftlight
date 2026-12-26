// Draws the world: terrain is baked once into 512 px chunk canvases (with their trees, tufts and
// rocks), then every frame paints the visible chunks, the road ribbon with its bridges, the
// buildings and landmarks, the vehicles and people, and the weather of the hour.
import { TILE, T, TERRAIN, PALETTE, VIEW, TILE as TILE_SIZE } from './config.js';
import { hash2 } from './random.js';
import { tileAt } from './worldgen.js';

const CHUNK = 16;
const CHUNK_PX = CHUNK * TILE;

const shade = (hex, factor) => {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * factor));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * factor));
  const b = Math.min(255, Math.round((n & 255) * factor));
  return `rgb(${r},${g},${b})`;
};

/** Is a tile inside a landmark's clear zone (kept free of trees and flowers)? */
function inClearZone(world, px, py) {
  for (const z of world.clearZones) {
    if ((px - z.x) ** 2 + (py - z.y) ** 2 < z.r * z.r) return true;
  }
  return false;
}

/** One tree painted top-down: a soft shadow and three stacked leaf clusters with a lit crown. */
function paintTree(g, x, y, size, seed, hue) {
  g.fillStyle = 'rgba(10, 24, 18, 0.22)';
  g.beginPath();
  g.ellipse(x + size * 0.28, y + size * 0.34, size * 0.95, size * 0.78, 0, 0, Math.PI * 2);
  g.fill();
  const dark = hue === 0 ? '#255c3a' : '#2c6a3f';
  const mid = hue === 0 ? '#2f7a47' : '#3a8a4d';
  const lit = hue === 0 ? '#4a9a58' : '#63ac61';
  g.fillStyle = dark;
  g.beginPath();
  g.arc(x, y, size, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = mid;
  g.beginPath();
  g.arc(x - size * 0.14, y - size * 0.14, size * 0.8, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = lit;
  g.beginPath();
  g.arc(x - size * 0.28, y - size * 0.28, size * 0.46, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.arc(x + size * 0.22, y - size * 0.2, size * 0.3, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(255, 255, 255, 0.14)';
  g.beginPath();
  g.arc(x - size * 0.34, y - size * 0.36, size * 0.2, 0, Math.PI * 2);
  g.fill();
  if (seed % 5 === 0) {
    g.fillStyle = '#e86a4a';
    g.beginPath();
    g.arc(x + size * 0.3, y + size * 0.28, size * 0.14, 0, Math.PI * 2);
    g.fill();
  }
}

function paintRock(g, x, y, size) {
  g.fillStyle = 'rgba(10, 24, 18, 0.2)';
  g.beginPath();
  g.ellipse(x + size * 0.25, y + size * 0.3, size, size * 0.7, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#8d969a';
  g.beginPath();
  g.ellipse(x, y, size, size * 0.82, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#b4bcbd';
  g.beginPath();
  g.ellipse(x - size * 0.2, y - size * 0.22, size * 0.55, size * 0.42, 0, 0, Math.PI * 2);
  g.fill();
}

function paintTuft(g, x, y, color) {
  g.strokeStyle = color;
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(x - 3, y + 2);
  g.lineTo(x - 4, y - 3);
  g.moveTo(x, y + 2);
  g.lineTo(x, y - 5);
  g.moveTo(x + 3, y + 2);
  g.lineTo(x + 4, y - 2);
  g.stroke();
}

function paintFlower(g, x, y, color) {
  g.fillStyle = color;
  for (let i = 0; i < 4; i += 1) {
    g.beginPath();
    g.arc(x + (i % 2 ? 3 : -2), y + (i > 1 ? 2 : -3), 1.9, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = '#ffe9a8';
  g.beginPath();
  g.arc(x, y, 1.5, 0, Math.PI * 2);
  g.fill();
}

/** Bakes one 16x16-tile chunk: ground per tile, then decoration, then water rocks. */
function buildChunk(world, cx, cy) {
  const canvas = document.createElement('canvas');
  canvas.width = CHUNK_PX;
  canvas.height = CHUNK_PX;
  const g = canvas.getContext('2d');
  const tx0 = cx * CHUNK;
  const ty0 = cy * CHUNK;
  for (let ty = ty0; ty < ty0 + CHUNK; ty += 1) {
    for (let tx = tx0; tx < tx0 + CHUNK; tx += 1) {
      if (tx < 0 || ty < 0 || tx >= world.cols || ty >= world.rows) continue;
      const code = world.grid[ty * world.cols + tx];
      const x = (tx - tx0) * TILE;
      const y = (ty - ty0) * TILE;
      const h = hash2(tx, ty, 11);
      let base = TERRAIN[code].color;
      if (code === T.DEEP) base = shade('#14384f', 0.9 + h * 0.2);
      else if (code === T.SEA) base = shade('#2a6d86', 0.92 + h * 0.16);
      else if (code === T.BRIDGE || code === T.DOCK) base = shade('#2a6d86', 0.92 + h * 0.16);
      else base = shade(base, 0.94 + h * 0.12);
      g.fillStyle = base;
      g.fillRect(x - 0.5, y - 0.5, TILE + 1, TILE + 1);

      const r2 = hash2(tx, ty, 23);
      const r3 = hash2(tx, ty, 29);
      const cx2 = x + 4 + r2 * 24;
      const cy2 = y + 4 + r3 * 24;
      if (code === T.GRASS || code === T.HILL) {
        if (r2 < 0.55) paintTuft(g, cx2, cy2, 'rgba(46, 104, 56, 0.55)');
        if (r3 < 0.05) paintFlower(g, cx2, cy2, r2 < 0.4 ? '#f4e07a' : '#f29a6b');
      } else if (code === T.MEADOW) {
        if (r2 < 0.5) paintTuft(g, cx2, cy2, 'rgba(38, 92, 48, 0.5)');
        if (r3 < 0.09) paintFlower(g, cx2, cy2, r2 < 0.5 ? '#f4e07a' : '#f2f0e6');
      } else if (code === T.SAND) {
        if (r2 < 0.3) paintTuft(g, cx2, cy2, 'rgba(176, 150, 96, 0.55)');
        g.fillStyle = 'rgba(180, 150, 96, 0.35)';
        for (let i = 0; i < 3; i += 1) {
          const a = hash2(tx * 7 + i, ty * 5, 13);
          g.fillRect(x + a * 28, y + hash2(tx, ty * 3 + i, 17) * 28, 2, 2);
        }
      } else if (code === T.FOREST) {
        if (r2 < 0.35) paintTuft(g, cx2, cy2, 'rgba(30, 78, 42, 0.6)');
      } else if (code === T.PEAK) {
        g.strokeStyle = 'rgba(140, 152, 164, 0.6)';
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(x + r2 * 20, y + r3 * 20);
        g.lineTo(x + r2 * 20 + 10, y + r3 * 20 + 6);
        g.stroke();
      } else if (code === T.BRICK) {
        g.strokeStyle = 'rgba(120, 100, 78, 0.35)';
        g.lineWidth = 1;
        const off = (ty % 2) * 8;
        g.strokeRect(x + 0.5, y + 0.5, TILE, TILE);
        g.beginPath();
        g.moveTo(x, y + 16);
        g.lineTo(x + TILE, y + 16);
        g.moveTo(x + off + 8, y);
        g.lineTo(x + off + 8, y + 16);
        g.moveTo(x + ((off + 24) % 32), y + 16);
        g.lineTo(x + ((off + 24) % 32), y + TILE);
        g.stroke();
      } else if (code === T.ROAD) {
        if (r2 < 0.35) {
          g.fillStyle = 'rgba(150, 120, 76, 0.4)';
          g.beginPath();
          g.arc(cx2, cy2, 1.8, 0, Math.PI * 2);
          g.fill();
        }
      }
    }
  }

  // Decoration: trees, bushes, rocks and reeds, kept clear of roads, sites and water.
  for (let ty = ty0; ty < ty0 + CHUNK; ty += 1) {
    for (let tx = tx0; tx < tx0 + CHUNK; tx += 1) {
      if (tx < 0 || ty < 0 || tx >= world.cols || ty >= world.rows) continue;
      const code = world.grid[ty * world.cols + tx];
      const px = (tx + 0.5) * TILE;
      const py = (ty + 0.5) * TILE;
      const ox = (tx - tx0) * TILE;
      const oy = (ty - ty0) * TILE;
      const h = hash2(tx, ty, 5);
      if (code === T.DEEP || code === T.SEA || code === T.BRIDGE || code === T.DOCK) {
        if (code === T.SEA && hash2(tx, ty, 61) < 0.05) paintRock(g, ox + 16, oy + 16, 7);
        else if (hash2(tx, ty, 67) < 0.22) {
          g.strokeStyle = 'rgba(190, 235, 245, 0.2)';
          g.lineWidth = 1.6;
          g.beginPath();
          g.arc(ox + 16, oy + 14, 7, Math.PI * 0.15, Math.PI * 0.85);
          g.stroke();
        }
        continue;
      }
      if (code === T.BRICK || code === T.ROAD || inClearZone(world, px, py)) continue;
      const sx = ox + 6 + hash2(tx, ty, 3) * 20;
      const sy = oy + 8 + hash2(tx, ty, 4) * 18;
      if (code === T.FOREST) {
        if (h < 0.78) paintTree(g, sx, sy, 12 + hash2(tx, ty, 9) * 5, tx + ty * 3, hash2(tx, ty, 2) < 0.55 ? 0 : 1);
        else if (h < 0.9) paintRock(g, sx, sy, 4);
      } else if (code === T.GRASS) {
        if (h < 0.05) paintTree(g, sx, sy, 11 + hash2(tx, ty, 9) * 5, tx + ty * 3, 1);
        else if (h < 0.12) paintFlower(g, sx, sy, hash2(tx, ty, 8) < 0.5 ? '#f4e07a' : '#f29a6b');
      } else if (code === T.MEADOW) {
        if (h < 0.04) paintTree(g, sx, sy, 10 + hash2(tx, ty, 9) * 5, tx * 3 + ty, 1);
        else if (h < 0.14) paintFlower(g, sx, sy, hash2(tx, ty, 8) < 0.5 ? '#f2f0e6' : '#f4e07a');
      } else if (code === T.HILL) {
        if (h < 0.1) paintRock(g, sx, sy, 7 + hash2(tx, ty, 9) * 4);
        else if (h < 0.16) paintTree(g, sx, sy, 9 + hash2(tx, ty, 9) * 3, tx, 0);
      } else if (code === T.PEAK) {
        if (h < 0.3) paintRock(g, sx, sy, 9);
      } else if (code === T.SAND) {
        if (h < 0.02) paintTree(g, sx, sy, 12, tx, 1);
        else if (h < 0.06) paintRock(g, sx, sy, 4);
      }
    }
  }
  return canvas;
}

function strokeRun(g, pts, color, width) {
  if (pts.length < 2) return;
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i += 1) g.lineTo(pts[i].x, pts[i].y);
  g.stroke();
}

function flushRoadRun(g, run, bridge) {
  if (bridge) {
    strokeRun(g, run, '#5b4630', 32);
    strokeRun(g, run, '#c69a62', 26);
    g.strokeStyle = 'rgba(92, 66, 38, 0.55)';
    g.lineWidth = 1.5;
    g.beginPath();
    let acc = 0;
    let next = 7;
    for (let i = 0; i < run.length - 1; i += 1) {
      const a = run[i];
      const b = run[i + 1];
      const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const ux = (b.x - a.x) / d;
      const uy = (b.y - a.y) / d;
      while (next <= acc + d) {
        const s = next - acc;
        const px = a.x + ux * s;
        const py = a.y + uy * s;
        g.moveTo(px - uy * 12, py + ux * 12);
        g.lineTo(px + uy * 12, py - ux * 12);
        next += 14;
      }
      acc += d;
    }
    g.stroke();
    return;
  }
  strokeRun(g, run, PALETTE.roadEdge, 28);
  strokeRun(g, run, PALETTE.road, 21);
  strokeRun(g, run, PALETTE.roadLight, 5);
}

/** The dirt road is a smooth ribbon: a dark verge, packed earth and a pale worn centre. */
function drawRoads(g, world, vx0, vy0, vx1, vy1) {
  for (const road of world.roads) {
    const pts = road.points.map(([px, py]) => ({ x: px, y: py }));
    let run = [];
    let runBridge = null;
    for (let i = 0; i < pts.length - 1; i += 1) {
      const a = pts[i];
      const b = pts[i + 1];
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      const n = Math.max(1, Math.ceil(d / 24));
      for (let k = 0; k < n; k += 1) {
        const p0 = { x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n };
        const p1 = { x: a.x + ((b.x - a.x) * (k + 1)) / n, y: a.y + ((b.y - a.y) * (k + 1)) / n };
        const mx = (p0.x + p1.x) / 2;
        const my = (p0.y + p1.y) / 2;
        if (mx < vx0 - 40 || mx > vx1 + 40 || my < vy0 - 40 || my > vy1 + 40) {
          if (run.length > 1) flushRoadRun(g, run, runBridge);
          run = [];
          runBridge = null;
          continue;
        }
        const bridge = tileAt(world, mx, my) === T.BRIDGE;
        if (runBridge === null) {
          runBridge = bridge;
          run = [p0, p1];
        } else if (bridge === runBridge) {
          const last = run[run.length - 1];
          if (last.x !== p0.x || last.y !== p0.y) run.push(p0);
          run.push(p1);
        } else {
          if (run.length > 1) flushRoadRun(g, run, runBridge);
          runBridge = bridge;
          run = [p0, p1];
        }
      }
    }
    if (run.length > 1) flushRoadRun(g, run, runBridge);
  }
}

/** Pier decks over the water: plank boards for every dock tile in view. */
function drawDock(g, world, vx0, vy0, vx1, vy1) {
  const tx0 = Math.max(0, Math.floor(vx0 / TILE));
  const tx1 = Math.min(world.cols - 1, Math.floor(vx1 / TILE));
  const ty0 = Math.max(0, Math.floor(vy0 / TILE));
  const ty1 = Math.min(world.rows - 1, Math.floor(vy1 / TILE));
  for (let ty = ty0; ty <= ty1; ty += 1) {
    for (let tx = tx0; tx <= tx1; tx += 1) {
      if (world.grid[ty * world.cols + tx] !== T.DOCK) continue;
      const x = tx * TILE;
      const y = ty * TILE;
      g.fillStyle = '#c69a62';
      g.fillRect(x, y, TILE, TILE);
      g.strokeStyle = 'rgba(92, 66, 38, 0.55)';
      g.lineWidth = 1.4;
      g.beginPath();
      for (let k = 1; k < 4; k += 1) {
        g.moveTo(x, y + k * 8 + 0.5);
        g.lineTo(x + TILE, y + k * 8 + 0.5);
      }
      g.stroke();
      g.strokeStyle = '#5b4630';
      g.lineWidth = 2;
      g.strokeRect(x + 1, y + 1, TILE - 2, TILE - 2);
      // mooring posts at the corners
      g.fillStyle = '#4a3524';
      g.beginPath();
      g.arc(x + 3, y + 3, 2.2, 0, Math.PI * 2);
      g.arc(x + TILE - 3, y + 3, 2.2, 0, Math.PI * 2);
      g.arc(x + 3, y + TILE - 3, 2.2, 0, Math.PI * 2);
      g.arc(x + TILE - 3, y + TILE - 3, 2.2, 0, Math.PI * 2);
      g.fill();
    }
  }
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.lineTo(x + w - r, y);
  g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r);
  g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r);
  g.quadraticCurveTo(x, y, x + r, y);
  g.closePath();
}

/** A top-down cottage: roof with a ridge, a sliver of front wall, door and lit windows. */
function drawBuilding(g, b, night) {
  const x = b.x - b.w / 2;
  const y = b.y - b.h / 2;
  g.fillStyle = 'rgba(8, 22, 16, 0.28)';
  roundRect(g, x + 7, y + 9, b.w, b.h, 6);
  g.fill();
  g.fillStyle = '#eadcc0';
  g.fillRect(x + 4, y + 10, b.w - 8, b.h - 8);
  g.fillStyle = '#c8b692';
  g.fillRect(x + 4, y + b.h - 9, b.w - 8, 9);
  const rh = b.h * 0.6;
  g.fillStyle = b.roof;
  roundRect(g, x - 3, y - 2, b.w + 6, rh + 6, 5);
  g.fill();
  g.fillStyle = 'rgba(255, 255, 255, 0.2)';
  g.fillRect(x - 1, y, b.w + 2, 5);
  g.strokeStyle = 'rgba(40, 22, 14, 0.28)';
  g.lineWidth = 1.2;
  g.beginPath();
  for (let yy = y + 10; yy < y + rh + 2; yy += 8) {
    g.moveTo(x - 1, yy + 0.5);
    g.lineTo(x + b.w + 1, yy + 0.5);
  }
  g.stroke();
  g.strokeStyle = 'rgba(40, 22, 14, 0.55)';
  g.lineWidth = 2;
  roundRect(g, x - 3, y - 2, b.w + 6, rh + 6, 5);
  g.stroke();
  g.fillStyle = '#7d6a5a';
  g.fillRect(x + b.w * 0.68, y - 10, 10, 14);
  g.fillStyle = '#5b3d2a';
  g.fillRect(b.x - 7, y + rh + 8, 14, b.h - rh - 10);
  g.fillStyle = night > 0.35 ? '#ffd66b' : '#8fc3d6';
  g.fillRect(x + 14, y + rh + 12, 10, 9);
  g.fillRect(x + b.w - 24, y + rh + 12, 10, 9);
  g.strokeStyle = '#6b4a33';
  g.lineWidth = 1.5;
  g.strokeRect(x + 14, y + rh + 12, 10, 9);
  g.strokeRect(x + b.w - 24, y + rh + 12, 10, 9);
}

/** A round stone fountain marks the plaza centre. */
function drawFountain(g, x, y) {
  g.fillStyle = 'rgba(8, 22, 16, 0.25)';
  g.beginPath();
  g.ellipse(x + 4, y + 6, 24, 20, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#b9b2a2';
  g.beginPath();
  g.arc(x, y, 22, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#8e8778';
  g.lineWidth = 2;
  g.stroke();
  g.fillStyle = '#3f8fa8';
  g.beginPath();
  g.arc(x, y, 16, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(200, 240, 250, 0.5)';
  g.beginPath();
  g.arc(x - 5, y - 5, 6, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#cfc8b6';
  g.beginPath();
  g.arc(x, y, 4, 0, Math.PI * 2);
  g.fill();
}

function drawLighthouse(g, x, y, lit, t) {
  g.fillStyle = 'rgba(8, 22, 16, 0.28)';
  g.beginPath();
  g.ellipse(x + 6, y + 8, 44, 38, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#6f7a80';
  g.beginPath();
  g.arc(x, y, 40, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#8d979c';
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * Math.PI * 2 + 0.3;
    g.beginPath();
    g.arc(x + Math.cos(a) * 34, y + Math.sin(a) * 34, 6, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = '#f3efe4';
  g.beginPath();
  g.arc(x, y, 30, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#cf4a3c';
  g.lineWidth = 7;
  g.beginPath();
  g.arc(x, y, 23, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.arc(x, y, 10, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = '#27323a';
  g.beginPath();
  g.arc(x, y, 7, 0, Math.PI * 2);
  g.fill();
  if (lit) {
    g.fillStyle = `rgba(255, 233, 150, ${0.75 + 0.25 * Math.sin(t * 5)})`;
    g.beginPath();
    g.arc(x, y, 4.5, 0, Math.PI * 2);
    g.fill();
    const sweep = t * 0.9;
    for (let k = 0; k < 2; k += 1) {
      const a = sweep + k * Math.PI;
      const grd = g.createRadialGradient(x, y, 8, x, y, 260);
      grd.addColorStop(0, 'rgba(255, 236, 160, 0.42)');
      grd.addColorStop(1, 'rgba(255, 236, 160, 0)');
      g.fillStyle = grd;
      g.beginPath();
      g.moveTo(x, y);
      g.arc(x, y, 260, a - 0.16, a + 0.16);
      g.closePath();
      g.fill();
    }
  }
}

function drawWindmill(g, x, y, angle, t) {
  g.fillStyle = 'rgba(8, 22, 16, 0.28)';
  g.beginPath();
  g.ellipse(x + 7, y + 9, 40, 34, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#8a6a4a';
  g.beginPath();
  g.arc(x, y, 36, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#e7dcc6';
  g.beginPath();
  g.arc(x, y, 31, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#b9a888';
  g.lineWidth = 2;
  g.stroke();
  for (let i = 0; i < 4; i += 1) {
    const a = t * 0.9 + angle + (i * Math.PI) / 2;
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.fillStyle = '#6b4a33';
    g.fillRect(6, -3.5, 58, 7);
    g.fillStyle = 'rgba(252, 246, 230, 0.96)';
    g.fillRect(20, 4, 42, 22);
    g.strokeStyle = '#8d775a';
    g.lineWidth = 1.5;
    g.strokeRect(20, 4, 42, 22);
    g.beginPath();
    for (let k = 1; k < 4; k += 1) {
      g.moveTo(20 + k * 10.5, 4);
      g.lineTo(20 + k * 10.5, 26);
    }
    g.stroke();
    g.restore();
  }
  g.fillStyle = '#6b4a33';
  g.beginPath();
  g.arc(x, y, 8, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#b98a55';
  g.beginPath();
  g.arc(x, y, 3.5, 0, Math.PI * 2);
  g.fill();
}

function drawStones(g, x, y, t, ranked) {
  g.fillStyle = 'rgba(200, 222, 214, 0.16)';
  g.beginPath();
  g.arc(x, y, 40, 0, Math.PI * 2);
  g.fill();
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * Math.PI * 2 + 0.35;
    const sx = x + Math.cos(a) * 58;
    const sy = y + Math.sin(a) * 46;
    g.fillStyle = 'rgba(8, 22, 16, 0.25)';
    g.beginPath();
    g.ellipse(sx + 5, sy + 7, 15, 12, 0, 0, Math.PI * 2);
    g.fill();
    g.save();
    g.translate(sx, sy);
    g.rotate(a + Math.PI / 2);
    g.fillStyle = i % 2 ? '#8b949b' : '#7c868d';
    g.beginPath();
    g.ellipse(0, 0, 12, 19, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#aab3b8';
    g.beginPath();
    g.ellipse(-3, -5, 7, 11, 0, 0, Math.PI * 2);
    g.fill();
    if (i === 4) {
      g.fillStyle = `rgba(127, 230, 216, ${0.65 + 0.35 * Math.sin(t * 3)})`;
      g.beginPath();
      g.arc(0, 1, 4, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }
  g.strokeStyle = `rgba(127, 230, 216, ${ranked ? 0.75 + 0.25 * Math.sin(t * 3) : 0.35})`;
  g.lineWidth = 2.5;
  g.beginPath();
  for (let i = 0; i <= 24; i += 1) {
    const a = (i / 24) * Math.PI * 5 + t * 0.6;
    const r = 4 + i * 0.7;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r * 0.8;
    if (i === 0) g.moveTo(px, py);
    else g.lineTo(px, py);
  }
  g.stroke();
}

function drawObservatory(g, x, y, t, on) {
  g.fillStyle = 'rgba(8, 22, 16, 0.3)';
  g.beginPath();
  g.ellipse(x + 8, y + 10, 48, 42, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#cfc7b4';
  g.beginPath();
  g.arc(x, y, 46, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#9a927f';
  g.lineWidth = 2.5;
  g.stroke();
  const grd = g.createRadialGradient(x - 14, y - 16, 4, x, y, 38);
  grd.addColorStop(0, '#e0a055');
  grd.addColorStop(1, '#8a4f27');
  g.fillStyle = grd;
  g.beginPath();
  g.arc(x, y, 36, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(255, 236, 200, 0.3)';
  g.beginPath();
  g.arc(x - 14, y - 16, 10, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#3d2a1c';
  g.lineWidth = 2;
  g.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 + 0.26;
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * 36, y + Math.sin(a) * 36);
  }
  g.stroke();
  // the telescope slit turns slowly toward the sky
  g.save();
  g.translate(x, y);
  g.rotate(-0.7 + Math.sin(t * 0.15) * 0.5);
  g.fillStyle = '#26242a';
  g.fillRect(0, -6, 44, 12);
  g.fillStyle = on ? '#bfe9ff' : '#6f9fc0';
  g.fillRect(30, -4, 12, 8);
  g.restore();
  g.fillStyle = '#6b4a33';
  g.beginPath();
  g.arc(x, y, 7, 0, Math.PI * 2);
  g.fill();
}

function drawArch(g, x, y) {
  g.fillStyle = 'rgba(8, 22, 16, 0.28)';
  g.beginPath();
  g.ellipse(x + 6, y + 10, 54, 34, 0, 0, Math.PI * 2);
  g.fill();
  const rock = (rx, ry, w, h, rot) => {
    g.save();
    g.translate(x + rx, y + ry);
    g.rotate(rot);
    g.fillStyle = '#7f8a90';
    g.beginPath();
    g.ellipse(0, 0, w, h, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#a3adb1';
    g.beginPath();
    g.ellipse(-w * 0.22, -h * 0.26, w * 0.6, h * 0.55, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  };
  rock(0, -30, 40, 13, 0.05);
  rock(-36, 2, 17, 26, -0.25);
  rock(36, 4, 16, 25, 0.3);
  rock(-20, -22, 15, 12, -0.4);
  rock(22, -20, 16, 11, 0.35);
  g.fillStyle = '#1d3f52';
  g.beginPath();
  g.ellipse(x, y + 2, 15, 11, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(220, 244, 250, 0.65)';
  g.lineWidth = 2;
  g.beginPath();
  g.ellipse(x, y + 2, 16, 12, 0, 0.2, Math.PI - 0.2);
  g.stroke();
}

function drawGrove(g, x, y, t) {
  g.fillStyle = 'rgba(20, 60, 44, 0.35)';
  g.beginPath();
  g.arc(x, y, 62, 0, Math.PI * 2);
  g.fill();
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * Math.PI * 2 + 0.2;
    const r = i % 2 ? 60 : 52;
    paintTree(g, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.86, 24 + (i % 3) * 3, i + 10, i % 3 === 0 ? 0 : 1);
  }
  g.fillStyle = `rgba(180, 240, 170, ${0.18 + 0.1 * Math.sin(t * 1.4)})`;
  g.beginPath();
  g.arc(x, y, 22, 0, Math.PI * 2);
  g.fill();
}

/** A person seen from above: cloak, pack on the back, head turned the way they walk. */
function drawWalker(g, e, t, scale = 1.35) {
  g.save();
  g.translate(e.x, e.y);
  g.scale(scale, scale);
  g.translate(-e.x, -e.y);
  const fx = Math.cos(e.angle);
  const fy = Math.sin(e.angle);
  const step = e.speed > 6 ? Math.sin(t * 11 + e.x * 0.02) * 1.2 : 0;
  g.fillStyle = 'rgba(8, 22, 16, 0.3)';
  g.beginPath();
  g.ellipse(e.x + 3, e.y + 6, 13, 8, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#3b2d25';
  g.beginPath();
  g.ellipse(e.x - fy * (6 + step), e.y + fx * (6 + step), 4.2, 3.2, e.angle, 0, Math.PI * 2);
  g.ellipse(e.x + fy * (6 - step), e.y - fx * (6 - step), 4.2, 3.2, e.angle, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = e.cloak;
  g.beginPath();
  g.arc(e.x, e.y, 10.5, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(20, 14, 12, 0.55)';
  g.lineWidth = 1.5;
  g.stroke();
  g.fillStyle = e.pack;
  g.beginPath();
  g.arc(e.x - fx * 6, e.y - fy * 6, 5.5, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#f2cda6';
  g.beginPath();
  g.arc(e.x + fx * 3.2, e.y + fy * 3.2 - 2.5, 6.6, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = e.hair;
  g.beginPath();
  g.arc(e.x + fx * 2.4, e.y + fy * 2.4 - 3.4, 6.6, e.angle + Math.PI * 0.5, e.angle + Math.PI * 1.5);
  g.fill();
  g.fillStyle = '#2b2320';
  g.beginPath();
  g.arc(e.x + fx * 7.4, e.y + fy * 7.4 - 2.2, 1.3, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

function drawCar(g, c) {
  g.save();
  g.translate(c.x, c.y);
  g.rotate(c.angle);
  g.fillStyle = 'rgba(8, 22, 16, 0.32)';
  g.beginPath();
  g.ellipse(3, 7, 28, 16, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#1d1d22';
  for (const [wx, wy] of [[-17, -14], [-17, 8], [7, -14], [7, 8]]) {
    roundRect(g, wx, wy, 12, 6, 2);
    g.fill();
  }
  g.fillStyle = '#d8452f';
  roundRect(g, -25, -12, 50, 24, 8);
  g.fill();
  g.strokeStyle = '#7e2418';
  g.lineWidth = 2;
  g.stroke();
  g.fillStyle = '#f6ecd8';
  g.fillRect(-24, -2.2, 48, 4.4);
  g.fillStyle = '#263743';
  roundRect(g, 6, -9, 11, 18, 3);
  g.fill();
  roundRect(g, -18, -8, 6, 16, 2);
  g.fill();
  g.fillStyle = 'rgba(160, 205, 225, 0.5)';
  g.fillRect(8, -7, 3, 14);
  g.fillStyle = '#ffe9a0';
  g.beginPath();
  g.arc(24, -8, 2.6, 0, Math.PI * 2);
  g.arc(24, 8, 2.6, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#ff6b5a';
  g.fillRect(-25, -10, 3, 5);
  g.fillRect(-25, 5, 3, 5);
  g.restore();
}

function drawBoat(g, b) {
  g.save();
  g.translate(b.x, b.y);
  g.rotate(b.angle);
  g.fillStyle = 'rgba(8, 22, 40, 0.3)';
  g.beginPath();
  g.ellipse(2, 6, 30, 12, 0, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.moveTo(31, 0);
  g.quadraticCurveTo(10, -14, -24, -11);
  g.quadraticCurveTo(-30, 0, -24, 11);
  g.quadraticCurveTo(10, 14, 31, 0);
  g.closePath();
  g.fillStyle = '#f4ead6';
  g.fill();
  g.strokeStyle = '#6b4a33';
  g.lineWidth = 2;
  g.stroke();
  g.fillStyle = '#2a8a9a';
  g.fillRect(-16, -11.5, 6, 23);
  g.fillStyle = '#c69a62';
  roundRect(g, -12, -6.5, 14, 13, 3);
  g.fill();
  g.fillStyle = '#6b4a33';
  g.beginPath();
  g.arc(2, 0, 3.4, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#e2574c';
  g.beginPath();
  g.moveTo(2, 0);
  g.lineTo(14, -5);
  g.lineTo(2, -8);
  g.closePath();
  g.fill();
  g.restore();
}

function drawChest(g, x, y, t, open) {
  g.fillStyle = 'rgba(8, 22, 16, 0.3)';
  g.beginPath();
  g.ellipse(x + 3, y + 9, 19, 9, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#8a5a2e';
  roundRect(g, x - 16, y - 12, 32, 24, 4);
  g.fill();
  g.fillStyle = open ? '#6e4520' : '#a86f3a';
  roundRect(g, x - 16, y - 12, 32, open ? 5 : 11, 4);
  g.fill();
  g.fillStyle = '#f0c75e';
  g.fillRect(x - 16, y - 3, 32, 3);
  g.fillRect(x - 3, y - 12, 6, 24);
  g.beginPath();
  g.arc(x, y + 2, 3.2, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#5a3a1c';
  g.lineWidth = 1.5;
  roundRect(g, x - 16, y - 12, 32, 24, 4);
  g.stroke();
  if (!open) {
    const a = 0.45 + 0.4 * Math.sin(t * 3.2);
    g.fillStyle = `rgba(255, 246, 200, ${a})`;
    g.beginPath();
    g.moveTo(x + 12, y - 26);
    g.lineTo(x + 14, y - 20);
    g.lineTo(x + 20, y - 18);
    g.lineTo(x + 14, y - 16);
    g.lineTo(x + 12, y - 10);
    g.lineTo(x + 10, y - 16);
    g.lineTo(x + 4, y - 18);
    g.lineTo(x + 10, y - 20);
    g.closePath();
    g.fill();
  }
}

/** How dark the sky is at a time of day (0 midnight .. 0.5 noon). */
export function darknessAt(dayT) {
  const h = ((dayT * 24) % 24 + 24) % 24;
  const up = (a, b, v) => Math.max(0, Math.min(1, (v - a) / (b - a)));
  const s = (v) => v * v * (3 - 2 * v);
  if (h >= 21 || h < 5) return 1;
  if (h >= 18) return 1 - s(up(18, 21, h));
  if (h < 8) return s(1 - up(5, 8, h));
  return 0;
}

function glow(g, x, y, r, rgb, a) {
  if (a <= 0.01) return;
  const grd = g.createRadialGradient(x, y, 0, x, y, r);
  grd.addColorStop(0, `rgba(${rgb}, ${a})`);
  grd.addColorStop(1, `rgba(${rgb}, 0)`);
  g.fillStyle = grd;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

/** Paints one frame of the world for the given camera (top-left of the 1280x720 view, world px). */
function paintWorld(ctx, game, cam) {
  const world = game.world;
  const t = game.time;
  const night = darknessAt(game.dayT);
  const vx0 = cam.x;
  const vy0 = cam.y;
  const vx1 = cam.x + VIEW.width;
  const vy1 = cam.y + VIEW.height;
  ctx.fillStyle = '#0d2a3d';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.save();
  ctx.translate(-vx0, -vy0);

  // terrain chunks
  const cx0 = Math.max(0, Math.floor(vx0 / CHUNK_PX));
  const cx1 = Math.min(Math.ceil(world.cols / CHUNK) - 1, Math.floor(vx1 / CHUNK_PX));
  const cy0 = Math.max(0, Math.floor(vy0 / CHUNK_PX));
  const cy1 = Math.min(Math.ceil(world.rows / CHUNK) - 1, Math.floor(vy1 / CHUNK_PX));
  for (let cy = cy0; cy <= cy1; cy += 1) {
    for (let cx = cx0; cx <= cx1; cx += 1) {
      ctx.drawImage(getChunk(world, cx, cy), cx * CHUNK_PX, cy * CHUNK_PX);
    }
  }

  // drifting glints on open water
  const tx0 = Math.max(0, Math.floor(vx0 / TILE));
  const tx1 = Math.min(world.cols - 1, Math.floor(vx1 / TILE));
  const ty0 = Math.max(0, Math.floor(vy0 / TILE));
  const ty1 = Math.min(world.rows - 1, Math.floor(vy1 / TILE));
  ctx.lineCap = 'round';
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = 'rgba(200, 238, 248, 0.24)';
  ctx.beginPath();
  for (let ty = ty0; ty <= ty1; ty += 1) {
    for (let tx = tx0; tx <= tx1; tx += 1) {
      const code = world.grid[ty * world.cols + tx];
      if (code !== T.SEA && code !== T.DEEP) continue;
      const h = hash2(tx, ty, 41);
      if (h > 0.42) continue;
      const ph = (t * (0.25 + h * 0.4) + h * 9) % 1;
      const x = tx * TILE + ((h * 53) % 1) * 18 + ph * 8;
      const y = ty * TILE + ((h * 29) % 1) * 26;
      ctx.moveTo(x, y);
      ctx.lineTo(x + 9, y);
    }
  }
  ctx.stroke();

  drawRoads(ctx, world, vx0, vy0, vx1, vy1);
  drawDock(ctx, world, vx0, vy0, vx1, vy1);

  // everything that stands upright is sorted by its ground line so nearer things overlap farther ones
  const items = [];
  const near = (x, y, m) => x > vx0 - m && x < vx1 + m && y > vy0 - m && y < vy1 + m;
  const harbor = world.sites.find((s) => s.kind === 'town');
  if (harbor && near(harbor.x, harbor.y, 80)) {
    items.push({ y: harbor.y, draw: () => drawFountain(ctx, harbor.x + 8, harbor.y - 6) });
  }
  for (const b of world.buildings) {
    if (near(b.x, b.y, 90)) items.push({ y: b.y + b.h / 2 - 2, draw: () => drawBuilding(ctx, b, night) });
  }
  for (const s of world.sites) {
    if (s.kind === 'town' || !near(s.x, s.y, 110)) continue;
    const ranked = game.stages[s.id] >= 1;
    items.push({ y: s.y + 24, draw: () => drawSite(ctx, s, t, game, night, ranked) });
  }
  if (world.chest && near(world.chest.x, world.chest.y, 60)) {
    items.push({ y: world.chest.y + 10, draw: () => drawChest(ctx, world.chest.x, world.chest.y, t, game.chestOpen) });
  }
  if (near(game.boat.x, game.boat.y, 70)) items.push({ y: game.boat.y + 6, draw: () => drawBoat(ctx, game.boat) });
  if (near(game.car.x, game.car.y, 70)) items.push({ y: game.car.y + 8, draw: () => drawCar(ctx, game.car) });
  const keeper = game.keeper;
  items.push({ y: keeper.y + 5, draw: () => drawWalker(ctx, keeper, t) });
  const player = game.player;
  // while driving or sailing the player is drawn after the vehicle, at the seat, so they stay visible
  if (game.riding === 'car') items.push({ y: game.car.y + 10, draw: () => drawWalker(ctx, player, t, 0.9) });
  else if (game.riding === 'boat') items.push({ y: game.boat.y + 9, draw: () => drawWalker(ctx, player, t, 0.85) });
  else items.push({ y: player.y + 5, draw: () => drawWalker(ctx, player, t) });
  items.sort((a, b) => a.y - b.y);
  for (const it of items) it.draw();

  // golden hour warmth, then night blue
  if (game.dayT < 0.34 || game.dayT > 0.68) {
    const edge = game.dayT < 0.34 ? (0.34 - game.dayT) / 0.09 : (game.dayT - 0.68) / 0.09;
    ctx.fillStyle = `rgba(255, 150, 80, ${Math.min(0.2, edge * 0.2)})`;
    ctx.fillRect(vx0, vy0, VIEW.width, VIEW.height);
  }
  if (night > 0.01) {
    ctx.fillStyle = `rgba(10, 22, 52, ${night * 0.56})`;
    ctx.fillRect(vx0, vy0, VIEW.width, VIEW.height);
    ctx.globalCompositeOperation = 'lighter';
    const lh = world.sites.find((s) => s.id === 'lighthouse');
    if (lh && game.lighthouseOn) glow(ctx, lh.x, lh.y, 260, '255, 228, 140', 0.5 * night);
    if (harbor) {
      glow(ctx, harbor.x - 150, harbor.y - 70, 120, '255, 196, 110', 0.42 * night);
      glow(ctx, harbor.x + 150, harbor.y - 60, 120, '255, 196, 110', 0.42 * night);
      glow(ctx, harbor.x + 8, harbor.y - 6, 120, '255, 205, 120', 0.36 * night);
    }
    glow(ctx, keeper.x, keeper.y, 110, '255, 210, 120', 0.5 * night);
    glow(ctx, player.x, player.y, 120, '255, 214, 140', 0.42 * night);
    const obs = world.sites.find((s) => s.id === 'observatory');
    if (obs && game.observatoryOn) glow(ctx, obs.x, obs.y, 150, '150, 220, 255', 0.5 * night);
    const mill = world.sites.find((s) => s.id === 'windmill');
    if (mill) glow(ctx, mill.x, mill.y, 90, '255, 200, 130', 0.25 * night);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();
}

function drawSite(g, s, t, game, night, ranked) {
  if (s.kind === 'lighthouse') drawLighthouse(g, s.x, s.y, game.lighthouseOn, t);
  else if (s.kind === 'windmill') drawWindmill(g, s.x, s.y, s.angle || 0, t);
  else if (s.kind === 'stones') drawStones(g, s.x, s.y, t, ranked);
  else if (s.kind === 'observatory') drawObservatory(g, s.x, s.y, t, game.observatoryOn);
  else if (s.kind === 'arch') drawArch(g, s.x, s.y);
  else if (s.kind === 'grove') drawGrove(g, s.x, s.y, t);
}

const chunkCache = new WeakMap();

function getChunk(world, cx, cy) {
  let map = chunkCache.get(world);
  if (!map) {
    map = new Map();
    chunkCache.set(world, map);
  }
  const key = cx * 1000 + cy;
  let c = map.get(key);
  if (!c) {
    c = buildChunk(world, cx, cy);
    map.set(key, c);
  }
  return c;
}

/** Creates the frame renderer for the canvas: keeps the 1280x720 stage centred at any window size. */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    view.scale = Math.min(w / VIEW.width, h / VIEW.height) * dpr;
    view.x = (canvas.width - VIEW.width * view.scale) / 2;
    view.y = (canvas.height - VIEW.height * view.scale) / 2;
  }
  function drawWorld(game, cam) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#071a28';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.beginPath();
    ctx.rect(view.x, view.y, VIEW.width * view.scale, VIEW.height * view.scale);
    ctx.clip();
    ctx.translate(view.x, view.y);
    ctx.scale(view.scale, view.scale);
    paintWorld(ctx, game, cam);
  }
  /** HUD and overlays draw after this inside the same withHud() call. */
  function withHud(fn) {
    ctx.save();
    ctx.translate(view.x, view.y);
    ctx.scale(view.scale, view.scale);
    fn(ctx);
    ctx.restore();
  }
  function clearFrame() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#071a28';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  return { ctx, view, resize, drawWorld, withHud, clearFrame, draw: paintWorld };
}


