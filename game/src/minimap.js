// Emberfall Vale — the cartographer's corner: an always-on minimap and the
// full vale map (M). Both paint from terrainAt(), so coast, lake, dunes and
// snowfield match the ground exactly; roads, landmarks, beacons, the guide
// route and the runner are layered on top.

import { WORLD, LANDMARKS, ROADS, BEACONS } from './world-data.js';
import { terrainAt } from './terrain.js';
import { currentQuest } from './quests.js';

const TERRAIN_COLOURS = {
  water: '#2e7fb8',
  shore: '#ecd9a0',
  meadow: '#79b657',
  forest: '#3e7d46',
  desert: '#e8c476',
  snow: '#f4f8fc',
  snowfield: '#dfeaf2',
  rock: '#9a9484',
  volcanic: '#6e5546',
};

let terrainCanvas = null;

function buildTerrainCanvas() {
  const size = 420;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const step = WORLD.width / size;
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      ctx.fillStyle = TERRAIN_COLOURS[terrainAt(col * step + step / 2, row * step + step / 2)] || '#79b657';
      ctx.fillRect(col, row, 1, 1);
    }
  }
  return canvas;
}

function paintMapBase(ctx, x, y, size) {
  if (!terrainCanvas) terrainCanvas = buildTerrainCanvas();
  const scale = size / WORLD.width;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, size, size);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(terrainCanvas, x, y, size, size);
  // Roads.
  ctx.strokeStyle = 'rgba(250, 238, 200, 0.95)';
  ctx.lineWidth = Math.max(1.4, size / 150);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const road of ROADS) {
    ctx.beginPath();
    road.forEach(([wx, wy], i) => {
      const px = x + wx * scale;
      const py = y + wy * scale;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
  }
  ctx.restore();
  return scale;
}

function paintRouteAndRunner(ctx, state, x, y, size, scale, animT) {
  const quest = currentQuest(state);
  if (quest && state.route.length > 1) {
    ctx.save();
    ctx.strokeStyle = '#ff9d2e';
    ctx.lineWidth = Math.max(2, size / 110);
    ctx.setLineDash([size / 42, size / 55]);
    ctx.lineDashOffset = -animT * 26;
    ctx.beginPath();
    // Start the line at the runner, then follow the road waypoints.
    ctx.moveTo(x + state.player.x * scale, y + state.player.y * scale);
    for (const point of state.route.slice(1)) {
      ctx.lineTo(x + point.x * scale, y + point.y * scale);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    // Pulsing target ring.
    const tx = x + quest.target.x * scale;
    const ty = y + quest.target.y * scale;
    const pulse = 5 + Math.sin(animT * 4) * 2;
    ctx.strokeStyle = '#fff3c4';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(tx, ty, pulse + size / 60, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath();
    ctx.arc(tx, ty, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  if (state.waypoint) {
    ctx.fillStyle = '#ffffff';
    const wx = x + state.waypoint.x * scale;
    const wy = y + state.waypoint.y * scale;
    ctx.beginPath();
    ctx.moveTo(wx, wy - 7);
    ctx.lineTo(wx + 5, wy);
    ctx.lineTo(wx, wy + 7);
    ctx.lineTo(wx - 5, wy);
    ctx.closePath();
    ctx.fill();
  }
  // The runner: white arrowhead with a teal heart.
  const px = x + state.player.x * scale;
  const py = y + state.player.y * scale;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(state.riding ? state.vehicles[state.riding].angle : (state.player.facing > 0 ? 0 : Math.PI));
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#173a34';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(8, 0);
  ctx.lineTo(-6, -5.5);
  ctx.lineTo(-3, 0);
  ctx.lineTo(-6, 5.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#177e70';
  ctx.beginPath();
  ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function mapFrame(ctx, x, y, size, title) {
  ctx.save();
  ctx.fillStyle = 'rgba(23, 35, 59, 0.88)';
  ctx.strokeStyle = 'rgba(246, 234, 208, 0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x - 7, y - 30, size + 14, size + 44, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f6ead0';
  ctx.font = '700 15px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, x, y - 16);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffd98a';
  ctx.fillText('N ↑', x + size, y - 16);
  ctx.restore();
}

export function drawMinimap(ctx, state, viewWidth) {
  const size = 216;
  const x = viewWidth - size - 22;
  const y = 46;
  mapFrame(ctx, x, y, size, 'EMBERFALL VALE');
  const scale = paintMapBase(ctx, x, y, size);
  // Landmark dots.
  for (const mark of LANDMARKS) {
    if (mark.kind === 'lake-label') continue;
    ctx.fillStyle = '#fff7e0';
    ctx.strokeStyle = 'rgba(23,35,59,0.8)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x + mark.x * scale, y + mark.y * scale, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  for (const beacon of BEACONS) {
    ctx.fillStyle = state.beaconsLit.has(beacon.id) ? '#ffb13c' : 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.arc(x + beacon.x * scale, y + beacon.y * scale, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  paintRouteAndRunner(ctx, state, x, y, size, scale, state.animT);
  ctx.strokeStyle = 'rgba(246, 234, 208, 0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, size, size);
}

export function drawFullMap(ctx, state, viewWidth, viewHeight) {
  ctx.save();
  ctx.fillStyle = 'rgba(13, 20, 38, 0.72)';
  ctx.fillRect(0, 0, viewWidth, viewHeight);
  const size = Math.min(viewWidth, viewHeight) - 212;
  const x = (viewWidth - size) / 2;
  const y = (viewHeight - size) / 2 - 6;
  mapFrame(ctx, x, y, size, 'EMBERFALL VALE — the whole valley');
  const scale = paintMapBase(ctx, x, y, size);

  ctx.font = '700 14px Georgia, serif';
  ctx.textAlign = 'center';
  for (const mark of LANDMARKS) {
    const px = x + mark.x * scale;
    const py = y + mark.y * scale;
    if (mark.kind !== 'lake-label') {
      ctx.fillStyle = '#fff7e0';
      ctx.strokeStyle = 'rgba(23,35,59,0.85)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(px, py, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(13, 20, 38, 0.78)';
    const label = mark.name;
    const width = ctx.measureText(label).width + 12;
    ctx.beginPath();
    ctx.roundRect(px - width / 2, py - 26, width, 19, 6);
    ctx.fill();
    ctx.fillStyle = '#f6ead0';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, px, py - 16);
  }
  for (const beacon of BEACONS) {
    const px = x + beacon.x * scale;
    const py = y + beacon.y * scale;
    ctx.fillStyle = state.beaconsLit.has(beacon.id) ? '#ffb13c' : 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.arc(px, py, 3.6, 0, Math.PI * 2);
    ctx.fill();
    if (state.beaconsLit.has(beacon.id)) {
      ctx.fillStyle = 'rgba(255, 177, 60, 0.30)';
      ctx.beginPath();
      ctx.arc(px, py, 10, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  paintRouteAndRunner(ctx, state, x, y, size, scale, state.animT);

  const quest = currentQuest(state);
  ctx.fillStyle = '#f6ead0';
  ctx.font = '600 16px Georgia, serif';
  ctx.textAlign = 'center';
  const caption = quest
    ? `Errand: ${quest.title} — follow the amber road to ${quest.target.label}.   M / Tab closes the map.`
    : 'Every beacon is lit.   M / Tab closes the map.';
  ctx.fillText(caption, viewWidth / 2, y + size + 34);
  ctx.restore();
}
