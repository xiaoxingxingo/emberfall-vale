// Emberfall Vale — the conductor. Builds the world state, wires input to
// the traveller and her vehicles, advances villagers, particles and the
// dusk clock, and paints world + HUD each frame. All the interesting rules
// live in the modules it orchestrates: terrain, route, quests, vehicle,
// minimap and the two renderers.

import { NPCS } from './world-data.js';
import { scatterScenery, seededRandom, clamp, distance } from './terrain.js';
import { createPlayer, updatePlayerOnFoot } from './player.js';
import { createVehicles, toggleVehicle, updateVehicle } from './vehicle.js';
import { updateQuests, refreshRoute } from './quests.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { drawWorld, screenToWorld } from './render-world.js';
import { drawHud, drawTitleScreen, drawPauseScreen, drawFestivalScreen, drawNightfallScreen } from './render-hud.js';
import { drawFullMap } from './minimap.js';
import { applyShotScene, shotNameFromQuery } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');

const DUSK_TOTAL = 540; // nine minutes of daylight, errands buy more

function createState() {
  const player = createPlayer();
  const state = {
    mode: 'title',
    shot: null,
    animT: 0,
    player,
    vehicles: createVehicles(),
    riding: null,
    camera: { x: player.x, y: player.y, zoom: 1 },
    scenery: scatterScenery(20261224),
    npcs: NPCS.map((npc, i) => ({
      ...npc,
      x: npc.home[0],
      y: npc.home[1],
      targetX: npc.home[0],
      targetY: npc.home[1],
      walkPhase: i * 1.3,
      moving: false,
      wait: i * 0.7,
    })),
    questIndex: 0,
    questShardBase: 0,
    completedQuests: [],
    beaconsLit: new Set(),
    collectedShards: new Set(),
    route: [],
    routeDistance: 0,
    routeAnchor: null,
    routeQuestId: null,
    waypoint: null,
    mapOpen: false,
    toast: null,
    particles: [],
    duskSeconds: DUSK_TOTAL,
    duskTotal: DUSK_TOTAL,
    duskFraction: 0,
    shardHintShown: false,
    audio: createAudio(),
    rand: seededRandom(987654321),
    showToast(text) {
      state.toast = { text, until: state.animT + 4.2 };
      if (statusLine) statusLine.textContent = text;
    },
    spawnDust(x, y, count) {
      for (let i = 0; i < count; i++) {
        state.particles.push({
          kind: 'dust', x: x + (state.rand() - 0.5) * 22, y: y - 4,
          vx: (state.rand() - 0.5) * 36, vy: -14 - state.rand() * 22,
          life: 0.7, maxLife: 0.7, size: 5 + state.rand() * 5,
        });
      }
    },
    spawnWake(x, y) {
      state.particles.push({
        kind: 'wake', x, y: y + 8, vx: 0, vy: 6,
        life: 1.1, maxLife: 1.1, size: 13,
      });
    },
    spawnEmbers(x, y, count) {
      for (let i = 0; i < count; i++) {
        const angle = state.rand() * Math.PI * 2;
        const speed = 30 + state.rand() * 95;
        state.particles.push({
          kind: 'ember', x, y,
          vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 70,
          life: 0.9 + state.rand() * 0.7, maxLife: 1.4, size: 2.4 + state.rand() * 2.6,
        });
      }
    },
  };
  refreshRoute(state, true);
  return state;
}

let state = createState();
const shotName = shotNameFromQuery(window.location.search);
if (shotName) applyShotScene(state, shotName);

function restartRun() {
  const keepShot = state.shot;
  state = createState();
  state.mode = 'play';
  state.shot = keepShot;
  state.showToast('Dawn over Emberfall Vale. Mara is waiting by the green.');
}

function beginRun() {
  if (state.mode !== 'title') return;
  state.mode = 'play';
  state.showToast('Mara: "Lantern oil for Finn at the harbor — follow the amber road!"');
}

const input = createInput(canvas, {
  onFirstInteraction() {
    state.audio.unlock();
  },
  onBoardOrConfirm() {
    if (state.mode === 'title') { beginRun(); return; }
    if (state.mode === 'win' || state.mode === 'nightfall') { restartRun(); return; }
    if (state.mode !== 'play') return;
    toggleVehicle(state);
  },
  onToggleMap() {
    if (state.mode === 'play') state.mapOpen = !state.mapOpen;
  },
  onPause() {
    if (state.mode === 'play') state.mode = 'pause';
    else if (state.mode === 'pause') state.mode = 'play';
  },
  onRestart() {
    if (state.mode !== 'title') restartRun();
  },
  onZoom(factor) {
    state.camera.zoom = clamp(state.camera.zoom * factor, 0.5, 1.7);
  },
  onGroundClick(clientX, clientY) {
    if (state.mode === 'title') { beginRun(); return; }
    if (state.mode !== 'play' || state.mapOpen) return;
    const rect = canvas.getBoundingClientRect();
    const point = screenToWorld(state, rect.width, rect.height, clientX - rect.left, clientY - rect.top);
    state.waypoint = { x: clamp(point.x, 70, 4130), y: clamp(point.y, 70, 4130) };
    state.spawnEmbers(state.waypoint.x, state.waypoint.y - 12, 6);
  },
});

