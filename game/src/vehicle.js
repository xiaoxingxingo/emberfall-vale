// Emberfall Vale — the two ways to cross the vale faster than feet: the
// sail-cart (a wind cart that loves roads and hates dunes) and Finn's boat
// (Mirrorlake, the river and the south sea are its roads). Board or leave
// either with E; the runner rides visibly in both.

import { CART_START, BOAT_START } from './world-data.js';
import { canStandAt, groundSpeedFactor, distance, clamp } from './terrain.js';
import { moveWithCollision, drawLanternRunner } from './player.js';

export function createVehicles() {
  return {
    cart: { kind: 'cart', name: 'Sail-Cart', x: CART_START.x, y: CART_START.y, angle: CART_START.angle, vx: 0, vy: 0, sail: 0 },
    boat: { kind: 'boat', name: "Finn's Boat", x: BOAT_START.x, y: BOAT_START.y, angle: BOAT_START.angle, vx: 0, vy: 0, sail: 0 },
  };
}

export function nearestVehicle(state, maxDistance) {
  const player = state.player;
  let best = null;
  for (const vehicle of [state.vehicles.cart, state.vehicles.boat]) {
    const d = distance(player.x, player.y, vehicle.x, vehicle.y);
    if (d < maxDistance && (!best || d < best.distance)) best = { vehicle, distance: d };
  }
  return best;
}

// Board the nearest vehicle, or step off the one being ridden. Stepping off
// the boat only works beside a dock or shore the runner can stand on.
export function toggleVehicle(state) {
  const player = state.player;
  if (state.riding) {
    const vehicle = state.vehicles[state.riding];
    const spots = [
      [vehicle.x + 56, vehicle.y + 30],
      [vehicle.x - 56, vehicle.y + 30],
      [vehicle.x, vehicle.y + 68],
      [vehicle.x, vehicle.y - 68],
      [vehicle.x + 56, vehicle.y - 30],
      [vehicle.x - 56, vehicle.y - 30],
    ];
    const spot = spots.find(([x, y]) => canStandAt(x, y, 'foot'));
    if (!spot) {
      state.showToast('No dry ground to step onto here — sail closer to shore.');
      return false;
    }
    player.x = spot[0];
    player.y = spot[1];
    player.vx = 0;
    player.vy = 0;
    state.riding = null;
    state.audio.boardVehicle();
    state.showToast(`Stepped off the ${vehicle.name}.`);
    return true;
  }
  const found = nearestVehicle(state, 132);
  if (!found) return false;
  state.riding = found.vehicle.kind;
  player.x = found.vehicle.x;
  player.y = found.vehicle.y;
  state.audio.boardVehicle();
  state.showToast(found.vehicle.kind === 'cart'
    ? 'Aboard the Sail-Cart — roads are fast, dunes are slow. E to hop off.'
    : "Aboard Finn's Boat — lake, river and sea are yours. E at a dock to land.");
  return true;
}

