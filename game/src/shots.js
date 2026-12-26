// Scripted poses for the README screenshots: open the game with ?shot=<name> to jump straight to a scene.
import { KEEPER_NAME, keeperLines } from './quest.js';

/** Walks a polyline backwards from its end and returns the point `backPx` along it, with the heading there. */
function pointOnRoute(pts, backPx) {
  if (!pts || pts.length === 0) return null;
  let left = backPx;
  for (let i = pts.length - 1; i > 0; i -= 1) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const seg = Math.hypot(x1 - x0, y1 - y0);
    if (seg >= left) {
      const k = left / Math.max(1e-6, seg);
      return { x: x1 + (x0 - x1) * k, y: y1 + (y0 - y1) * k, angle: Math.atan2(y1 - y0, x1 - x0) };
    }
    left -= seg;
  }
  const [x0, y0] = pts[0];
  const [x1, y1] = pts[Math.min(1, pts.length - 1)];
  return { x: x0, y: y0, angle: Math.atan2(y1 - y0, x1 - x0) };
}

const POSES = {
  // the plaza in Harbor's Rest, talking to Keeper Mira
  harbor(api, game, world, S) {
    api.setStep(0);
    api.teleport(world.keeper.x - 96, world.keeper.y + 92);
    game.player.angle = Math.atan2(-92, 96);
    game.cam.x = world.keeper.x - 640 + 40;
    game.cam.y = world.keeper.y - 360 + 70;
    game.cam.x = Math.max(0, Math.min(world.cols * 32 - 1280, game.cam.x));
    game.cam.y = Math.max(0, Math.min(world.rows * 32 - 720, game.cam.y));
    game.dayOverride = 0.4;
    api.openDialogue(KEEPER_NAME, keeperLines(0));
    game.dialogue.age = 6; // skip the typewriter: headless capture renders only a few frames
  },
  // the roadster on the coast road, route drawn to the Old Windmill
  road(api, game, world, S) {
    api.setStep(1);
    api.teleport(world.car.x, world.car.y);
    game.riding = 'car';
    game.car.x = world.car.x;
    game.car.y = world.car.y;
    game.car.angle = world.car.angle;
    game.car.speed = 0;
    api.computeRoute();
    const p = pointOnRoute(game.route, 250);
    if (!p) return;
    game.car.x = p.x;
    game.car.y = p.y;
    game.car.angle = p.angle;
    game.car.speed = 0;
    game.player.x = p.x;
    game.player.y = p.y;
    game.player.angle = p.angle;
    api.computeRoute();
    game.cam.x = Math.max(0, Math.min(world.cols * 32 - 1280, p.x - 640));
    game.cam.y = Math.max(0, Math.min(world.rows * 32 - 720, p.y - 360));
    game.dayOverride = 0.42;
    api.toast('Roadster', 'W A S D to drive  ·  F to step out', 99);
  },
  // the whole island on the map, mid-journey
  map(api, game, world, S) {
    api.setStep(4);
    game.stages = { windmill: 1, stones: 1, observatory: 1 };
    game.observatoryOn = true;
    game.hasShard = false;
    for (const s of world.sites) {
      if (s.id !== 'lighthouse' && s.id !== 'grove' && s.id !== 'islet') game.visited.add(s.id);
    }
    api.teleport(S.observatory.x - 10, S.observatory.y + 70);
    api.computeRoute();
    game.mode = 'map';
    game.dayOverride = 0.44;
  },
  // rowing the skiff out to Gull Rock for the chest
  islet(api, game, world, S) {
    api.setStep(6);
    game.stages = { windmill: 1, stones: 1, observatory: 1, lighthouse: 1, grove: 1 };
    game.observatoryOn = true;
    game.hasShard = true;
    game.chestOpen = false;
    for (const s of world.sites) game.visited.add(s.id);
    game.riding = 'boat';
    game.boat.x = world.boat.x;
    game.boat.y = world.boat.y;
    game.boat.angle = world.boat.angle;
    game.boat.speed = 0;
    game.player.x = world.boat.x;
    game.player.y = world.boat.y;
    api.computeRoute();
    const p = pointOnRoute(game.route, 170);
    if (!p) return;
    game.boat.x = p.x;
    game.boat.y = p.y;
    game.boat.angle = p.angle;
    game.player.x = p.x;
    game.player.y = p.y;
    game.player.angle = p.angle;
    api.computeRoute();
    game.cam.x = Math.max(0, Math.min(world.cols * 32 - 1280, p.x - 640));
    game.cam.y = Math.max(0, Math.min(world.rows * 32 - 720, p.y - 360));
    game.dayOverride = 0.66;
    api.toast('Gull Rock', 'The last islet, out past the harbor mouth', 99);
  },
  // the closing card
  ending(api, game, world, S) {
    api.setStep(7);
    game.stages = { windmill: 1, stones: 1, observatory: 1, lighthouse: 1, grove: 1 };
    game.observatoryOn = true;
    game.hasShard = true;
    game.chestOpen = true;
    for (const s of world.sites) game.visited.add(s.id);
    api.teleport(world.chest.x, world.chest.y + 46);
    game.time = 702;
    game.walkedPx = 2432 * 16;
    game.carPx = 1421 * 16;
    game.boatPx = 633 * 16;
    game.walked = 2432;
    game.ridesRoad = 1421;
    game.ridesSea = 633;
    game.stats.clock = '11:42';
    game.mode = 'ending';
    game.dayOverride = 0.7;
  },
};

export function startShots(api) {
  const name = new URLSearchParams(window.location.search).get('shot');
  if (!name || !POSES[name]) return;
  const { game, world } = api;
  const S = world.siteById;
  game.mode = 'play';
  POSES[name](api, game, world, S);
  if (name === 'road' || name === 'harbor' || name === 'islet' || name === 'ending') {
    // let the pose settle: camera is already placed, the simulation simply continues from here
  }
  api.renderFrame();
}
