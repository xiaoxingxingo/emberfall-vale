// Emberfall Vale — the lantern runner on foot: movement with terrain-aware
// speed, sprint stamina, and the little cloaked figure with a swinging
// ember lantern that the camera follows across the vale.

import { PLAYER_START } from './world-data.js';
import { canStandAt, groundSpeedFactor, clamp } from './terrain.js';

export function createPlayer() {
  return {
    x: PLAYER_START.x,
    y: PLAYER_START.y,
    vx: 0,
    vy: 0,
    facing: 1, // 1 right, -1 left
    walkPhase: 0,
    moving: false,
    energy: 100,
    coins: 0,
    shards: 0,
    stepTimer: 0,
  };
}

// Slide along obstacles: try the full step, then each axis alone, so the
// runner hugs walls and shorelines instead of sticking to them.
export function moveWithCollision(body, dx, dy, mode) {
  let moved = false;
  if (canStandAt(body.x + dx, body.y + dy, mode)) {
    body.x += dx;
    body.y += dy;
    moved = true;
  } else if (dx !== 0 && canStandAt(body.x + dx, body.y, mode)) {
    body.x += dx;
    moved = true;
  } else if (dy !== 0 && canStandAt(body.x, body.y + dy, mode)) {
    body.y += dy;
    moved = true;
  }
  return moved;
}

export function updatePlayerOnFoot(state, direction, sprinting, dt) {
  const player = state.player;
  const terrainFactor = groundSpeedFactor(player.x, player.y, 'foot');
  const wantsSprint = sprinting && direction.active && player.energy > 1;
  const speed = 235 * terrainFactor * (wantsSprint ? 1.55 : 1);

  if (wantsSprint) player.energy = clamp(player.energy - 16 * dt, 0, 100);
  else player.energy = clamp(player.energy + 7 * dt, 0, 100);

  const targetVx = direction.x * speed;
  const targetVy = direction.y * speed;
  const blend = 1 - Math.exp(-10 * dt);
  player.vx += (targetVx - player.vx) * blend;
  player.vy += (targetVy - player.vy) * blend;

  const beforeX = player.x;
  const beforeY = player.y;
  moveWithCollision(player, player.vx * dt, player.vy * dt, 'foot');
  const travelled = Math.hypot(player.x - beforeX, player.y - beforeY);
  player.moving = travelled > 0.4;
  if (player.moving) {
    player.walkPhase += dt * (wantsSprint ? 13 : 9.5);
    if (Math.abs(player.vx) > 12) player.facing = player.vx > 0 ? 1 : -1;
    player.stepTimer -= dt;
    if (player.stepTimer <= 0) {
      player.stepTimer = wantsSprint ? 0.24 : 0.34;
      state.audio.step();
      state.spawnDust(player.x, player.y, 1);
    }
  }
  return travelled;
}