export function updateVehicle(state, direction, sprinting, dt) {
  const vehicle = state.vehicles[state.riding];
  const player = state.player;
  const isCart = vehicle.kind === 'cart';
  const terrainFactor = groundSpeedFactor(vehicle.x, vehicle.y, vehicle.kind);
  const topSpeed = (isCart ? 470 : 430) * terrainFactor * (sprinting ? 1.25 : 1);
  const accel = isCart ? 2.6 : 1.7;

  const targetVx = direction.x * topSpeed;
  const targetVy = direction.y * topSpeed;
  const blend = 1 - Math.exp(-accel * dt);
  vehicle.vx += (targetVx - vehicle.vx) * blend;
  vehicle.vy += (targetVy - vehicle.vy) * blend;

  const beforeX = vehicle.x;
  const beforeY = vehicle.y;
  const moved = moveWithCollision(vehicle, vehicle.vx * dt, vehicle.vy * dt, vehicle.kind);
  if (!moved && Math.hypot(vehicle.vx, vehicle.vy) > 160) {
    state.audio.bump();
    vehicle.vx *= 0.25;
    vehicle.vy *= 0.25;
  }

  const speed = Math.hypot(vehicle.x - beforeX, vehicle.y - beforeY) / Math.max(dt, 0.001);
  vehicle.speed = speed;
  if (speed > 24) {
    const wanted = Math.atan2(vehicle.vy, vehicle.vx);
    let turn = wanted - vehicle.angle;
    while (turn > Math.PI) turn -= Math.PI * 2;
    while (turn < -Math.PI) turn += Math.PI * 2;
    vehicle.angle += turn * Math.min(1, 7 * dt);
    if (Math.abs(vehicle.vx) > 20) player.facing = vehicle.vx > 0 ? 1 : -1;
  }
  vehicle.sail += (clamp(speed / 420, 0, 1) - vehicle.sail) * Math.min(1, 3 * dt);
  player.x = vehicle.x;
  player.y = vehicle.y;
  player.moving = speed > 30;
  player.walkPhase += dt * 4;
  player.energy = clamp(player.energy + 10 * dt, 0, 100);

  if (isCart && speed > 200) state.spawnDust(vehicle.x - Math.cos(vehicle.angle) * 34, vehicle.y - Math.sin(vehicle.angle) * 20, 2);
  if (!isCart && speed > 120) state.spawnWake(vehicle.x, vehicle.y);
  return speed;
}

