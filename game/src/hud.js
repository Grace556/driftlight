// Everything drawn on top of the world: quest card, clock, compass, prompts, toasts, the
// dialogue box, the island map, the title card and the ending card. All in 1280x720 logical space.
import { VIEW, TILE, T, TERRAIN, PALETTE as C, FONT, SERIF, WORLD } from './config.js';
import { STEPS } from './quest.js';

const W = VIEW.width;
const H = VIEW.height;

function rr(g, x, y, w, h, r) {
  const k = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + k, y);
  g.arcTo(x + w, y, x + w, y + h, k);
  g.arcTo(x + w, y + h, x, y + h, k);
  g.arcTo(x, y + h, x, y, k);
  g.arcTo(x, y, x + w, y, k);
  g.closePath();
}

function panel(g, x, y, w, h, r = 14, fill = C.panel, line = C.panelLine) {
  rr(g, x, y, w, h, r);
  g.fillStyle = fill;
  g.fill();
  if (line) {
    g.strokeStyle = line;
    g.lineWidth = 1.5;
    g.stroke();
  }
}

function shadowText(g, text, x, y, fill = C.text, blur = 6) {
  g.save();
  g.shadowColor = 'rgba(0, 0, 0, 0.65)';
  g.shadowBlur = blur;
  g.shadowOffsetY = 2;
  g.fillStyle = fill;
  g.fillText(text, x, y);
  g.restore();
}