function updateVillagers(dt) {
  for (const npc of state.npcs) {
    const dx = npc.targetX - npc.x;
    const dy = npc.targetY - npc.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 8) {
      npc.moving = false;
      npc.wait -= dt;
      if (npc.wait <= 0) {
        npc.wait = 1.6 + state.rand() * 3.2;
        npc.targetX = npc.home[0] + (state.rand() - 0.5) * 260;
        npc.targetY = npc.home[1] + (state.rand() - 0.5) * 200;
      }
    } else {
      npc.moving = true;
      npc.walkPhase += dt * 8;
      npc.x += (dx / dist) * 62 * dt;
      npc.y += (dy / dist) * 62 * dt;
    }
  }
}

function updateParticles(dt) {
  for (const particle of state.particles) {
    particle.life -= dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    if (particle.kind === 'ember') particle.vy += 60 * dt;
  }
  state.particles = state.particles.filter((particle) => particle.life > 0);
}

function travelDirection() {
  const keys = input.direction();
  if (keys.active) {
    state.waypoint = null;
    return keys;
  }
  if (state.waypoint) {
    const dx = state.waypoint.x - state.player.x;
    const dy = state.waypoint.y - state.player.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 34) {
      state.waypoint = null;
    } else {
      return { x: dx / dist, y: dy / dist, active: true };
    }
  }
  return keys;
}

function update(dt) {
  state.animT += dt;
  updateParticles(dt);
  if (state.mode === 'title') {
    // A slow establishing pan over the village green behind the title card.
    state.camera.x = 1180 + Math.sin(state.animT * 0.07) * 260;
    state.camera.y = 2620 + Math.cos(state.animT * 0.05) * 160;
    state.camera.zoom = 0.72;
    updateVillagers(dt);
    return;
  }
  if (state.mode !== 'play') return;
  if (state.shot) {
    // Staged screenshot scene: villagers and particles stay alive, but the
    // traveller, clock and camera hold their composed positions.
    updateVillagers(dt);
    return;
  }

  const direction = travelDirection();
  if (state.riding) updateVehicle(state, direction, input.sprinting(), dt);
  else updatePlayerOnFoot(state, direction, input.sprinting(), dt);
  updateVillagers(dt);
  updateQuests(state);

  if (!state.shot) {
    state.duskSeconds -= dt;
    if (state.duskSeconds <= 0 && state.mode === 'play') {
      state.duskSeconds = 0;
      state.mode = 'nightfall';
    }
  }
  state.duskFraction = clamp(1 - state.duskSeconds / state.duskTotal, 0, 1);

  // Camera glides after the traveller, looking a little ahead of travel.
  const lookX = state.player.x + state.player.vx * 0.22;
  const lookY = state.player.y + state.player.vy * 0.22;
  const blend = 1 - Math.exp(-3.4 * dt);
  if (!state.shot) {
    state.camera.x += (lookX - state.camera.x) * blend;
    state.camera.y += (lookY - state.camera.y) * blend;
  }
}

function resizeCanvas() {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(window.innerWidth * ratio);
  canvas.height = Math.round(window.innerHeight * ratio);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

let lastTimestamp = performance.now();
function frame(timestamp) {
  const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
  lastTimestamp = timestamp;
  update(dt);
  const viewWidth = window.innerWidth;
  const viewHeight = window.innerHeight;
  drawWorld(ctx, state, viewWidth, viewHeight);
  if (state.mode !== 'title') drawHud(ctx, state, viewWidth, viewHeight);
  if (state.mapOpen && state.mode === 'play') drawFullMap(ctx, state, viewWidth, viewHeight);
  if (state.mode === 'title') drawTitleScreen(ctx, state, viewWidth, viewHeight);
  if (state.mode === 'pause') drawPauseScreen(ctx, viewWidth, viewHeight);
  if (state.mode === 'win') drawFestivalScreen(ctx, state, viewWidth, viewHeight);
  if (state.mode === 'nightfall') drawNightfallScreen(ctx, viewWidth, viewHeight);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
