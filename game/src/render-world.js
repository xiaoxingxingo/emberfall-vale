// Emberfall Vale — painting the valley. An oblique camera (ground squashed
// to 86% vertically) lets buildings, pines and peaks stand up from the map
// while movement stays plain top-down. Everything is drawn in y-order so
// the runner passes behind roofs and in front of trunks correctly, landmark
// names ride in cream-on-ink pills, and the amber guide route is dashed
// along the roads to the current errand.

import { LANDMARKS, ROADS, BUILDINGS, BEACONS, SHARDS } from './world-data.js';
import { terrainAt, hash2, clamp, distance } from './terrain.js';
import { drawLanternRunner } from './player.js';
import { drawSailCart, drawBoat } from './vehicle.js';
import { currentQuest } from './quests.js';

const SQUASH = 0.86;

export function worldToScreen(state, viewWidth, viewHeight, x, y) {
  const zoom = state.camera.zoom;
  return {
    x: (x - state.camera.x) * zoom + viewWidth / 2,
    y: (y - state.camera.y) * zoom * SQUASH + viewHeight / 2,
  };
}

export function screenToWorld(state, viewWidth, viewHeight, sx, sy) {
  const zoom = state.camera.zoom;
  return {
    x: (sx - viewWidth / 2) / zoom + state.camera.x,
    y: (sy - viewHeight / 2) / (zoom * SQUASH) + state.camera.y,
  };
}

const GROUND_SHADES = {
  meadow: ['#7ab657', '#76b254', '#7eba5c'],
  forest: ['#4c894d', '#48834a', '#508d51'],
  desert: ['#eac97f', '#e7c47a', '#edd086'],
  snow: ['#f5f8fc', '#f0f5fa', '#f9fbfd'],
  snowfield: ['#e1ecf3', '#dbe7ef', '#e6f0f6'],
  shore: ['#eedaa2', '#ead69c', '#f1dfa9'],
  rock: ['#a19a86', '#9c9580', '#a69f8c'],
  volcanic: ['#73604e', '#6e5a49', '#786553'],
  water: ['#2e81b7', '#2c7cb1', '#3287bd'],
};