/** Greedy word wrap; returns the lines. */
function wrap(g, text, maxW) {
  const words = String(text).split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (g.measureText(next).width > maxW && line) {
      lines.push(line);
      line = w;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

export function clockText(dayT) {
  const mins = Math.floor(dayT * 24 * 60);
  const hh = String(Math.floor(mins / 60) % 24).padStart(2, '0');
  const mm = String(mins % 60).padStart(2, '0');
  const part = dayT < 0.21 ? 'Night' : dayT < 0.3 ? 'Dawn' : dayT < 0.46 ? 'Morning' : dayT < 0.6 ? 'Midday'
    : dayT < 0.72 ? 'Afternoon' : dayT < 0.83 ? 'Dusk' : 'Night';
  return { time: `${hh}:${mm}`, part };
}

export function metres(distPx) {
  return Math.round(distPx / 16);
}

function drawQuestCard(g, game) {
  const step = STEPS[Math.min(game.step, STEPS.length - 1)];
  const x = 26;
  const y = 24;
  const w = 372;
  g.font = `600 13px ${FONT}`;
  const hintLines = wrap(g, step.hint, w - 40);
  const h = 64 + hintLines.length * 19;
  panel(g, x, y, w, h, 14);
  // gold spine
  g.fillStyle = C.gold;
  rr(g, x, y + 12, 4, h - 24, 2);
  g.fill();
  g.font = `700 12px ${FONT}`;
  g.fillStyle = C.gold;
  g.fillText(`THE TIDE TRAIL  ·  ${Math.min(game.step + 1, STEPS.length - 1)} / ${STEPS.length - 1}`, x + 20, y + 27);
  g.font = `700 22px ${SERIF}`;
  g.fillStyle = C.text;
  g.fillText(step.title, x + 20, y + 54);
  g.font = `400 14px ${FONT}`;
  g.fillStyle = C.muted;
  hintLines.forEach((ln, i) => g.fillText(ln, x + 20, y + 78 + i * 19));
}

function drawClock(g, game) {
  const c = clockText(game.dayT);
  g.font = `700 26px ${SERIF}`;
  const tw = g.measureText(c.time).width;
  g.font = `500 13px ${FONT}`;
  const pw = g.measureText(c.part).width;
  const w = tw + pw + 64;
  const x = W - 26 - w;
  panel(g, x, 24, w, 46, 23);
  // sun / moon dot
  const night = game.dayT < 0.27 || game.dayT > 0.8;
  g.fillStyle = night ? '#cfd9f2' : C.gold;
  g.beginPath();
  g.arc(x + 24, 47, 7, 0, Math.PI * 2);
  g.fill();
  if (night) {
    g.fillStyle = '#1c2c3c';
    g.beginPath();
    g.arc(x + 28, 44, 6, 0, Math.PI * 2);
    g.fill();
  }
  g.font = `700 26px ${SERIF}`;
  g.fillStyle = C.text;
  g.fillText(c.time, x + 40, 56);
  g.font = `500 13px ${FONT}`;
  g.fillStyle = C.muted;
  g.fillText(c.part, x + 46 + tw, 55);
}

function drawBadge(g, game) {
  const label = game.riding === 'car' ? 'Roadster' : game.riding === 'boat' ? 'Skiff' : 'On foot';
  const target = game.target;
  const dist = target ? metres(Math.hypot(target.x - game.player.x, target.y - game.player.y)) : null;
  g.font = `500 14px ${FONT}`;
  const right = dist === null ? label : `${label}   ·   ${dist} m to ${target.name}`;
  const tw = g.measureText(right).width;
  const x = W - 26 - tw - 44;
  panel(g, x, H - 62, tw + 44, 38, 19);
  g.fillStyle = C.gold;
  g.beginPath();
  g.arc(x + 20, H - 43, 4, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = C.text;
  g.fillText(right, x + 32, H - 38);
}

function drawControls(g, game) {
  const text = 'WASD move   ·   Shift sprint   ·   E interact   ·   F car / boat   ·   M map';
  g.font = `500 13px ${FONT}`;
  const tw = g.measureText(text).width;
  panel(g, 26, H - 56, tw + 32, 34, 17, 'rgba(13, 26, 36, 0.62)', null);
  g.fillStyle = C.muted;
  g.fillText(text, 42, H - 34);
}

function drawPrompt(g, game) {
  const p = game.prompt;
  if (!p) return;
  g.font = `600 19px ${FONT}`;
  const tw = g.measureText(p.text).width;
  const keyW = 34;
  const w = tw + keyW + 46;
  const x = (W - w) / 2;
  const y = H - 116;
  panel(g, x, y, w, 46, 23, 'rgba(13, 26, 36, 0.9)');
  rr(g, x + 12, y + 9, keyW, 28, 8);
  g.fillStyle = C.gold;
  g.fill();
  g.fillStyle = C.ink;
  g.font = `700 16px ${FONT}`;
  g.textAlign = 'center';
  g.fillText(p.key, x + 12 + keyW / 2, y + 29);
  g.textAlign = 'left';
  g.font = `600 19px ${FONT}`;
  g.fillStyle = C.text;
  g.fillText(p.text, x + 12 + keyW + 12, y + 30);
}

function drawToast(g, game) {
  const t = game.toast;
  if (!t) return;
  const k = Math.min(1, t.age / 0.25, Math.max(0, (t.life - t.age) / 0.5));
  if (k <= 0) return;
  g.save();
  g.globalAlpha = k;
  g.font = `700 20px ${SERIF}`;
  const tw = Math.max(g.measureText(t.title).width, t.sub ? (g.font = `400 14px ${FONT}`, g.measureText(t.sub).width) : 0);
  const w = Math.max(260, tw + 56);
  const h = t.sub ? 70 : 46;
  const x = (W - w) / 2;
  const y = 24 - (1 - k) * 14;
  panel(g, x, y, w, h, 16, 'rgba(13, 26, 36, 0.9)');
  g.textAlign = 'center';
  g.font = `700 20px ${SERIF}`;
  g.fillStyle = C.gold;
  g.fillText(t.title, W / 2, y + 30);
  if (t.sub) {
    g.font = `400 14px ${FONT}`;
    g.fillStyle = C.muted;
    g.fillText(t.sub, W / 2, y + 53);
  }
  g.restore();
  g.textAlign = 'left';
}

function diamond(g, x, y, r) {
  g.beginPath();
  g.moveTo(x, y - r);
  g.lineTo(x + r, y);
  g.lineTo(x, y + r);
  g.lineTo(x - r, y);
  g.closePath();
}

/** The dashed trail to the current objective, drawn in screen space over the world. */
function drawRoute(g, game) {
  const pts = game.route;
  if (!pts || pts.length < 2) return;
  g.save();
  g.beginPath();
  g.rect(0, 0, W, H);
  g.clip();
  g.lineJoin = 'round';
  g.lineCap = 'round';
  const trace = () => {
    g.beginPath();
    g.moveTo(pts[0][0] - game.cam.x, pts[0][1] - game.cam.y);
    for (let i = 1; i < pts.length; i += 1) g.lineTo(pts[i][0] - game.cam.x, pts[i][1] - game.cam.y);
  };
  trace();
  g.strokeStyle = 'rgba(13, 26, 36, 0.5)';
  g.lineWidth = 7;
  g.setLineDash([]);
  g.stroke();
  trace();
  g.strokeStyle = C.gold;
  g.lineWidth = 3.5;
  g.setLineDash([14, 12]);
  g.lineDashOffset = -(game.time * 42) % 26;
  g.stroke();
  g.setLineDash([]);
  g.restore();
}

/** Marker over the current objective: in the world when it is on screen, at the edge otherwise. */
function drawCompass(g, game) {
  const target = game.target;
  if (!target || game.mode !== 'play') return;
  const sx = target.x - game.cam.x;
  const sy = target.y - game.cam.y;
  const bob = Math.sin(game.time * 3.2) * 4;
  const dist = metres(Math.hypot(target.x - game.player.x, target.y - game.player.y));
  // the toast banner owns the top-centre strip while it shows; labels stay below it
  const toastUp = game.toast && game.toast.age < game.toast.life;
  const topMin = toastUp ? 24 + (game.toast.sub ? 70 : 46) + 8 : 8;
  if (sx > 50 && sx < W - 50 && sy > 70 && sy < H - 150) {
    const my = sy - 96 + bob;
    if (my - 50 < topMin) {
      // target sits near the top edge: pin the label to the top strip and point at it with a leader
      g.font = `700 14px ${FONT}`;
      const label = `${target.name}  ·  ${dist} m`;
      const tw = g.measureText(label).width;
      const lx = Math.max(tw / 2 + 24, Math.min(W - tw / 2 - 24, sx));
      const ly = topMin + 8;
      const endX = sx;
      const endY = Math.max(ly + 32, sy - 6);
      g.lineCap = 'round';
      g.strokeStyle = 'rgba(13, 26, 36, 0.55)';
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(lx, ly + 28);
      g.lineTo(endX, endY);
      g.stroke();
      g.strokeStyle = C.gold;
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(lx, ly + 28);
      g.lineTo(endX, endY);
      g.stroke();
      g.save();
      g.shadowColor = 'rgba(0, 0, 0, 0.6)';
      g.shadowBlur = 6;
      diamond(g, endX, endY, 8);
      g.fillStyle = C.gold;
      g.fill();
      g.restore();
      panel(g, lx - tw / 2 - 12, ly, tw + 24, 26, 13, 'rgba(13, 26, 36, 0.9)', null);
      g.fillStyle = C.text;
      g.textAlign = 'center';
      g.fillText(label, lx, ly + 18);
      g.textAlign = 'left';
      return;
    }
    const lx = Math.max(0, sx);
    g.save();
    g.shadowColor = 'rgba(0, 0, 0, 0.6)';
    g.shadowBlur = 8;
    diamond(g, sx, my, 13);
    g.fillStyle = C.gold;
    g.fill();
    g.strokeStyle = C.ink;
    g.lineWidth = 2;
    g.stroke();
    g.restore();
    g.beginPath();
    g.moveTo(sx - 6, my + 15);
    g.lineTo(sx + 6, my + 15);
    g.lineTo(sx, my + 25);
    g.closePath();
    g.fillStyle = C.gold;
    g.fill();
    g.font = `700 14px ${FONT}`;
    const label = `${target.name}  ·  ${dist} m`;
    const tw = g.measureText(label).width;
    const cxLbl = Math.max(tw / 2 + 18, Math.min(W - tw / 2 - 18, lx));
    rr(g, cxLbl - tw / 2 - 12, my - 44, tw + 24, 26, 13);
    g.fillStyle = 'rgba(13, 26, 36, 0.88)';
    g.fill();
    g.fillStyle = C.text;
    g.textAlign = 'center';
    g.fillText(label, cxLbl, my - 26);
    g.textAlign = 'left';
    return;
  }
  // off screen: an edge bubble with an arrow pointing at it
  const cx = W / 2;
  const cy = H / 2;
  const dx = sx - cx;
  const dy = sy - cy;
  const k = Math.min(1, Math.min((W / 2 - 74) / Math.max(1, Math.abs(dx)), (H / 2 - 110) / Math.max(1, Math.abs(dy))));
  const px = cx + dx * k;
  const py = cy + dy * k;
  const ang = Math.atan2(dy, dx);
  const ax = px + Math.cos(ang) * 20;
  const ay = py + Math.sin(ang) * 20;
  g.save();
  g.translate(ax, ay);
  g.rotate(ang);
  g.beginPath();
  g.moveTo(12, 0);
  g.lineTo(-7, -9);
  g.lineTo(-7, 9);
  g.closePath();
  g.fillStyle = C.gold;
  g.fill();
  g.strokeStyle = C.ink;
  g.lineWidth = 2;
  g.stroke();
  g.restore();
  const label = `${target.name}  ·  ${dist} m`;
  g.font = `700 14px ${FONT}`;
  const tw = g.measureText(label).width;
  panel(g, px - tw / 2 - 14, py - 13, tw + 28, 26, 13, 'rgba(13, 26, 36, 0.9)', null);
  g.fillStyle = C.text;
  g.textAlign = 'center';
  g.fillText(label, px, py + 5);
  g.textAlign = 'left';
}

function drawDialogue(g, game) {
  const d = game.dialogue;
  const line = d.lines[d.page] || '';
  const x = 190;
  const w = W - 380;
  const h = 142;
  const y = H - h - 26;
  g.font = `400 20px ${FONT}`;
  const lines = wrap(g, line, w - 56);
  panel(g, x, y, w, h, 20, 'rgba(11, 22, 32, 0.94)', 'rgba(242, 193, 78, 0.7)');
  // name plate
  g.font = `700 16px ${SERIF}`;
  const nw = g.measureText(d.who).width + 36;
  rr(g, x + 24, y - 17, nw, 32, 16);
  g.fillStyle = C.gold;
  g.fill();
  g.fillStyle = C.ink;
  g.fillText(d.who, x + 42, y + 5);
  // typewriter
  const shown = Math.min(line.length, Math.floor(d.age * 62));
  let left = shown;
  g.font = `400 20px ${FONT}`;
  g.fillStyle = C.text;
  lines.forEach((ln, i) => {
    if (left <= 0) return;
    g.fillText(ln.slice(0, left), x + 28, y + 52 + i * 28);
    left -= ln.length + 1;
  });
  const last = d.page >= d.lines.length - 1;
  const hint = last ? 'E  —  close' : 'E / Space  —  next';
  g.font = `600 14px ${FONT}`;
  g.fillStyle = C.gold;
  g.globalAlpha = 0.55 + 0.45 * Math.sin(game.time * 5);
  g.textAlign = 'right';
  g.fillText(hint, x + w - 26, y + h - 18);
  g.textAlign = 'left';
  g.globalAlpha = 1;
}

const MAP_SCALE = 3 / TILE; // 3 map pixels per tile
let mapBase = null;
let mapBaseFor = null;

function getMapBase(world) {
  if (mapBase && mapBaseFor === world) return mapBase;
  const c = document.createElement('canvas');
  c.width = world.cols * 3;
  c.height = world.rows * 3;
  const m = c.getContext('2d');
  for (let ty = 0; ty < world.rows; ty += 1) {
    for (let tx = 0; tx < world.cols; tx += 1) {
      const code = world.grid[ty * world.cols + tx];
      m.fillStyle = TERRAIN[code].map;
      m.fillRect(tx * 3, ty * 3, 3, 3);
      if (code === T.SEA) {
        // faint surf flecks so the shallows read differently from open sea
        if ((tx * 7 + ty * 13) % 11 === 0) {
          m.fillStyle = 'rgba(220, 240, 246, 0.22)';
          m.fillRect(tx * 3, ty * 3 + 1, 2, 1);
        }
      }
    }
  }
  // coastline contour: a darker line where land meets water
  m.fillStyle = 'rgba(10, 30, 44, 0.55)';
  for (let ty = 0; ty < world.rows; ty += 1) {
    for (let tx = 0; tx < world.cols; tx += 1) {
      const code = world.grid[ty * world.cols + tx];
      if (code === T.DEEP || code === T.SEA) continue;
      const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (const [dx, dy] of nb) {
        const x = tx + dx;
        const y = ty + dy;
        if (x < 0 || y < 0 || x >= world.cols || y >= world.rows) continue;
        const n = world.grid[y * world.cols + x];
        if (n === T.SEA || n === T.DEEP) {
          m.fillRect(tx * 3 + (dx > 0 ? 2 : 0), ty * 3 + (dy > 0 ? 2 : 0), 1, dy !== 0 ? 1 : 3);
        }
      }
    }
  }
  // a little green grain on the high ground
  for (let i = 0; i < 900; i += 1) {
    const tx = Math.floor(((i * 7919) % 1000) / 1000 * world.cols);
    const ty = Math.floor(((i * 104729) % 1000) / 1000 * world.rows);
    const code = world.grid[ty * world.cols + tx];
    if (code === T.FOREST || code === T.HILL || code === T.PEAK) {
      m.fillStyle = 'rgba(20, 48, 30, 0.22)';
      m.fillRect(tx * 3, ty * 3, 2, 2);
    }
  }
  mapBase = c;
  mapBaseFor = world;
  return c;
}

function mapIcon(g, x, y, r, kind, filled) {
  if (kind === 'town') {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
  } else if (kind === 'lighthouse' || kind === 'grove') {
    g.beginPath();
    g.moveTo(x, y - r - 1);
    g.lineTo(x + r, y + r - 1);
    g.lineTo(x - r, y + r - 1);
    g.closePath();
  } else diamond(g, x, y, r + 1);
  g.fillStyle = filled ? C.gold : C.paper;
  g.fill();
  g.strokeStyle = C.ink;
  g.lineWidth = 2;
  g.stroke();
}

function drawMapOverlay(g, game) {
  const world = game.world;
  g.fillStyle = 'rgba(6, 14, 22, 0.82)';
  g.fillRect(0, 0, W, H);
  const px = 100;
  const py = 46;
  const pw = W - 200;
  const ph = H - 92;
  panel(g, px, py, pw, ph, 22, 'rgba(14, 28, 38, 0.97)', 'rgba(242, 193, 78, 0.6)');

  g.textAlign = 'left';
  g.font = `700 32px ${SERIF}`;
  g.fillStyle = C.gold;
  g.fillText('Driftlight Isle', px + 32, py + 50);
  g.font = `500 14px ${FONT}`;
  g.fillStyle = C.muted;
  g.textAlign = 'right';
  g.fillText('M  or  Esc  —  close the map', px + pw - 32, py + 46);
  g.textAlign = 'left';

  // --- the map itself ---
  const mx = px + 32;
  const my = py + 72;
  const mw = world.cols * 3;
  const mh = world.rows * 3;
  g.save();
  g.imageSmoothingEnabled = false;
  g.drawImage(getMapBase(world), mx, my, mw, mh);
  g.restore();
  g.strokeStyle = 'rgba(242, 193, 78, 0.7)';
  g.lineWidth = 2;
  g.strokeRect(mx - 1, my - 1, mw + 2, mh + 2);
  // a soft paper vignette inside the frame
  const vg = g.createRadialGradient(mx + mw / 2, my + mh / 2, mh * 0.35, mx + mw / 2, my + mh / 2, mw * 0.72);
  vg.addColorStop(0, 'rgba(6, 14, 22, 0)');
  vg.addColorStop(1, 'rgba(6, 14, 22, 0.38)');
  g.fillStyle = vg;
  g.fillRect(mx, my, mw, mh);

  const toMap = (wx, wy) => [mx + wx * MAP_SCALE, my + wy * MAP_SCALE];

  // the trail so far and the road ahead
  if (game.route.length > 1) {
    g.save();
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.setLineDash([9, 7]);
    g.lineDashOffset = -((game.time * 22) % 16);
    g.beginPath();
    game.route.forEach((p, i) => {
      const [qx, qy] = toMap(p[0], p[1]);
      if (i === 0) g.moveTo(qx, qy);
      else g.lineTo(qx, qy);
    });
    g.strokeStyle = 'rgba(18, 32, 43, 0.85)';
    g.lineWidth = 5.5;
    g.stroke();
    g.strokeStyle = '#ffd166';
    g.lineWidth = 3;
    g.stroke();
    g.restore();
  }
  // lighthouse beam sweeps on the map once it is lit
  const lh = world.siteById.lighthouse;
  if (game.lighthouseOn && lh) {
    const [lx, ly] = toMap(lh.x, lh.y);
    const a = game.time * 1.3;
    const gr = g.createRadialGradient(lx, ly, 2, lx, ly, 60);
    gr.addColorStop(0, 'rgba(255, 228, 140, 0.55)');
    gr.addColorStop(1, 'rgba(255, 228, 140, 0)');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(lx, ly);
    g.arc(lx, ly, 60, a - 0.32, a + 0.32);
    g.closePath();
    g.fill();
  }

  // landmarks
  for (const s of world.sites) {
    const [qx, qy] = toMap(s.x, s.y);
    const isTarget = game.target && game.target.id === s.id;
    if (isTarget) {
      const pulse = 10 + 4 * Math.sin(game.time * 4);
      g.beginPath();
      g.arc(qx, qy, pulse + 4, 0, Math.PI * 2);
      g.strokeStyle = 'rgba(255, 209, 102, 0.85)';
      g.lineWidth = 2;
      g.stroke();
    }
    mapIcon(g, qx, qy, 5.5, s.kind, game.visited.has(s.id));
    const right = qx > mx + mw - 120;
    g.font = `700 12.5px ${FONT}`;
    g.textAlign = right ? 'right' : 'left';
    const lx2 = qx + (right ? -10 : 10);
    g.lineWidth = 3.5;
    g.strokeStyle = 'rgba(250, 244, 228, 0.82)';
    g.strokeText(s.name, lx2, qy + 4);
    g.fillStyle = C.ink;
    g.fillText(s.name, lx2, qy + 4);
    g.textAlign = 'left';
  }

  // vehicles and the player
  const [bx, by] = toMap(game.boat.x, game.boat.y);
  g.fillStyle = '#3fb4c9';
  g.strokeStyle = C.ink;
  g.lineWidth = 1.6;
  g.beginPath();
  g.arc(bx, by, 4.2, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  const [cx2, cy2] = toMap(game.car.x, game.car.y);
  g.fillStyle = '#e2574c';
  g.beginPath();
  g.arc(cx2, cy2, 4.2, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  const [ppx, ppy] = toMap(game.player.x, game.player.y);
  g.save();
  g.translate(ppx, ppy);
  g.rotate(game.player.angle);
  g.beginPath();
  g.moveTo(10, 0);
  g.lineTo(-7, -7);
  g.lineTo(-3, 0);
  g.lineTo(-7, 7);
  g.closePath();
  g.fillStyle = '#ff9d2e';
  g.fill();
  g.strokeStyle = '#fff8e6';
  g.lineWidth = 2;
  g.stroke();
  g.restore();

  // --- right column: the trail, the hint, the legend ---
  const rx = mx + mw + 34;
  const rw = px + pw - 32 - rx;
  let y = py + 92;
  g.font = `700 12px ${FONT}`;
  g.fillStyle = C.gold;
  g.fillText('THE TIDE TRAIL', rx, y);
  y += 12;
  for (let i = 1; i < STEPS.length; i += 1) {
    const st = STEPS[i];
    const done = i < Math.min(game.step, STEPS.length - 1);
    const current = i === game.step;
    y += 31;
    g.beginPath();
    g.arc(rx + 11, y - 5, 10, 0, Math.PI * 2);
    g.fillStyle = done ? C.good : current ? C.gold : 'rgba(185, 196, 201, 0.25)';
    g.fill();
    g.font = `700 11px ${FONT}`;
    g.fillStyle = C.ink;
    g.textAlign = 'center';
    g.fillText(done ? '✓' : String(i), rx + 11, y - 1);
    g.textAlign = 'left';
    g.font = `${current ? 700 : 500} 16px ${FONT}`;
    g.fillStyle = done ? C.muted : current ? C.text : C.muted;
    g.fillText(st.title, rx + 32, y);
    if (current) {
      g.font = `700 11px ${FONT}`;
      g.fillStyle = C.gold;
      g.textAlign = 'right';
      g.fillText('YOU ARE HERE', rx + rw, y - 1);
      g.textAlign = 'left';
    }
  }
  y += 26;
  g.fillStyle = 'rgba(242, 193, 78, 0.3)';
  g.fillRect(rx, y - 10, rw, 1);
  const step = STEPS[Math.min(game.step, STEPS.length - 1)];
  g.font = `400 15px ${FONT}`;
  g.fillStyle = C.text;
  const hint = wrap(g, step.hint, rw);
  hint.forEach((ln, i) => g.fillText(ln, rx, y + 14 + i * 22));
  y += 14 + hint.length * 22 + 14;

  // legend
  g.font = `700 12px ${FONT}`;
  g.fillStyle = C.gold;
  g.fillText('LEGEND', rx, y);
  y += 14;
  const leg = [
    ['road', 'Dirt road & bridges'],
    ['water', 'Open water'],
    ['boat', 'Skiff (moored at the dock)'],
    ['car', 'Roadster (north edge of town)'],
    ['you', 'You'],
  ];
  for (const [kind, label] of leg) {
    y += 24;
    if (kind === 'road') {
      g.fillStyle = TERRAIN[T.ROAD].map;
      g.fillRect(rx, y - 11, 20, 8);
    } else if (kind === 'water') {
      g.fillStyle = TERRAIN[T.SEA].map;
      g.fillRect(rx, y - 11, 20, 8);
    } else if (kind === 'boat') {
      g.fillStyle = '#3fb4c9';
      g.beginPath();
      g.arc(rx + 10, y - 6, 4.5, 0, Math.PI * 2);
      g.fill();
    } else if (kind === 'car') {
      g.fillStyle = '#e2574c';
      g.beginPath();
      g.arc(rx + 10, y - 6, 4.5, 0, Math.PI * 2);
      g.fill();
    } else {
      g.fillStyle = '#ff9d2e';
      g.beginPath();
      g.moveTo(rx + 18, y - 6);
      g.lineTo(rx + 4, y - 12);
      g.lineTo(rx + 7, y - 6);
      g.lineTo(rx + 4, y);
      g.closePath();
      g.fill();
    }
    g.font = `400 14px ${FONT}`;
    g.fillStyle = C.muted;
    g.fillText(label, rx + 30, y - 1);
  }

  g.font = `500 13px ${FONT}`;
  g.fillStyle = C.muted;
  g.fillText(`Landmarks discovered: ${game.visited.size} of ${world.sites.length}`, mx, my + mh + 30);
  g.textAlign = 'right';
  g.fillText(`${game.ridesRoad} m driven  ·  ${game.ridesSea} m sailed  ·  ${game.walked} m on foot`, mx + mw, my + mh + 30);
  g.textAlign = 'left';
}

function spacedText(g, text, cx, y, spacing) {
  let total = 0;
  const widths = [];
  for (const ch of text) {
    const w = g.measureText(ch).width;
    widths.push(w);
    total += w + spacing;
  }
  total -= spacing;
  let x = cx - total / 2;
  let i = 0;
  for (const ch of text) {
    g.fillText(ch, x, y);
    x += widths[i] + spacing;
    i += 1;
  }
}

function drawTitle(g, game) {
  const top = g.createLinearGradient(0, 0, 0, 360);
  top.addColorStop(0, 'rgba(6, 16, 26, 0.82)');
  top.addColorStop(1, 'rgba(6, 16, 26, 0)');
  g.fillStyle = top;
  g.fillRect(0, 0, W, 360);
  const bot = g.createLinearGradient(0, H - 300, 0, H);
  bot.addColorStop(0, 'rgba(6, 16, 26, 0)');
  bot.addColorStop(1, 'rgba(6, 16, 26, 0.88)');
  g.fillStyle = bot;
  g.fillRect(0, H - 300, W, 300);

  g.textAlign = 'center';
  g.font = `700 112px ${SERIF}`;
  g.save();
  g.shadowColor = 'rgba(0, 0, 0, 0.7)';
  g.shadowBlur = 24;
  g.shadowOffsetY = 5;
  g.fillStyle = C.gold;
  spacedText(g, 'DRIFTLIGHT', W / 2, 236, 14);
  g.restore();

  // rule with a diamond in the middle
  g.strokeStyle = 'rgba(242, 193, 78, 0.8)';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(W / 2 - 250, 268);
  g.lineTo(W / 2 - 22, 268);
  g.moveTo(W / 2 + 22, 268);
  g.lineTo(W / 2 + 250, 268);
  g.stroke();
  diamond(g, W / 2, 268, 8);
  g.fillStyle = C.gold;
  g.fill();

  g.save();
  g.shadowColor = 'rgba(0, 0, 0, 0.6)';
  g.shadowBlur = 10;
  g.font = `italic 400 26px ${SERIF}`;
  g.fillStyle = C.text;
  g.fillText('An open island, one long afternoon, and a light to bring home', W / 2, 314);
  g.restore();
  g.font = `600 13px ${FONT}`;
  g.fillStyle = C.muted;
  const places = "HARBOR'S REST   ·   OLD WINDMILL   ·   THE STANDING STONES   ·   BEACON POINT LIGHT   ·   GULL ROCK";
  let placesW = 0;
  for (const ch of places) placesW += g.measureText(ch).width + 1.2;
  panel(g, W / 2 - placesW / 2 - 22, 332, placesW + 44, 28, 14, 'rgba(8, 18, 28, 0.62)', null);
  g.fillStyle = '#d5dee6';
  spacedText(g, places, W / 2, 351, 1.2);

  // the begin button
  const pulse = 0.72 + 0.28 * Math.sin(game.time * 3.4);
  g.save();
  g.globalAlpha = pulse;
  g.font = `700 22px ${FONT}`;
  const label = 'Press Enter or click to begin';
  const tw = g.measureText(label).width;
  panel(g, W / 2 - tw / 2 - 36, 548, tw + 72, 56, 28, 'rgba(13, 26, 36, 0.86)', C.gold);
  g.restore();
  g.font = `700 22px ${FONT}`;
  g.fillStyle = C.text;
  g.fillText(label, W / 2, 584);

  g.font = `500 14px ${FONT}`;
  g.fillStyle = C.muted;
  g.fillText('WASD move  ·  Shift sprint  ·  E interact  ·  F take the car or the boat  ·  M map', W / 2, 660);
  g.fillText('An open world built for the desktop browser  ·  no network needed', W / 2, 684);
  g.textAlign = 'left';
}

function drawEnding(g, game) {
  g.fillStyle = 'rgba(6, 14, 22, 0.6)';
  g.fillRect(0, 0, W, H);
  const w = 680;
  const h = 392;
  const x = (W - w) / 2;
  const y = 150;
  panel(g, x, y, w, h, 24, 'rgba(14, 28, 38, 0.97)', C.gold);
  g.textAlign = 'center';
  g.font = `700 12px ${FONT}`;
  g.fillStyle = C.gold;
  spacedText(g, 'THE TIDE TRAIL IS COMPLETE', W / 2, y + 44, 3);
  g.font = `700 44px ${SERIF}`;
  g.fillStyle = C.text;
  g.fillText('The Driftlight is home.', W / 2, y + 102);
  g.font = `400 19px ${FONT}`;
  g.fillStyle = C.muted;
  const para = 'Beacon Point burns again, the grove is quiet, and the little glass star glows on the hall table in Harbor\'s Rest. The island sleeps easy tonight — thanks to you.';
  wrap(g, para, w - 110).forEach((ln, i) => g.fillText(ln, W / 2, y + 146 + i * 28));
  // stats strip
  const stats = [
    ['Time on the isle', game.stats.clock],
    ['Landmarks found', `${game.visited.size} / ${game.world.sites.length}`],
    ['On foot', `${game.walked} m`],
    ['Driven / sailed', `${game.ridesRoad} / ${game.ridesSea} m`],
  ];
  const sw = (w - 60) / stats.length;
  stats.forEach(([k, v], i) => {
    const cx = x + 30 + sw * i + sw / 2;
    g.font = `500 12px ${FONT}`;
    g.fillStyle = C.muted;
    g.fillText(k.toUpperCase(), cx, y + 262);
    g.font = `700 22px ${SERIF}`;
    g.fillStyle = C.gold;
    g.fillText(v, cx, y + 290);
  });
  g.font = `600 16px ${FONT}`;
  g.fillStyle = C.text;
  g.globalAlpha = 0.6 + 0.4 * Math.sin(game.time * 4.2);
  g.fillText('Press Enter to keep exploring', W / 2, y + h - 30);
  g.globalAlpha = 1;
  g.textAlign = 'left';
}

export function drawHud(g, game) {
  if (game.mode === 'title') {
    drawTitle(g, game);
    return;
  }
  if (game.mode !== 'map') drawRoute(g, game);
  drawCompass(g, game);
  if (game.mode === 'map') {
    drawMapOverlay(g, game);
    return;
  }
  drawQuestCard(g, game);
  drawClock(g, game);
  drawToast(g, game);
  if (game.mode === 'dialogue') {
    drawDialogue(g, game);
    return;
  }
  drawBadge(g, game);
  if (game.mode === 'ending') {
    drawEnding(g, game);
    return;
  }
  drawControls(g, game);
  drawPrompt(g, game);
}