// The runner: teal cloak, cream hood, satchel, and the ember lantern on a
// swinging arm. Drawn big and high-contrast so she reads at thumbnail size.
export function drawLanternRunner(ctx, sx, sy, scale, player, animT) {
  const bob = player.moving ? Math.abs(Math.sin(player.walkPhase)) * 4 * scale : Math.sin(animT * 2) * 1.2 * scale;
  const legSwing = player.moving ? Math.sin(player.walkPhase) * 9 * scale : 0;
  const dir = player.facing;

  ctx.save();
  ctx.translate(sx, sy);
  // Soft contact shadow.
  ctx.fillStyle = 'rgba(20, 32, 24, 0.30)';
  ctx.beginPath();
  ctx.ellipse(0, 2 * scale, 17 * scale, 6 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(0, -bob);

  // Boots.
  ctx.strokeStyle = '#4a3220';
  ctx.lineWidth = 6 * scale;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-4 * scale, -16 * scale);
  ctx.lineTo(-4 * scale + legSwing, -1 * scale);
  ctx.moveTo(5 * scale, -16 * scale);
  ctx.lineTo(5 * scale - legSwing, -1 * scale);
  ctx.stroke();

  // Cloak: a flared teal shape with a darker hem.
  ctx.fillStyle = '#177e70';
  ctx.beginPath();
  ctx.moveTo(-13 * scale, -14 * scale);
  ctx.quadraticCurveTo(-16 * scale, -38 * scale, -6 * scale, -46 * scale);
  ctx.lineTo(8 * scale, -46 * scale);
  ctx.quadraticCurveTo(16 * scale, -34 * scale, 13 * scale, -14 * scale);
  ctx.quadraticCurveTo(0, -9 * scale, -13 * scale, -14 * scale);
  ctx.fill();
  ctx.fillStyle = '#0f5f54';
  ctx.beginPath();
  ctx.moveTo(-13 * scale, -17 * scale);
  ctx.quadraticCurveTo(0, -12 * scale, 13 * scale, -17 * scale);
  ctx.lineTo(13 * scale, -14 * scale);
  ctx.quadraticCurveTo(0, -9 * scale, -13 * scale, -14 * scale);
  ctx.fill();

  // Satchel strap and pouch.
  ctx.strokeStyle = '#8a5a2b';
  ctx.lineWidth = 4 * scale;
  ctx.beginPath();
  ctx.moveTo(-8 * scale, -44 * scale);
  ctx.lineTo(9 * scale, -24 * scale);
  ctx.stroke();
  ctx.fillStyle = '#c98f3d';
  ctx.fillRect(4 * scale, -27 * scale, 11 * scale, 10 * scale);

  // Head with cream hood and a warm face.
  ctx.fillStyle = '#f4e3c2';
  ctx.beginPath();
  ctx.arc(1 * scale, -54 * scale, 11 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c094';
  ctx.beginPath();
  ctx.arc(1 * scale + dir * 2 * scale, -52 * scale, 7.5 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5a3a22';
  ctx.beginPath();
  ctx.arc(1 * scale + dir * 5 * scale, -53 * scale, 1.6 * scale, 0, Math.PI * 2);
  ctx.fill();
  // Scarf tails fluttering behind.
  ctx.fillStyle = '#e4572e';
  const flutter = Math.sin(animT * 6) * 3 * scale;
  ctx.beginPath();
  ctx.moveTo(-6 * scale, -46 * scale);
  ctx.quadraticCurveTo((-20 - dir * 4) * scale, (-42 + flutter / scale) * scale, (-24 - dir * 6) * scale, -34 * scale);
  ctx.quadraticCurveTo(-14 * scale, -36 * scale, -6 * scale, -40 * scale);
  ctx.fill();

  // Lantern arm: swings with the walk, ember glow always on.
  const swing = player.moving ? Math.sin(player.walkPhase) * 0.35 : Math.sin(animT * 1.8) * 0.08;
  const handX = dir * 15 * scale;
  const handY = -34 * scale + Math.sin(swing) * 6 * scale;
  ctx.strokeStyle = '#0f5f54';
  ctx.lineWidth = 6 * scale;
  ctx.beginPath();
  ctx.moveTo(dir * 7 * scale, -42 * scale);
  ctx.lineTo(handX, handY);
  ctx.stroke();
  const glow = ctx.createRadialGradient(handX + dir * 4 * scale, handY + 9 * scale, 1, handX + dir * 4 * scale, handY + 9 * scale, 30 * scale);
  glow.addColorStop(0, 'rgba(255, 190, 80, 0.55)');
  glow.addColorStop(1, 'rgba(255, 150, 40, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(handX + dir * 4 * scale, handY + 9 * scale, 30 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a2c1c';
  ctx.fillRect(handX + dir * 4 * scale - 6 * scale, handY + 2 * scale, 12 * scale, 15 * scale);
  ctx.fillStyle = '#ffc95e';
  ctx.fillRect(handX + dir * 4 * scale - 4 * scale, handY + 5 * scale, 8 * scale, 9 * scale);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(handX + dir * 4 * scale, handY + 9.5 * scale, 2.6 * scale, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