function drawWheel(ctx, x, y, radius, spin) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#5a3d22';
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a6238';
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.72, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5a3d22';
  ctx.lineWidth = radius * 0.18;
  for (let i = 0; i < 3; i++) {
    const a = spin + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.moveTo(-Math.cos(a) * radius * 0.66, -Math.sin(a) * radius * 0.66);
    ctx.lineTo(Math.cos(a) * radius * 0.66, Math.sin(a) * radius * 0.66);
    ctx.stroke();
  }
  ctx.fillStyle = '#3a2c1c';
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// The sail-cart: wooden hull on big spoked wheels, a cream-and-rust striped
// sail that bellies with speed, lanterns fore and aft.
export function drawSailCart(ctx, sx, sy, scale, vehicle, rider, animT) {
  const flip = Math.cos(vehicle.angle) < 0 ? -1 : 1;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.fillStyle = 'rgba(20, 32, 24, 0.30)';
  ctx.beginPath();
  ctx.ellipse(0, 4 * scale, 46 * scale, 11 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.scale(flip, 1);

  const spin = animT * (2 + vehicle.sail * 9);
  drawWheel(ctx, -30 * scale, -12 * scale, 15 * scale, spin);
  drawWheel(ctx, 30 * scale, -12 * scale, 15 * scale, spin);

  // Hull.
  ctx.fillStyle = '#9c6a36';
  ctx.beginPath();
  ctx.moveTo(-44 * scale, -34 * scale);
  ctx.lineTo(44 * scale, -34 * scale);
  ctx.lineTo(34 * scale, -14 * scale);
  ctx.lineTo(-34 * scale, -14 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#b9824a';
  ctx.fillRect(-44 * scale, -38 * scale, 88 * scale, 7 * scale);
  ctx.strokeStyle = 'rgba(74, 50, 32, 0.55)';
  ctx.lineWidth = 2 * scale;
  for (const plankY of [-28, -22]) {
    ctx.beginPath();
    ctx.moveTo(-40 * scale, plankY * scale);
    ctx.lineTo(40 * scale, plankY * scale);
    ctx.stroke();
  }

  // Mast and striped sail, bellied by speed.
  const belly = (6 + vehicle.sail * 20) * scale;
  ctx.strokeStyle = '#5a3d22';
  ctx.lineWidth = 5 * scale;
  ctx.beginPath();
  ctx.moveTo(-4 * scale, -36 * scale);
  ctx.lineTo(-4 * scale, -118 * scale);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-4 * scale, -116 * scale);
  ctx.quadraticCurveTo((26 * scale + belly), -82 * scale, 30 * scale, -42 * scale);
  ctx.lineTo(-4 * scale, -42 * scale);
  ctx.closePath();
  ctx.fillStyle = '#f6ead0';
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#d95f43';
  for (let i = 0; i < 3; i++) {
    ctx.fillRect(-6 * scale, (-108 + i * 24) * scale, 70 * scale, 11 * scale);
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(90, 61, 34, 0.6)';
  ctx.lineWidth = 2 * scale;
  ctx.beginPath();
  ctx.moveTo(-4 * scale, -116 * scale);
  ctx.quadraticCurveTo((26 * scale + belly), -82 * scale, 30 * scale, -42 * scale);
  ctx.stroke();
  // Pennant.
  ctx.fillStyle = '#e8b13c';
  const wave = Math.sin(animT * 7) * 3 * scale;
  ctx.beginPath();
  ctx.moveTo(-4 * scale, -118 * scale);
  ctx.lineTo((22 + vehicle.sail * 10) * scale, (-112 * scale) + wave);
  ctx.lineTo(-4 * scale, -106 * scale);
  ctx.fill();

  if (rider) drawLanternRunner(ctx, -22 * scale, -30 * scale, scale * 0.92, rider, animT);

  // Stern lantern.
  ctx.fillStyle = '#ffc95e';
  ctx.fillRect(-48 * scale, -48 * scale, 8 * scale, 10 * scale);
  ctx.strokeStyle = '#3a2c1c';
  ctx.lineWidth = 2 * scale;
  ctx.strokeRect(-48 * scale, -48 * scale, 8 * scale, 10 * scale);
  ctx.restore();
}

// Finn's boat: teal hull, white sail, wake handled by particles.
export function drawBoat(ctx, sx, sy, scale, vehicle, rider, animT) {
  const flip = Math.cos(vehicle.angle) < 0 ? -1 : 1;
  const rock = Math.sin(animT * 1.7) * 2.2 * scale;
  ctx.save();
  ctx.translate(sx, sy + rock);
  ctx.fillStyle = 'rgba(10, 40, 60, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 6 * scale, 48 * scale, 10 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.scale(flip, 1);

  ctx.fillStyle = '#1d6f7a';
  ctx.beginPath();
  ctx.moveTo(-46 * scale, -26 * scale);
  ctx.lineTo(50 * scale, -26 * scale);
  ctx.quadraticCurveTo(38 * scale, -4 * scale, 10 * scale, -2 * scale);
  ctx.lineTo(-28 * scale, -2 * scale);
  ctx.quadraticCurveTo(-42 * scale, -10 * scale, -46 * scale, -26 * scale);
  ctx.fill();
  ctx.fillStyle = '#e4572e';
  ctx.fillRect(-46 * scale, -30 * scale, 96 * scale, 6 * scale);

  ctx.strokeStyle = '#5a3d22';
  ctx.lineWidth = 5 * scale;
  ctx.beginPath();
  ctx.moveTo(2 * scale, -28 * scale);
  ctx.lineTo(2 * scale, -112 * scale);
  ctx.stroke();
  const belly = (8 + vehicle.sail * 18) * scale;
  ctx.beginPath();
  ctx.moveTo(4 * scale, -110 * scale);
  ctx.quadraticCurveTo((30 * scale + belly), -74 * scale, 34 * scale, -36 * scale);
  ctx.lineTo(4 * scale, -36 * scale);
  ctx.closePath();
  ctx.fillStyle = '#fdf6e3';
  ctx.fill();
  ctx.strokeStyle = 'rgba(90, 61, 34, 0.5)';
  ctx.lineWidth = 2 * scale;
  ctx.stroke();
  ctx.fillStyle = '#2e6f8e';
  ctx.beginPath();
  ctx.arc(16 * scale, -66 * scale, 7 * scale, 0, Math.PI * 2);
  ctx.fill();

  if (rider) drawLanternRunner(ctx, -24 * scale, -24 * scale, scale * 0.92, rider, animT);
  ctx.restore();
}