function paintGround(ctx, state, viewWidth, viewHeight) {
  const zoom = state.camera.zoom;
  const cell = 52;
  const halfW = viewWidth / 2 / zoom + cell;
  const halfH = viewHeight / 2 / (zoom * SQUASH) + cell;
  const startCol = Math.floor((state.camera.x - halfW) / cell);
  const endCol = Math.ceil((state.camera.x + halfW) / cell);
  const startRow = Math.floor((state.camera.y - halfH) / cell);
  const endRow = Math.ceil((state.camera.y + halfH) / cell);
  const cellW = cell * zoom + 1;
  const cellH = cell * zoom * SQUASH + 1;

  for (let row = startRow; row <= endRow; row++) {
    for (let col = startCol; col <= endCol; col++) {
      const wx = col * cell + cell / 2;
      const wy = row * cell + cell / 2;
      const ground = wx < 0 || wy < 0 || wx > 4200 || wy > 4200 ? 'water' : terrainAt(wx, wy);
      const shades = GROUND_SHADES[ground] || GROUND_SHADES.meadow;
      ctx.fillStyle = shades[Math.floor(hash2(col, row) * shades.length)];
      const p = worldToScreen(state, viewWidth, viewHeight, col * cell, row * cell);
      ctx.fillRect(p.x, p.y, cellW, cellH);
      if (ground === 'water') {
        // Drifting wavelets, phase from the cell hash so they never march
        // in lockstep.
        ctx.strokeStyle = 'rgba(220, 242, 255, 0.5)';
        ctx.lineWidth = Math.max(1.2, 2 * zoom);
        const phase = hash2(row, col) * 6.28 + state.animT * 1.4;
        const waveY = p.y + cellH * (0.35 + 0.3 * hash2(col * 3, row));
        const waveX = p.x + cellW * 0.18 + Math.sin(phase) * 4 * zoom;
        ctx.beginPath();
        ctx.arc(waveX + cellW * 0.16, waveY, cellW * 0.16, Math.PI * 1.08, Math.PI * 1.92);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(waveX + cellW * 0.52, waveY + cellH * 0.3, cellW * 0.13, Math.PI * 1.08, Math.PI * 1.92);
        ctx.stroke();
      } else if (ground === 'desert') {
        ctx.strokeStyle = 'rgba(190, 145, 70, 0.45)';
        ctx.lineWidth = Math.max(1, 1.8 * zoom);
        ctx.beginPath();
        ctx.arc(p.x + cellW * 0.5, p.y + cellH * 0.72, cellW * 0.34, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();
      } else if (ground === 'meadow' || ground === 'forest') {
        ctx.fillStyle = 'rgba(40, 90, 40, 0.20)';
        for (let i = 0; i < 3; i++) {
          const gx = p.x + hash2(col * 7 + i, row * 5) * cellW;
          const gy = p.y + hash2(col * 3, row * 11 + i) * cellH;
          ctx.fillRect(gx, gy, 2.4 * zoom, 5 * zoom);
        }
      }
    }
  }
}

function strokeRoad(ctx, state, viewWidth, viewHeight, road, width, colour) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  road.forEach(([wx, wy], i) => {
    const p = worldToScreen(state, viewWidth, viewHeight, wx, wy);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.stroke();
}

function paintRoadsBridgeAndDock(ctx, state, viewWidth, viewHeight) {
  const zoom = state.camera.zoom;
  for (const road of ROADS) strokeRoad(ctx, state, viewWidth, viewHeight, road, 48 * zoom, '#c2a068');
  for (const road of ROADS) strokeRoad(ctx, state, viewWidth, viewHeight, road, 37 * zoom, '#ecd6a2');
  for (const road of ROADS) strokeRoad(ctx, state, viewWidth, viewHeight, road, 5 * zoom, 'rgba(178, 140, 82, 0.5)');

  // Ember Bridge: river water shows either side of a plank deck that matches
  // the road width, with rails and lantern posts.
  const waterA = worldToScreen(state, viewWidth, viewHeight, 1980, 3078);
  const waterB = worldToScreen(state, viewWidth, viewHeight, 2620, 3222);
  const deckA = worldToScreen(state, viewWidth, viewHeight, 1980, 3112);
  const deckB = worldToScreen(state, viewWidth, viewHeight, 2620, 3188);
  if (deckB.x > 0 && deckA.x < viewWidth && deckB.y > 0 && deckA.y < viewHeight) {
    ctx.fillStyle = '#2e81b7';
    ctx.fillRect(waterA.x, waterA.y, waterB.x - waterA.x, waterB.y - waterA.y);
    ctx.strokeStyle = 'rgba(220, 242, 255, 0.55)';
    ctx.lineWidth = Math.max(1.2, 2 * zoom);
    for (let i = 0; i < 9; i++) {
      const wx = waterA.x + ((waterB.x - waterA.x) * (i + 0.5)) / 9;
      for (const wy of [waterA.y + 12 * zoom, waterB.y - 14 * zoom]) {
        ctx.beginPath();
        ctx.arc(wx, wy, 13 * zoom, Math.PI * 1.08, Math.PI * 1.92);
        ctx.stroke();
      }
    }
    ctx.fillStyle = '#8a6238';
    ctx.fillRect(deckA.x, deckA.y, deckB.x - deckA.x, deckB.y - deckA.y);
    ctx.fillStyle = '#a97a46';
    const plankW = 34 * zoom;
    for (let px = deckA.x; px < deckB.x; px += plankW) {
      ctx.fillRect(px + 1, deckA.y + 3, plankW - 2, deckB.y - deckA.y - 6);
    }
    ctx.fillStyle = 'rgba(90, 61, 34, 0.55)';
    ctx.fillRect(deckA.x, (deckA.y + deckB.y) / 2 - 2 * zoom, deckB.x - deckA.x, 4 * zoom);
    ctx.fillStyle = '#6d4c2a';
    ctx.fillRect(deckA.x, deckA.y - 5 * zoom, deckB.x - deckA.x, 7 * zoom);
    ctx.fillRect(deckA.x, deckB.y - 2 * zoom, deckB.x - deckA.x, 7 * zoom);
    for (let i = 0; i <= 6; i++) {
      const px = deckA.x + ((deckB.x - deckA.x) * i) / 6;
      ctx.fillRect(px - 3 * zoom, deckA.y - 26 * zoom, 6 * zoom, 26 * zoom);
      ctx.fillStyle = '#ffc95e';
      ctx.fillRect(px - 5 * zoom, deckA.y - 36 * zoom, 10 * zoom, 12 * zoom);
      ctx.fillStyle = '#6d4c2a';
    }
  }

  // Lantern Harbor dock planks reaching into the sea.
  const dockA = worldToScreen(state, viewWidth, viewHeight, 1108, 3760);
  const dockB = worldToScreen(state, viewWidth, viewHeight, 1204, 4020);
  if (dockB.x > 0 && dockA.x < viewWidth && dockB.y > 0 && dockA.y < viewHeight) {
    ctx.fillStyle = '#8a6238';
    ctx.fillRect(dockA.x, dockA.y, dockB.x - dockA.x, dockB.y - dockA.y);
    ctx.fillStyle = '#a97a46';
    const plankH = 30 * zoom * SQUASH;
    for (let py = dockA.y; py < dockB.y; py += plankH) {
      ctx.fillRect(dockA.x + 3, py + 1, dockB.x - dockA.x - 6, plankH - 2);
    }
  }
}

// The amber guide: white underlay, animated dashes along the roads, a light
// column and pulsing ring on the errand target.
function paintGuideRoute(ctx, state, viewWidth, viewHeight) {
  const quest = currentQuest(state);
  if (!quest || state.route.length < 2) return;
  const points = [{ x: state.player.x, y: state.player.y }, ...state.route.slice(1)];
  const screen = points.map((point) => worldToScreen(state, viewWidth, viewHeight, point.x, point.y));

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(255, 247, 224, 0.85)';
  ctx.lineWidth = 8;
  ctx.setLineDash([16, 13]);
  ctx.lineDashOffset = -state.animT * 46;
  ctx.beginPath();
  screen.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();
  ctx.strokeStyle = '#ff9d2e';
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  screen.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();
  ctx.setLineDash([]);

  const target = worldToScreen(state, viewWidth, viewHeight, quest.target.x, quest.target.y);
  const beam = ctx.createLinearGradient(0, target.y - 240, 0, target.y);
  beam.addColorStop(0, 'rgba(255, 190, 80, 0)');
  beam.addColorStop(1, 'rgba(255, 190, 80, 0.42)');
  ctx.fillStyle = beam;
  ctx.fillRect(target.x - 17, target.y - 240, 34, 240);
  const pulse = 30 + Math.sin(state.animT * 3.6) * 7;
  ctx.strokeStyle = '#fff3c4';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.ellipse(target.x, target.y, pulse, pulse * 0.42, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#ff9d2e';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(target.x, target.y, pulse * 0.62, pulse * 0.26, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  if (state.waypoint) {
    const wp = worldToScreen(state, viewWidth, viewHeight, state.waypoint.x, state.waypoint.y);
    ctx.save();
    ctx.translate(wp.x, wp.y - 14 + Math.sin(state.animT * 4) * 3);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#173a34';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(8, 0);
    ctx.lineTo(0, 11);
    ctx.lineTo(-8, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function labelPill(ctx, x, y, text, fontSize, accent) {
  ctx.save();
  ctx.font = `700 ${fontSize}px Georgia, serif`;
  const width = ctx.measureText(text).width + 18;
  ctx.fillStyle = 'rgba(19, 30, 52, 0.82)';
  ctx.strokeStyle = accent || 'rgba(246, 234, 208, 0.75)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(x - width / 2, y - fontSize * 0.85, width, fontSize * 1.55, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f8efdb';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y - fontSize * 0.08);
  ctx.restore();
}

// --- Scenery painters -------------------------------------------------------

function paintTree(ctx, sx, sy, scale, tree) {
  const s = scale * tree.size;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.fillStyle = 'rgba(20, 40, 24, 0.26)';
  ctx.beginPath();
  ctx.ellipse(6 * s, 2 * s, 24 * s, 7 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  if (tree.kind === 'pine') {
    ctx.fillStyle = '#5a3d22';
    ctx.fillRect(-3.5 * s, -18 * s, 7 * s, 18 * s);
    const greens = ['#1f5c3a', '#27734a', '#2f8655'];
    for (let layer = 0; layer < 3; layer++) {
      const w = (34 - layer * 8) * s;
      const baseY = (-16 - layer * 24) * s;
      ctx.fillStyle = greens[layer];
      ctx.beginPath();
      ctx.moveTo(-w, baseY);
      ctx.lineTo(0, baseY - 38 * s);
      ctx.lineTo(w, baseY);
      ctx.closePath();
      ctx.fill();
    }
    if (tree.shade > 0.72) {
      ctx.fillStyle = 'rgba(246, 249, 253, 0.9)';
      ctx.beginPath();
      ctx.moveTo(-9 * s, -88 * s);
      ctx.lineTo(0, -102 * s);
      ctx.lineTo(9 * s, -88 * s);
      ctx.closePath();
      ctx.fill();
    }
  } else if (tree.kind === 'cactus') {
    ctx.strokeStyle = '#3e7d4e';
    ctx.lineCap = 'round';
    ctx.lineWidth = 13 * s;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -52 * s);
    ctx.stroke();
    ctx.lineWidth = 9 * s;
    ctx.beginPath();
    ctx.moveTo(0, -34 * s);
    ctx.lineTo(-17 * s, -34 * s);
    ctx.lineTo(-17 * s, -48 * s);
    ctx.moveTo(0, -26 * s);
    ctx.lineTo(17 * s, -26 * s);
    ctx.lineTo(17 * s, -42 * s);
    ctx.stroke();
    ctx.fillStyle = '#e4572e';
    ctx.beginPath();
    ctx.arc(0, -56 * s, 5 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (tree.kind === 'palm') {
    ctx.strokeStyle = '#8a6238';
    ctx.lineWidth = 7 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(6 * s, -34 * s, 16 * s, -58 * s);
    ctx.stroke();
    ctx.strokeStyle = '#2f8655';
    ctx.lineWidth = 6 * s;
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2 + tree.shade;
      ctx.beginPath();
      ctx.moveTo(16 * s, -58 * s);
      ctx.quadraticCurveTo(
        (16 + Math.cos(angle) * 26) * s,
        (-66 + Math.sin(angle) * 8) * s,
        (16 + Math.cos(angle) * 40) * s,
        (-48 + Math.sin(angle) * 14) * s,
      );
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#6d4c2a';
    ctx.fillRect(-4 * s, -26 * s, 8 * s, 26 * s);
    const greens = ['#3d8a45', '#4da354', '#5db364'];
    const blobs = [[0, -58, 30], [-22, -42, 21], [22, -44, 22], [0, -38, 24]];
    blobs.forEach(([bx, by, r], i) => {
      ctx.fillStyle = greens[(i + Math.floor(tree.shade * 3)) % 3];
      ctx.beginPath();
      ctx.arc(bx * s, by * s, r * s, 0, Math.PI * 2);
      ctx.fill();
    });
    if (tree.shade > 0.62) {
      ctx.fillStyle = '#e4572e';
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.arc((hash2(i, tree.x) * 44 - 22) * s, (-66 + hash2(tree.y, i) * 34) * s, 3.2 * s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

function paintRock(ctx, sx, sy, scale, rock) {
  const s = scale * rock.size;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.fillStyle = 'rgba(20, 32, 24, 0.24)';
  ctx.beginPath();
  ctx.ellipse(4 * s, 2 * s, 20 * s, 6 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = rock.shade > 0.5 ? '#8d8776' : '#7d7767';
  ctx.beginPath();
  ctx.moveTo(-19 * s, 0);
  ctx.lineTo(-11 * s, -17 * s);
  ctx.lineTo(4 * s, -24 * s);
  ctx.lineTo(18 * s, -9 * s);
  ctx.lineTo(15 * s, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.moveTo(-11 * s, -17 * s);
  ctx.lineTo(4 * s, -24 * s);
  ctx.lineTo(6 * s, -10 * s);
  ctx.lineTo(-4 * s, -8 * s);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function paintHouse(ctx, sx, sy, scale, house) {
  const w = house.w * scale;
  const wallH = 52 * scale;
  const roofH = 34 * scale;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.fillStyle = 'rgba(20, 32, 24, 0.28)';
  ctx.beginPath();
  ctx.ellipse(8 * scale, 4 * scale, w * 0.58, 12 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = house.wall;
  ctx.fillRect(-w / 2, -wallH, w, wallH);
  ctx.fillStyle = 'rgba(120, 90, 50, 0.35)';
  ctx.fillRect(-w / 2, -wallH, 7 * scale, wallH);
  ctx.fillRect(w / 2 - 7 * scale, -wallH, 7 * scale, wallH);
  // Roof prism with a lit left slope.
  ctx.fillStyle = house.roof;
  ctx.beginPath();
  ctx.moveTo(-w / 2 - 9 * scale, -wallH);
  ctx.lineTo(0, -wallH - roofH);
  ctx.lineTo(w / 2 + 9 * scale, -wallH);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  ctx.beginPath();
  ctx.moveTo(-w / 2 - 9 * scale, -wallH);
  ctx.lineTo(0, -wallH - roofH);
  ctx.lineTo(0, -wallH);
  ctx.closePath();
  ctx.fill();
  // Door and glowing windows.
  ctx.fillStyle = '#5a3d22';
  ctx.fillRect(-8 * scale, -30 * scale, 16 * scale, 30 * scale);
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(-w / 2 + 12 * scale, -40 * scale, 13 * scale, 13 * scale);
  ctx.fillRect(w / 2 - 25 * scale, -40 * scale, 13 * scale, 13 * scale);
  ctx.strokeStyle = '#5a3d22';
  ctx.lineWidth = 2 * scale;
  ctx.strokeRect(-w / 2 + 12 * scale, -40 * scale, 13 * scale, 13 * scale);
  ctx.strokeRect(w / 2 - 25 * scale, -40 * scale, 13 * scale, 13 * scale);
  ctx.restore();
}

function paintBeacon(ctx, sx, sy, scale, lit, animT) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.fillStyle = 'rgba(20, 32, 24, 0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 3 * scale, 24 * scale, 7 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7d7767';
  ctx.beginPath();
  ctx.moveTo(-15 * scale, 0);
  ctx.lineTo(-10 * scale, -52 * scale);
  ctx.lineTo(10 * scale, -52 * scale);
  ctx.lineTo(15 * scale, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8d8776';
  ctx.fillRect(-19 * scale, -62 * scale, 38 * scale, 12 * scale);
  if (lit) {
    const flicker = 1 + Math.sin(animT * 9 + sx) * 0.14;
    const glow = ctx.createRadialGradient(0, -78 * scale, 2, 0, -78 * scale, 66 * scale);
    glow.addColorStop(0, 'rgba(255, 200, 90, 0.65)');
    glow.addColorStop(1, 'rgba(255, 150, 40, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, -78 * scale, 66 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath();
    ctx.moveTo(-13 * scale, -62 * scale);
    ctx.quadraticCurveTo(-6 * scale, -92 * scale * flicker, 0, -104 * scale * flicker);
    ctx.quadraticCurveTo(8 * scale, -90 * scale * flicker, 13 * scale, -62 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.moveTo(-7 * scale, -62 * scale);
    ctx.quadraticCurveTo(0, -88 * scale * flicker, 7 * scale, -62 * scale);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = '#4c463c';
    ctx.beginPath();
    ctx.ellipse(0, -62 * scale, 13 * scale, 5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function paintShard(ctx, sx, sy, scale, animT, index) {
  const bob = Math.sin(animT * 2.6 + index * 1.7) * 5 * scale;
  ctx.save();
  ctx.translate(sx, sy - 26 * scale + bob);
  const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 34 * scale);
  glow.addColorStop(0, 'rgba(255, 190, 80, 0.6)');
  glow.addColorStop(1, 'rgba(255, 150, 40, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 34 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(Math.sin(animT * 1.8 + index) * 0.3);
  ctx.fillStyle = '#ffb13c';
  ctx.beginPath();
  ctx.moveTo(0, -17 * scale);
  ctx.lineTo(10 * scale, 0);
  ctx.lineTo(0, 17 * scale);
  ctx.lineTo(-10 * scale, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.moveTo(0, -17 * scale);
  ctx.lineTo(5 * scale, 0);
  ctx.lineTo(0, 17 * scale);
  ctx.lineTo(-5 * scale, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function paintVillager(ctx, sx, sy, scale, npc, animT) {
  const bob = npc.moving ? Math.abs(Math.sin(npc.walkPhase)) * 3 * scale : 0;
  ctx.save();
  ctx.translate(sx, sy - bob);
  ctx.fillStyle = 'rgba(20, 32, 24, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, bob + 2 * scale, 13 * scale, 4.5 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = npc.color;
  ctx.beginPath();
  ctx.moveTo(-11 * scale, -6 * scale);
  ctx.quadraticCurveTo(-13 * scale, -34 * scale, -5 * scale, -40 * scale);
  ctx.lineTo(6 * scale, -40 * scale);
  ctx.quadraticCurveTo(13 * scale, -30 * scale, 11 * scale, -6 * scale);
  ctx.quadraticCurveTo(0, -2 * scale, -11 * scale, -6 * scale);
  ctx.fill();
  ctx.fillStyle = '#f2c094';
  ctx.beginPath();
  ctx.arc(0, -47 * scale, 8.5 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4a3220';
  ctx.beginPath();
  ctx.arc(0, -51 * scale, 8.5 * scale, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  labelPill(ctx, sx, sy - 72 * scale, npc.name, Math.max(11, 13 * scale));
}

// --- Landmark painters: one bespoke silhouette per named place --------------

function paintWindmillVillage(ctx, sx, sy, s, state) {
  // The windmill stands north-west of the village green.
  const mx = sx - 130 * s;
  const my = sy - 40 * s;
  ctx.save();
  ctx.translate(mx, my);
  ctx.fillStyle = 'rgba(20, 32, 24, 0.28)';
  ctx.beginPath();
  ctx.ellipse(10 * s, 4 * s, 42 * s, 11 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2e2c4';
  ctx.beginPath();
  ctx.moveTo(-34 * s, 0);
  ctx.lineTo(-22 * s, -128 * s);
  ctx.lineTo(22 * s, -128 * s);
  ctx.lineTo(34 * s, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#b5542f';
  ctx.beginPath();
  ctx.moveTo(-28 * s, -126 * s);
  ctx.lineTo(0, -162 * s);
  ctx.lineTo(28 * s, -126 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5a3d22';
  ctx.fillRect(-9 * s, -36 * s, 18 * s, 36 * s);
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(-7 * s, -96 * s, 14 * s, 16 * s);
  // Four lattice sails, turning with the vale wind.
  ctx.save();
  ctx.translate(0, -128 * s);
  ctx.rotate(state.animT * 0.55);
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 2);
    ctx.strokeStyle = '#6d4c2a';
    ctx.lineWidth = 4.5 * s;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -86 * s);
    ctx.stroke();
    ctx.fillStyle = 'rgba(246, 234, 208, 0.92)';
    ctx.fillRect(3 * s, -84 * s, 26 * s, 58 * s);
    ctx.strokeStyle = 'rgba(109, 76, 42, 0.7)';
    ctx.lineWidth = 1.8 * s;
    ctx.strokeRect(3 * s, -84 * s, 26 * s, 58 * s);
    ctx.restore();
  }
  ctx.fillStyle = '#5a3d22';
  ctx.beginPath();
  ctx.arc(0, 0, 8 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();

  // Festival bunting across the green.
  ctx.save();
  ctx.strokeStyle = 'rgba(90, 61, 34, 0.8)';
  ctx.lineWidth = 2 * s;
  const flags = ['#e4572e', '#e8b13c', '#177e70', '#8a4b6d', '#2e6f8e'];
  for (const [ax, ay, bx, by] of [[-60, 30, 120, 10], [-40, 90, 140, 80]]) {
    ctx.beginPath();
    ctx.moveTo(sx + ax * s, sy + (ay - 70) * s);
    ctx.quadraticCurveTo(sx + ((ax + bx) / 2) * s, sy + ((ay + by) / 2 - 44) * s, sx + bx * s, sy + (by - 70) * s);
    ctx.stroke();
    for (let i = 1; i < 9; i++) {
      const t = i / 9;
      const fx = sx + (ax + (bx - ax) * t) * s;
      const fy = sy + (ay - 70 + (by - ay) * t + Math.sin(t * Math.PI) * 26) * s;
      ctx.fillStyle = flags[i % flags.length];
      ctx.beginPath();
      ctx.moveTo(fx - 7 * s, fy);
      ctx.lineTo(fx + 7 * s, fy);
      ctx.lineTo(fx, fy + 15 * s);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

function paintLighthouse(ctx, sx, sy, s, state) {
  ctx.save();
  ctx.translate(sx, sy);
  // Rotating beam, brighter as dusk falls.
  const beamAlpha = 0.10 + state.duskFraction * 0.30;
  const angle = state.animT * 0.5;
  for (const dir of [0, Math.PI]) {
    const a = angle + dir;
    const grad = ctx.createLinearGradient(0, -168 * s, Math.cos(a) * 340 * s, -168 * s + Math.sin(a) * 120 * s);
    grad.addColorStop(0, `rgba(255, 236, 170, ${beamAlpha})`);
    grad.addColorStop(1, 'rgba(255, 236, 170, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, -168 * s);
    ctx.lineTo(Math.cos(a - 0.09) * 340 * s, -168 * s + Math.sin(a - 0.09) * 120 * s);
    ctx.lineTo(Math.cos(a + 0.09) * 340 * s, -168 * s + Math.sin(a + 0.09) * 120 * s);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(20, 32, 24, 0.3)';
  ctx.beginPath();
  ctx.ellipse(8 * s, 4 * s, 40 * s, 10 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  // Striped tapered tower.
  const stripes = ['#f8f2e2', '#d94f35', '#f8f2e2', '#d94f35', '#f8f2e2'];
  stripes.forEach((colour, i) => {
    const y0 = -i * 30 * s;
    const w0 = (30 - i * 2.6) * s;
    const w1 = (30 - (i + 1) * 2.6) * s;
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(-w0, y0);
    ctx.lineTo(-w1, y0 - 30 * s);
    ctx.lineTo(w1, y0 - 30 * s);
    ctx.lineTo(w0, y0);
    ctx.closePath();
    ctx.fill();
  });
  ctx.fillStyle = '#33415e';
  ctx.fillRect(-24 * s, -162 * s, 48 * s, 10 * s);
  const lampGlow = ctx.createRadialGradient(0, -168 * s, 1, 0, -168 * s, 44 * s);
  lampGlow.addColorStop(0, 'rgba(255, 230, 150, 0.9)');
  lampGlow.addColorStop(1, 'rgba(255, 200, 90, 0)');
  ctx.fillStyle = lampGlow;
  ctx.beginPath();
  ctx.arc(0, -168 * s, 44 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(-13 * s, -180 * s, 26 * s, 20 * s);
  ctx.strokeStyle = '#33415e';
  ctx.lineWidth = 2.4 * s;
  ctx.strokeRect(-13 * s, -180 * s, 26 * s, 20 * s);
  ctx.fillStyle = '#d94f35';
  ctx.beginPath();
  ctx.moveTo(-18 * s, -180 * s);
  ctx.lineTo(0, -202 * s);
  ctx.lineTo(18 * s, -180 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5a3d22';
  ctx.fillRect(-8 * s, -32 * s, 16 * s, 32 * s);
  ctx.restore();
}

function paintCastle(ctx, sx, sy, s, state) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.fillStyle = 'rgba(20, 32, 24, 0.3)';
  ctx.beginPath();
  ctx.ellipse(10 * s, 6 * s, 130 * s, 22 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  const stone = '#b9b2a0';
  const stoneDark = '#9d9684';
  // Curtain wall.
  ctx.fillStyle = stone;
  ctx.fillRect(-118 * s, -78 * s, 236 * s, 78 * s);
  ctx.fillStyle = stoneDark;
  for (let i = 0; i < 10; i++) ctx.fillRect((-118 + i * 25) * s, -94 * s, 15 * s, 18 * s);
  // Gatehouse arch.
  ctx.fillStyle = '#4a3b2a';
  ctx.beginPath();
  ctx.moveTo(-24 * s, 0);
  ctx.lineTo(-24 * s, -44 * s);
  ctx.quadraticCurveTo(0, -64 * s, 24 * s, -44 * s);
  ctx.lineTo(24 * s, 0);
  ctx.closePath();
  ctx.fill();
  // Keep.
  ctx.fillStyle = '#c6bfa9';
  ctx.fillRect(-52 * s, -196 * s, 104 * s, 128 * s);
  ctx.fillStyle = stoneDark;
  for (let i = 0; i < 5; i++) ctx.fillRect((-52 + i * 22) * s, -212 * s, 14 * s, 18 * s);
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(-34 * s, -168 * s, 14 * s, 20 * s);
  ctx.fillRect(20 * s, -168 * s, 14 * s, 20 * s);
  ctx.fillRect(-7 * s, -128 * s, 14 * s, 20 * s);
  // Twin towers with plum roofs.
  for (const tx of [-118, 118]) {
    ctx.fillStyle = stone;
    ctx.fillRect((tx - 30) * s, -158 * s, 60 * s, 158 * s);
    ctx.fillStyle = '#5d4a7a';
    ctx.beginPath();
    ctx.moveTo((tx - 38) * s, -156 * s);
    ctx.lineTo(tx * s, -216 * s);
    ctx.lineTo((tx + 38) * s, -156 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd98a';
    ctx.fillRect((tx - 7) * s, -132 * s, 14 * s, 20 * s);
  }
  // Banner over the keep, rippling.
  const wave = Math.sin(state.animT * 5) * 4 * s;
  ctx.strokeStyle = '#5a3d22';
  ctx.lineWidth = 3.4 * s;
  ctx.beginPath();
  ctx.moveTo(0, -212 * s);
  ctx.lineTo(0, -252 * s);
  ctx.stroke();
  ctx.fillStyle = '#8a4b6d';
  ctx.beginPath();
  ctx.moveTo(0, -252 * s);
  ctx.quadraticCurveTo(26 * s, (-246 * s) + wave, 48 * s, -240 * s);
  ctx.quadraticCurveTo(24 * s, -232 * s, 0, -228 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.arc(17 * s, -240 * s, 6 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function paintPeak(ctx, sx, sy, s, state) {
  ctx.save();
  ctx.translate(sx, sy + 60 * s);
  ctx.fillStyle = 'rgba(40, 60, 90, 0.25)';
  ctx.beginPath();
  ctx.ellipse(16 * s, 8 * s, 210 * s, 30 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  const layers = [
    ['#8fa5b8', 215, 250],
    ['#a9bfd0', 165, 205],
    ['#c8d9e6', 118, 160],
    ['#eef5fb', 74, 112],
    ['#ffffff', 38, 66],
  ];
  for (const [colour, halfW, height] of layers) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(-halfW * s, 0);
    ctx.lineTo(-halfW * 0.34 * s, -height * 0.55 * s);
    ctx.lineTo(0, -height * s);
    ctx.lineTo(halfW * 0.42 * s, -height * 0.5 * s);
    ctx.lineTo(halfW * s, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 14; i++) {
    const px = (hash2(i, 7) * 260 - 130) * s;
    const py = (-30 - hash2(3, i) * 190) * s;
    const twinkle = 0.5 + 0.5 * Math.sin(state.animT * 3 + i * 2.1);
    ctx.globalAlpha = twinkle;
    ctx.fillRect(px, py, 3.4 * s, 3.4 * s);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function paintVolcano(ctx, sx, sy, s, state) {
  ctx.save();
  ctx.translate(sx, sy + 40 * s);
  ctx.fillStyle = 'rgba(30, 20, 16, 0.3)';
  ctx.beginPath();
  ctx.ellipse(12 * s, 6 * s, 180 * s, 26 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6e5546';
  ctx.beginPath();
  ctx.moveTo(-185 * s, 0);
  ctx.lineTo(-46 * s, -196 * s);
  ctx.lineTo(46 * s, -196 * s);
  ctx.lineTo(185 * s, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7f6957';
  ctx.beginPath();
  ctx.moveTo(-185 * s, 0);
  ctx.lineTo(-46 * s, -196 * s);
  ctx.lineTo(-6 * s, -196 * s);
  ctx.lineTo(-60 * s, 0);
  ctx.closePath();
  ctx.fill();
  // Lava cap and trickles.
  ctx.fillStyle = '#e4572e';
  ctx.beginPath();
  ctx.ellipse(0, -196 * s, 47 * s, 13 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffb13c';
  ctx.beginPath();
  ctx.ellipse(0, -198 * s, 30 * s, 8 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#e4572e';
  ctx.lineWidth = 7 * s;
  ctx.lineCap = 'round';
  for (const [x0, len] of [[-24, 92], [14, 128], [34, 70]]) {
    ctx.beginPath();
    ctx.moveTo(x0 * s, -190 * s);
    ctx.quadraticCurveTo((x0 + 14) * s, (-190 + len / 2) * s, (x0 + 30) * s, (-190 + len) * s);
    ctx.stroke();
  }
  // Smoke puffs.
  for (let i = 0; i < 5; i++) {
    const cycle = (state.animT * 0.14 + i / 5) % 1;
    ctx.fillStyle = `rgba(240, 238, 235, ${0.5 * (1 - cycle)})`;
    ctx.beginPath();
    ctx.arc((cycle * 70 - 8) * s, (-216 - cycle * 120) * s, (14 + cycle * 30) * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function paintWaterfall(ctx, sx, sy, s, state) {
  ctx.save();
  ctx.translate(sx, sy);
  // Cliff cheeks.
  ctx.fillStyle = '#8d8776';
  ctx.beginPath();
  ctx.moveTo(-86 * s, 60 * s);
  ctx.lineTo(-62 * s, -92 * s);
  ctx.lineTo(-24 * s, -108 * s);
  ctx.lineTo(-18 * s, 60 * s);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(86 * s, 60 * s);
  ctx.lineTo(60 * s, -86 * s);
  ctx.lineTo(26 * s, -100 * s);
  ctx.lineTo(20 * s, 60 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#4d8a4e';
  ctx.beginPath();
  ctx.ellipse(-52 * s, -96 * s, 42 * s, 15 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(54 * s, -88 * s, 40 * s, 14 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  // Falling water with scrolling stripes.
  ctx.fillStyle = '#7ec8e8';
  ctx.fillRect(-24 * s, -104 * s, 48 * s, 162 * s);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  const offset = (state.animT * 130) % 34;
  for (let y = -104; y < 58; y += 34) {
    ctx.fillRect(-20 * s, (y + offset) * s, 9 * s, 20 * s);
    ctx.fillRect(2 * s, (y + offset + 15) * s, 8 * s, 18 * s);
    ctx.fillRect(14 * s, (y + offset + 6) * s, 6 * s, 16 * s);
  }
  // Foam pool and rainbow mist.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.ellipse(0, 62 * s, 58 * s, 15 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  const rainbow = ['rgba(228,87,46,0.35)', 'rgba(232,177,60,0.35)', 'rgba(47,134,85,0.35)', 'rgba(46,111,142,0.35)'];
  rainbow.forEach((colour, i) => {
    ctx.strokeStyle = colour;
    ctx.lineWidth = 5 * s;
    ctx.beginPath();
    ctx.arc(0, 58 * s, (64 + i * 7) * s, Math.PI * 1.08, Math.PI * 1.72);
    ctx.stroke();
  });
  ctx.restore();
}

function paintRuins(ctx, sx, sy, s, sandy) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.fillStyle = 'rgba(20, 32, 24, 0.26)';
  ctx.beginPath();
  ctx.ellipse(6 * s, 5 * s, 105 * s, 18 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  const stone = sandy ? '#e0c896' : '#b5ae9c';
  const stoneDark = sandy ? '#c9ad74' : '#98917c';
  const pillars = [[-88, 118], [-44, 76], [0, 132], [46, 58], [90, 104]];
  for (const [px, height] of pillars) {
    ctx.fillStyle = stone;
    ctx.fillRect((px - 13) * s, -height * s, 26 * s, height * s);
    ctx.fillStyle = stoneDark;
    ctx.fillRect((px - 17) * s, (-height - 10) * s, 34 * s, 12 * s);
    ctx.fillRect((px - 17) * s, -12 * s, 34 * s, 12 * s);
    ctx.strokeStyle = 'rgba(90, 80, 60, 0.45)';
    ctx.lineWidth = 1.8 * s;
    for (let y = -height + 24; y < -14; y += 24) {
      ctx.beginPath();
      ctx.moveTo((px - 13) * s, y * s);
      ctx.lineTo((px + 13) * s, y * s);
      ctx.stroke();
    }
  }
  // Fallen architrave and a toppled column.
  ctx.fillStyle = stone;
  ctx.save();
  ctx.translate(-22 * s, -128 * s);
  ctx.rotate(-0.06);
  ctx.fillRect(-104 * s, -13 * s, 208 * s, 24 * s);
  ctx.restore();
  ctx.save();
  ctx.translate(38 * s, 16 * s);
  ctx.rotate(0.1);
  ctx.fillStyle = stoneDark;
  ctx.fillRect(-58 * s, -11 * s, 116 * s, 22 * s);
  ctx.restore();
  if (!sandy) {
    ctx.strokeStyle = '#3e7d46';
    ctx.lineWidth = 5 * s;
    ctx.lineCap = 'round';
    for (const px of [-88, 0, 90]) {
      ctx.beginPath();
      ctx.moveTo(px * s, -120 * s);
      ctx.quadraticCurveTo((px + 18) * s, -80 * s, (px + 6) * s, -38 * s);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function paintHarbor(ctx, sx, sy, s, state) {
  ctx.save();
  ctx.translate(sx, sy);
  // Lantern posts along the quay.
  for (const px of [-150, -70, 90, 170]) {
    ctx.fillStyle = '#5a3d22';
    ctx.fillRect((px - 3) * s, -64 * s, 6 * s, 64 * s);
    const glow = ctx.createRadialGradient(px * s, -72 * s, 1, px * s, -72 * s, 34 * s);
    glow.addColorStop(0, 'rgba(255, 200, 90, 0.7)');
    glow.addColorStop(1, 'rgba(255, 150, 40, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(px * s, -72 * s, 34 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffc95e';
    ctx.fillRect((px - 6) * s, -80 * s, 12 * s, 15 * s);
    ctx.strokeStyle = '#3a2c1c';
    ctx.lineWidth = 2 * s;
    ctx.strokeRect((px - 6) * s, -80 * s, 12 * s, 15 * s);
  }
  // Crates and barrels waiting for the tide.
  ctx.fillStyle = '#a97a46';
  ctx.fillRect(-128 * s, -30 * s, 34 * s, 30 * s);
  ctx.fillRect(-118 * s, -56 * s, 28 * s, 26 * s);
  ctx.strokeStyle = '#6d4c2a';
  ctx.lineWidth = 2.4 * s;
  ctx.strokeRect(-128 * s, -30 * s, 34 * s, 30 * s);
  ctx.strokeRect(-118 * s, -56 * s, 28 * s, 26 * s);
  ctx.fillStyle = '#8a6238';
  for (const px of [120, 148]) {
    ctx.beginPath();
    ctx.ellipse(px * s, -16 * s, 14 * s, 17 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5a3d22';
    ctx.beginPath();
    ctx.ellipse(px * s, -16 * s, 14 * s, 17 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // A moored fishing boat bobbing south of the quay.
  const bob = Math.sin(state.animT * 1.6) * 3 * s;
  ctx.translate(-196 * s, 128 * s + bob);
  ctx.fillStyle = '#b5542f';
  ctx.beginPath();
  ctx.moveTo(-52 * s, -18 * s);
  ctx.lineTo(56 * s, -18 * s);
  ctx.quadraticCurveTo(40 * s, 4 * s, 8 * s, 6 * s);
  ctx.lineTo(-32 * s, 6 * s);
  ctx.quadraticCurveTo(-46 * s, -2 * s, -52 * s, -18 * s);
  ctx.fill();
  ctx.strokeStyle = '#5a3d22';
  ctx.lineWidth = 4 * s;
  ctx.beginPath();
  ctx.moveTo(0, -18 * s);
  ctx.lineTo(0, -84 * s);
  ctx.stroke();
  ctx.fillStyle = '#f6ead0';
  ctx.beginPath();
  ctx.moveTo(3 * s, -82 * s);
  ctx.lineTo(34 * s, -24 * s);
  ctx.lineTo(3 * s, -24 * s);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function paintShrine(ctx, sx, sy, s, state) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.fillStyle = 'rgba(20, 32, 24, 0.26)';
  ctx.beginPath();
  ctx.ellipse(0, 4 * s, 62 * s, 13 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  // Vermilion gate.
  ctx.fillStyle = '#c94f30';
  ctx.fillRect(-46 * s, -96 * s, 12 * s, 96 * s);
  ctx.fillRect(34 * s, -96 * s, 12 * s, 96 * s);
  ctx.beginPath();
  ctx.moveTo(-66 * s, -112 * s);
  ctx.quadraticCurveTo(0, -126 * s, 66 * s, -112 * s);
  ctx.lineTo(62 * s, -96 * s);
  ctx.quadraticCurveTo(0, -108 * s, -62 * s, -96 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(-52 * s, -78 * s, 104 * s, 10 * s);
  // Stone lanterns with ember hearts.
  for (const px of [-78, 78]) {
    ctx.fillStyle = '#8d8776';
    ctx.fillRect((px - 5) * s, -44 * s, 10 * s, 44 * s);
    ctx.fillRect((px - 13) * s, -66 * s, 26 * s, 24 * s);
    ctx.beginPath();
    ctx.moveTo((px - 17) * s, -66 * s);
    ctx.lineTo(px * s, -82 * s);
    ctx.lineTo((px + 17) * s, -66 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffc95e';
    ctx.fillRect((px - 6) * s, -60 * s, 12 * s, 13 * s);
  }
  ctx.restore();
}

const LANDMARK_PAINTERS = {
  'windmill-village': paintWindmillVillage,
  lighthouse: paintLighthouse,
  castle: paintCastle,
  'snow-peak': paintPeak,
  volcano: paintVolcano,
  waterfall: paintWaterfall,
  harbor: paintHarbor,
  shrine: paintShrine,
  'forest-ruins': (ctx, sx, sy, s) => paintRuins(ctx, sx, sy, s, false),
  'desert-ruins': (ctx, sx, sy, s) => paintRuins(ctx, sx, sy, s, true),
};

const LABEL_LIFT = {
  'windmill-village': 205, lighthouse: 232, castle: 282, 'snow-peak': 300,
  volcano: 262, waterfall: 152, harbor: 118, shrine: 152,
  'forest-ruins': 168, 'desert-ruins': 168, bridge: 74, oasis: 96, 'lake-label': 0,
};

// --- The whole frame --------------------------------------------------------

function paintParticles(ctx, state, viewWidth, viewHeight) {
  for (const particle of state.particles) {
    const p = worldToScreen(state, viewWidth, viewHeight, particle.x, particle.y);
    const life = particle.life / particle.maxLife;
    if (particle.kind === 'ember') {
      ctx.fillStyle = `rgba(255, ${150 + Math.floor(life * 80)}, 60, ${life})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, particle.size * (0.5 + life), 0, Math.PI * 2);
      ctx.fill();
    } else if (particle.kind === 'wake') {
      ctx.strokeStyle = `rgba(230, 246, 255, ${life * 0.7})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, particle.size * (2 - life), particle.size * (2 - life) * 0.4, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = `rgba(226, 205, 165, ${life * 0.55})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, particle.size * (1.6 - life), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function paintCloudShadowsAndDusk(ctx, state, viewWidth, viewHeight) {
  ctx.save();
  for (let i = 0; i < 5; i++) {
    const drift = ((state.animT * 14 + i * 470) % (viewWidth + 700)) - 350;
    const y = ((i * 263) % viewHeight) + Math.sin(state.animT * 0.2 + i) * 24;
    const shade = ctx.createRadialGradient(drift, y, 10, drift, y, 260);
    shade.addColorStop(0, 'rgba(30, 48, 70, 0.13)');
    shade.addColorStop(1, 'rgba(30, 48, 70, 0)');
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.ellipse(drift, y, 300, 110, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Golden hour deepening into dusk as the festival deadline nears.
  const dusk = state.duskFraction;
  if (dusk > 0.02) {
    const warm = ctx.createLinearGradient(0, 0, 0, viewHeight);
    warm.addColorStop(0, `rgba(255, 140, 60, ${dusk * 0.17})`);
    warm.addColorStop(0.55, `rgba(120, 70, 130, ${dusk * 0.14})`);
    warm.addColorStop(1, `rgba(24, 30, 72, ${dusk * 0.40})`);
    ctx.fillStyle = warm;
    ctx.fillRect(0, 0, viewWidth, viewHeight);
  }
  const vignette = ctx.createRadialGradient(
    viewWidth / 2, viewHeight / 2, Math.min(viewWidth, viewHeight) * 0.42,
    viewWidth / 2, viewHeight / 2, Math.max(viewWidth, viewHeight) * 0.78,
  );
  vignette.addColorStop(0, 'rgba(10, 18, 34, 0)');
  vignette.addColorStop(1, 'rgba(10, 18, 34, 0.30)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, viewWidth, viewHeight);
  ctx.restore();
}

// Arrow at the screen edge when the errand target is out of frame.
function paintTargetEdgeArrow(ctx, state, viewWidth, viewHeight) {
  const quest = currentQuest(state);
  if (!quest || state.mode !== 'play') return;
  const target = worldToScreen(state, viewWidth, viewHeight, quest.target.x, quest.target.y);
  const margin = 54;
  if (target.x > margin && target.x < viewWidth - margin && target.y > margin && target.y < viewHeight - margin) return;
  const cx = clamp(target.x, margin, viewWidth - margin);
  const cy = clamp(target.y, margin + 40, viewHeight - margin - 30);
  const angle = Math.atan2(target.y - viewHeight / 2, target.x - viewWidth / 2);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = 'rgba(19, 30, 52, 0.85)';
  ctx.strokeStyle = '#ffb13c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.rotate(angle);
  ctx.fillStyle = '#ffb13c';
  ctx.beginPath();
  ctx.moveTo(15, 0);
  ctx.lineTo(-8, -9);
  ctx.lineTo(-3, 0);
  ctx.lineTo(-8, 9);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  const metres = Math.round(distance(state.player.x, state.player.y, quest.target.x, quest.target.y) / 10);
  labelPill(ctx, clamp(cx, 104, viewWidth - 104), cy + 44, `${quest.target.label} · ${metres} m`, 13, '#ffb13c');
}

export function drawWorld(ctx, state, viewWidth, viewHeight) {
  const zoom = state.camera.zoom;
  paintGround(ctx, state, viewWidth, viewHeight);
  paintRoadsBridgeAndDock(ctx, state, viewWidth, viewHeight);
  paintGuideRoute(ctx, state, viewWidth, viewHeight);

  const halfW = viewWidth / 2 / zoom + 340;
  const halfH = viewHeight / 2 / (zoom * SQUASH) + 340;
  const visible = (x, y) => Math.abs(x - state.camera.x) < halfW && Math.abs(y - state.camera.y) < halfH;
  const drawList = [];
  const queue = (y, paint) => drawList.push({ y, paint });

  for (const flower of state.scenery.flowers) {
    if (!visible(flower.x, flower.y)) continue;
    queue(flower.y - 4000, () => {
      const p = worldToScreen(state, viewWidth, viewHeight, flower.x, flower.y);
      const colours = ['#f6ead0', '#e8b13c', '#e98bb0', '#b48ce0'];
      ctx.fillStyle = colours[flower.hue];
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.4 * zoom * flower.size, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  for (const rock of state.scenery.rocks) {
    if (!visible(rock.x, rock.y)) continue;
    queue(rock.y, () => {
      const p = worldToScreen(state, viewWidth, viewHeight, rock.x, rock.y);
      paintRock(ctx, p.x, p.y, zoom, rock);
    });
  }
  for (const tree of state.scenery.trees) {
    if (!visible(tree.x, tree.y)) continue;
    queue(tree.y, () => {
      const p = worldToScreen(state, viewWidth, viewHeight, tree.x, tree.y);
      paintTree(ctx, p.x, p.y, zoom, tree);
    });
  }
  for (const house of BUILDINGS) {
    if (!visible(house.x, house.y)) continue;
    queue(house.y + house.d / 2, () => {
      const p = worldToScreen(state, viewWidth, viewHeight, house.x, house.y + house.d / 2);
      paintHouse(ctx, p.x, p.y, zoom, house);
    });
  }
  for (const mark of LANDMARKS) {
    const painter = LANDMARK_PAINTERS[mark.kind];
    if (!painter || !visible(mark.x, mark.y)) continue;
    queue(mark.y + 30, () => {
      const p = worldToScreen(state, viewWidth, viewHeight, mark.x, mark.y);
      painter(ctx, p.x, p.y, zoom, state);
    });
  }
  for (const beacon of BEACONS) {
    if (!visible(beacon.x, beacon.y)) continue;
    queue(beacon.y, () => {
      const p = worldToScreen(state, viewWidth, viewHeight, beacon.x, beacon.y);
      paintBeacon(ctx, p.x, p.y, zoom, state.beaconsLit.has(beacon.id), state.animT);
    });
  }
  SHARDS.forEach(([x, y], index) => {
    if (state.collectedShards.has(index) || !visible(x, y)) return;
    queue(y, () => {
      const p = worldToScreen(state, viewWidth, viewHeight, x, y);
      paintShard(ctx, p.x, p.y, zoom, state.animT, index);
    });
  });
  for (const npc of state.npcs) {
    if (!visible(npc.x, npc.y)) continue;
    queue(npc.y, () => {
      const p = worldToScreen(state, viewWidth, viewHeight, npc.x, npc.y);
      paintVillager(ctx, p.x, p.y, zoom * 1.05, npc, state.animT);
      if (distance(state.player.x, state.player.y, npc.x, npc.y) < 190 && !state.shot) {
        labelPill(ctx, p.x, p.y - 104 * zoom, npc.line, 13, 'rgba(255, 217, 138, 0.9)');
      }
    });
  }

  const cart = state.vehicles.cart;
  const boat = state.vehicles.boat;
  if (visible(cart.x, cart.y)) {
    queue(cart.y, () => {
      const p = worldToScreen(state, viewWidth, viewHeight, cart.x, cart.y);
      drawSailCart(ctx, p.x, p.y, zoom * 1.24, cart, state.riding === 'cart' ? state.player : null, state.animT);
      if (!state.riding && distance(state.player.x, state.player.y, cart.x, cart.y) < 120) {
        labelPill(ctx, p.x, p.y - 152 * zoom, 'E — Board the Sail-Cart', 14, '#ffb13c');
      }
    });
  }
  if (visible(boat.x, boat.y)) {
    queue(boat.y, () => {
      const p = worldToScreen(state, viewWidth, viewHeight, boat.x, boat.y);
      drawBoat(ctx, p.x, p.y, zoom * 1.24, boat, state.riding === 'boat' ? state.player : null, state.animT);
      if (!state.riding && distance(state.player.x, state.player.y, boat.x, boat.y) < 130) {
        labelPill(ctx, p.x, p.y - 146 * zoom, "E — Board Finn's Boat", 14, '#ffb13c');
      }
    });
  }
  if (!state.riding) {
    queue(state.player.y, () => {
      const p = worldToScreen(state, viewWidth, viewHeight, state.player.x, state.player.y);
      drawLanternRunner(ctx, p.x, p.y, zoom * 1.18, state.player, state.animT);
    });
  }

  drawList.sort((a, b) => a.y - b.y);
  for (const item of drawList) item.paint();

  // Landmark name pills ride above everything so the map reads at a glance.
  for (const mark of LANDMARKS) {
    if (!visible(mark.x, mark.y)) continue;
    const p = worldToScreen(state, viewWidth, viewHeight, mark.x, mark.y);
    const lift = (LABEL_LIFT[mark.kind] || 90) * zoom;
    if (p.x < -140 || p.x > viewWidth + 140 || p.y - lift < -30 || p.y > viewHeight + 60) continue;
    labelPill(ctx, p.x, p.y - lift, mark.name, mark.kind === 'lake-label' ? 17 : 15);
  }

  paintParticles(ctx, state, viewWidth, viewHeight);
  paintCloudShadowsAndDusk(ctx, state, viewWidth, viewHeight);
  paintTargetEdgeArrow(ctx, state, viewWidth, viewHeight);
}
