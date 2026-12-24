// Emberfall Vale — geography. One function, terrainAt(), decides what the
// ground is at any point: Mirrorlake and the south sea, the river running
// from the lake to the coast, Frostspire's snowfield, the south-east dunes,
// the Thornwood pines and the meadows between. Collision, cart speed, the
// minimap and the ground painter all read the same answer, so the map the
// player sees is the map they walk.

import { WORLD, ROADS, BUILDINGS, LANDMARKS } from './world-data.js';

const LAKE = { x: 2150, y: 2100, rx: 640, ry: 420 };
const PEAK = { x: 820, y: 640 };
const OASIS = { x: 3180, y: 3680, rx: 170, ry: 105 };
const FALLS_TOP = { x: 1560, y: 1180 };
const FALLS_FOOT = { x: 1720, y: 1780 };

export function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

// Deterministic hash noise: same cell, same speckle, every frame and every
// screenshot. No Math.random anywhere near the scenery.
export function hash2(x, y) {
  let h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return h - Math.floor(h);
}

export function seededRandom(seed) {
  let state = seed >>> 0 || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function lakeNorm(x, y) {
  const dx = (x - LAKE.x) / LAKE.rx;
  const dy = (y - LAKE.y) / LAKE.ry;
  return dx * dx + dy * dy;
}

export function riverCentreX(y) {
  return 2150 + 170 * Math.sin((y - 2400) / 620);
}

export function coastY(x) {
  return 3890 + 85 * Math.sin(x / 610) + 40 * Math.sin(x / 230 + 1.7);
}

function segmentDistance(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSq = dx * dx + dy * dy || 1;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / lengthSq, 0, 1);
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

export function distanceToRoads(x, y) {
  let best = Infinity;
  for (const road of ROADS) {
    for (let i = 0; i + 1 < road.length; i++) {
      const d = segmentDistance(x, y, road[i][0], road[i][1], road[i + 1][0], road[i + 1][1]);
      if (d < best) best = d;
    }
  }
  return best;
}

export function onEmberBridge(x, y) {
  return x > 1980 && x < 2620 && y > 3086 && y < 3214;
}

export function onHarborDock(x, y) {
  return x > 1108 && x < 1204 && y > 3760 && y < 4020;
}

export function isWaterAt(x, y) {
  if (onEmberBridge(x, y) || onHarborDock(x, y)) return false;
  if (distance(x, y, LAKE.x, LAKE.y) < 135) return false; // Isle Shrine
  if (lakeNorm(x, y) < 1) return true;
  if (y > coastY(x)) return true;
  if (y > 2380 && Math.abs(x - riverCentreX(y)) < 82) return true;
  const odx = (x - OASIS.x) / OASIS.rx;
  const ody = (y - OASIS.y) / OASIS.ry;
  if (odx * odx + ody * ody < 1) return true;
  if (segmentDistance(x, y, FALLS_TOP.x, FALLS_TOP.y, FALLS_FOOT.x, FALLS_FOOT.y) < 42) return true;
  return false;
}

// The steep cone of Frostspire and the lava cone of Ember Peak: walkable
// skirts, blocked summits (their beacons sit on the skirt).
export function isSteepAt(x, y) {
  if (distance(x, y, PEAK.x, PEAK.y) < 185) return true;
  if (distance(x, y, 3680, 2580) < 150) return true;
  return false;
}

export function terrainAt(x, y) {
  if (isWaterAt(x, y)) return 'water';
  const lake = lakeNorm(x, y);
  const peakDist = distance(x, y, PEAK.x, PEAK.y);
  if (peakDist < 800 || (y < 470 + 90 * Math.sin(x / 340) && x < 1750)) return peakDist < 430 ? 'snow' : 'snowfield';
  if (distance(x, y, LAKE.x, LAKE.y) < 135) return 'meadow';
  if (lake < 1.22 || y > coastY(x) - 95) return 'shore';
  if (y > 2380 && Math.abs(x - riverCentreX(y)) < 128) return 'shore';
  const desertScore = (x - 2680) + (y - 2580) * 0.55 + 120 * Math.sin(y / 480);
  if (desertScore > 760) return 'desert';
  if (distance(x, y, 3680, 2620) < 330) return 'volcanic';
  const inThornwood = (x > 2520 + 150 * Math.sin(y / 310) && y < 1700 + 130 * Math.sin(x / 360))
    || distance(x, y, 1500, 900) < 470 || distance(x, y, 580, 1950) < 400;
  if (inThornwood) return 'forest';
  if (peakDist < 1020) return 'rock';
  return 'meadow';
}

// Can a traveller stand here? mode is 'foot', 'cart' or 'boat'. The boat
// wants water (or the dock), feet and wheels want dry, gentle ground.
export function canStandAt(x, y, mode) {
  if (x < 60 || y < 60 || x > WORLD.width - 60 || y > WORLD.height - 60) return false;
  if (mode === 'boat') return isWaterAt(x, y) || onHarborDock(x, y);
  if (isWaterAt(x, y)) return false;
  if (isSteepAt(x, y)) return false;
  for (const house of BUILDINGS) {
    if (Math.abs(x - house.x) < house.w / 2 + 14 && Math.abs(y - house.y) < house.d / 2 + 12) return false;
  }
  for (const mark of LANDMARKS) {
    if (mark.kind === 'castle' && distance(x, y, mark.x, mark.y) < 120) return false;
    if (mark.kind === 'lighthouse' && distance(x, y, mark.x, mark.y) < 52) return false;
    if (mark.kind === 'windmill-village' && distance(x, y, mark.x - 130, mark.y - 60) < 56) return false;
  }
  return true;
}

// Ground speed multiplier: roads reward route choice, dunes and snow drag,
// forest undergrowth slows wheels more than feet.
export function groundSpeedFactor(x, y, mode) {
  if (mode === 'boat') return 1;
  if (distanceToRoads(x, y) < 46) return mode === 'cart' ? 1.22 : 1.12;
  const ground = terrainAt(x, y);
  if (ground === 'desert') return mode === 'cart' ? 0.62 : 0.8;
  if (ground === 'snow' || ground === 'snowfield') return mode === 'cart' ? 0.7 : 0.84;
  if (ground === 'forest') return mode === 'cart' ? 0.74 : 0.92;
  if (ground === 'shore') return 0.88;
  return 1;
}

// --- Scenery scatter -------------------------------------------------------
// Trees, rocks and flowers placed once with a seeded generator, kept off
// roads, water, buildings and landmark clearings. Kind follows the biome:
// pines in the Thornwood and snowfield, round trees in the meadows, palms
// on the shore, cacti in the dunes.

function clearOfAuthored(x, y, margin) {
  if (distanceToRoads(x, y) < margin) return false;
  for (const house of BUILDINGS) {
    if (Math.abs(x - house.x) < house.w / 2 + margin && Math.abs(y - house.y) < house.d / 2 + margin) return false;
  }
  for (const mark of LANDMARKS) {
    if (mark.kind !== 'lake-label' && distance(x, y, mark.x, mark.y) < margin + 60) return false;
  }
  return true;
}

export function scatterScenery(seed) {
  const rand = seededRandom(seed);
  const trees = [];
  const rocks = [];
  const flowers = [];
  let guard = 0;
  while (trees.length < 1150 && guard++ < 30000) {
    const x = 90 + rand() * (WORLD.width - 180);
    const y = 90 + rand() * (WORLD.height - 180);
    const ground = terrainAt(x, y);
    if (ground === 'water' || ground === 'volcanic') continue;
    const density = ground === 'forest' ? 0.96 : ground === 'meadow' ? 0.34
      : ground === 'snowfield' ? 0.4 : ground === 'shore' ? 0.3
      : ground === 'desert' ? 0.16 : ground === 'rock' ? 0.22 : 0.1;
    if (rand() > density) continue;
    if (!clearOfAuthored(x, y, 58)) continue;
    const kind = ground === 'forest' || ground === 'snowfield' || ground === 'snow' ? 'pine'
      : ground === 'desert' ? 'cactus' : ground === 'shore' ? 'palm' : 'round';
    trees.push({ x, y, kind, size: 0.8 + rand() * 0.55, shade: rand() });
  }
  guard = 0;
  while (rocks.length < 260 && guard++ < 12000) {
    const x = 90 + rand() * (WORLD.width - 180);
    const y = 90 + rand() * (WORLD.height - 180);
    const ground = terrainAt(x, y);
    if (ground === 'water' || ground === 'meadow') continue;
    if (!clearOfAuthored(x, y, 44)) continue;
    rocks.push({ x, y, size: 0.6 + rand() * 1.1, shade: rand() });
  }
  guard = 0;
  while (flowers.length < 700 && guard++ < 16000) {
    const x = 90 + rand() * (WORLD.width - 180);
    const y = 90 + rand() * (WORLD.height - 180);
    const ground = terrainAt(x, y);
    if (ground !== 'meadow' && ground !== 'forest') continue;
    if (distanceToRoads(x, y) < 40) continue;
    flowers.push({ x, y, hue: Math.floor(rand() * 4), size: 0.7 + rand() * 0.7 });
  }
  return { trees, rocks, flowers };
}
