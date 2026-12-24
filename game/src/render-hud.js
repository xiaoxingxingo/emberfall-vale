// Emberfall Vale — the frame around the valley: errand panel, dusk clock,
// energy and purse, controls ribbon, toasts, and the title / pause /
// festival / nightfall overlays. Panels are ink-blue with cream type and
// amber accents, sized to stay legible when the screenshot is shrunk.

import { QUESTS, BEACONS } from './world-data.js';
import { currentQuest, shardsStillNeeded, questTargetDistance } from './quests.js';
import { drawMinimap } from './minimap.js';

function panel(ctx, x, y, width, height, radius) {
  ctx.save();
  ctx.fillStyle = 'rgba(19, 30, 52, 0.88)';
  ctx.strokeStyle = 'rgba(246, 234, 208, 0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius || 12);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = trial;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawQuestPanel(ctx, state) {
  const quest = currentQuest(state);
  const width = 372;
  ctx.save();
  ctx.font = '600 15px Georgia, serif';
  const bodyLines = quest ? wrapText(ctx, quest.text, width - 36) : [];
  const shardLine = quest && shardsStillNeeded(state) > 0;
  const height = quest ? 118 + bodyLines.length * 21 + (shardLine ? 24 : 0) : 96;
  panel(ctx, 18, 18, width, height);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  ctx.fillStyle = '#ffb13c';
  ctx.font = '700 13px Georgia, serif';
  ctx.fillText(quest ? `LANTERN RUN · ERRAND ${state.questIndex + 1} OF ${QUESTS.length}` : 'LANTERN RUN · COMPLETE', 36, 44);

  if (!quest) {
    ctx.fillStyle = '#f8efdb';
    ctx.font = '700 21px Georgia, serif';
    ctx.fillText('Every beacon burns bright.', 36, 76);
    ctx.restore();
    return;
  }
  ctx.fillStyle = '#f8efdb';
  ctx.font = '700 23px Georgia, serif';
  ctx.fillText(quest.title, 36, 74);
  ctx.fillStyle = '#cfe0ee';
  ctx.font = 'italic 600 14px Georgia, serif';
  ctx.fillText(`from ${quest.giver}`, 36, 96);
  ctx.fillStyle = '#f2e8d2';
  ctx.font = '600 15.5px Georgia, serif';
  bodyLines.forEach((line, i) => ctx.fillText(line, 36, 122 + i * 21));

  const metres = Math.round(questTargetDistance(state) / 10);
  const roadMetres = Math.round(state.routeDistance / 10);
  const needed = shardsStillNeeded(state);
  const footerY = 122 + bodyLines.length * 21 + 8;
  ctx.fillStyle = '#ffb13c';
  ctx.font = '700 16px Georgia, serif';
  ctx.fillText(`➤ ${quest.target.label} · ${metres} m away · ${roadMetres} m by road`, 36, footerY);
  if (needed > 0) {
    ctx.fillStyle = '#ffd98a';
    ctx.fillText(`◆ ${needed} more ember ${needed === 1 ? 'shard' : 'shards'} needed for Scholar Tam`, 36, footerY + 24);
  }
  ctx.restore();
}

function drawStatusCluster(ctx, state, viewWidth) {
  // Under the minimap: dusk clock, purse, shards, beacons.
  const x = viewWidth - 238;
  const y = 318;
  panel(ctx, x, y, 220, 104);
  ctx.save();
  ctx.textAlign = 'left';
  const minutes = Math.max(0, Math.floor(state.duskSeconds / 60));
  const seconds = Math.max(0, Math.floor(state.duskSeconds % 60));
  ctx.fillStyle = state.duskSeconds < 75 ? '#ff8a6b' : '#ffd98a';
  ctx.font = '700 19px Georgia, serif';
  ctx.fillText(`☀ Dusk in ${minutes}:${String(seconds).padStart(2, '0')}`, x + 16, y + 32);
  ctx.fillStyle = '#f2e8d2';
  ctx.font = '600 16px Georgia, serif';
  ctx.fillText(`◉ ${state.player.coins} coins    ◆ ${state.player.shards} shards`, x + 16, y + 60);
  const lit = BEACONS.filter((beacon) => state.beaconsLit.has(beacon.id)).length;
  ctx.fillText(`♨ Beacons lit ${lit} / ${BEACONS.length}`, x + 16, y + 86);
  ctx.restore();
}

function drawBottomRibbon(ctx, state, viewWidth, viewHeight) {
  const height = 46;
  const y = viewHeight - height - 14;
  panel(ctx, 18, y, viewWidth - 36, height);
  ctx.save();
  ctx.textBaseline = 'middle';
  // Travel mode badge.
  const mode = state.riding === 'cart' ? '⛵ SAIL-CART' : state.riding === 'boat' ? '⛵ BOAT' : '🥾 ON FOOT';
  ctx.fillStyle = '#ffb13c';
  ctx.font = '700 16px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(mode, 36, y + height / 2);
  const modeWidth = ctx.measureText(mode).width;

  // Energy bar.
  const barX = 56 + modeWidth;
  const barW = 170;
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.roundRect(barX, y + 15, barW, 16, 8);
  ctx.fill();
  const energy = Math.max(0, Math.min(100, state.player.energy));
  ctx.fillStyle = energy < 25 ? '#e4572e' : '#7fc95e';
  if (energy > 2) {
    ctx.beginPath();
    ctx.roundRect(barX + 2, y + 17, (barW - 4) * (energy / 100), 12, 6);
    ctx.fill();
  }
  ctx.fillStyle = '#f2e8d2';
  ctx.font = '600 13px Georgia, serif';
  ctx.fillText('energy', barX + barW + 10, y + height / 2);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#dfe9f2';
  ctx.font = '600 15px Georgia, serif';
  const speed = state.riding ? Math.round((state.vehicles[state.riding].speed || 0) / 10) : 0;
  const speedNote = state.riding ? `speed ${speed} m/s · ` : '';
  ctx.fillText(
    `${speedNote}WASD / arrows move · Shift hurry · E board · click waypoint · wheel zoom · M map · P pause`,
    viewWidth - 36,
    y + height / 2,
  );
  ctx.restore();
}

function drawToast(ctx, state, viewWidth, viewHeight) {
  if (!state.toast || state.animT > state.toast.until) return;
  ctx.save();
  ctx.font = '700 17px Georgia, serif';
  const width = Math.min(viewWidth - 120, ctx.measureText(state.toast.text).width + 44);
  const x = (viewWidth - width) / 2;
  const y = viewHeight - 128;
  panel(ctx, x, y, width, 44, 22);
  ctx.fillStyle = '#f8efdb';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(state.toast.text, viewWidth / 2, y + 23, width - 30);
  ctx.restore();
}

export function drawHud(ctx, state, viewWidth, viewHeight) {
  drawQuestPanel(ctx, state);
  drawMinimap(ctx, state, viewWidth);
  drawStatusCluster(ctx, state, viewWidth);
  drawBottomRibbon(ctx, state, viewWidth, viewHeight);
  drawToast(ctx, state, viewWidth, viewHeight);
}

function centreCard(ctx, viewWidth, viewHeight, width, height) {
  ctx.save();
  ctx.fillStyle = 'rgba(11, 18, 36, 0.55)';
  ctx.fillRect(0, 0, viewWidth, viewHeight);
  const x = (viewWidth - width) / 2;
  const y = (viewHeight - height) / 2;
  panel(ctx, x, y, width, height, 18);
  ctx.restore();
  return { x, y, width, height };
}

export function drawTitleScreen(ctx, state, viewWidth, viewHeight) {
  const card = centreCard(ctx, viewWidth, viewHeight, 680, 470);
  ctx.save();
  ctx.textAlign = 'center';
  const cx = viewWidth / 2;
  ctx.fillStyle = '#ffb13c';
  ctx.font = '700 15px Georgia, serif';
  ctx.fillText('A N   O P E N - W O R L D   L A N T E R N   R U N', cx, card.y + 52);
  ctx.fillStyle = '#f8efdb';
  ctx.font = '700 58px Georgia, serif';
  ctx.fillText('Emberfall Vale', cx, card.y + 116);
  ctx.fillStyle = '#cfe0ee';
  ctx.font = 'italic 600 18px Georgia, serif';
  ctx.fillText('One valley, seven errands, six beacons — light them all before dusk.', cx, card.y + 152);

  ctx.fillStyle = '#f2e8d2';
  ctx.font = '600 17px Georgia, serif';
  const lines = [
    'Cross meadow, pinewood, snowfield and dunes on foot,',
    'by sail-cart along the roads, or by boat over Mirrorlake.',
    'Follow the amber route, gather ember shards, and bring',
    'the flame home for the dusk festival.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, cx, card.y + 196 + i * 26));

  ctx.fillStyle = '#ffd98a';
  ctx.font = '700 16px Georgia, serif';
  ctx.fillText('WASD / arrows — move      Shift — hurry      E — board cart or boat', cx, card.y + 330);
  ctx.fillText('Click — set waypoint      Wheel — zoom      M — map      P — pause', cx, card.y + 358);

  const pulse = 0.72 + Math.sin(state.animT * 3.4) * 0.28;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffb13c';
  ctx.font = '700 24px Georgia, serif';
  ctx.fillText('Press Enter or click to begin the run', cx, card.y + 420);
  ctx.globalAlpha = 1;
  ctx.restore();
}

export function drawPauseScreen(ctx, viewWidth, viewHeight) {
  const card = centreCard(ctx, viewWidth, viewHeight, 460, 250);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8efdb';
  ctx.font = '700 40px Georgia, serif';
  ctx.fillText('Paused', viewWidth / 2, card.y + 78);
  ctx.fillStyle = '#cfe0ee';
  ctx.font = '600 17px Georgia, serif';
  ctx.fillText('The lantern waits. Dusk does too, just this once.', viewWidth / 2, card.y + 120);
  ctx.fillStyle = '#ffd98a';
  ctx.font = '700 17px Georgia, serif';
  ctx.fillText('P or Esc to continue · R to restart the run', viewWidth / 2, card.y + 176);
  ctx.restore();
}

export function drawFestivalScreen(ctx, state, viewWidth, viewHeight) {
  const card = centreCard(ctx, viewWidth, viewHeight, 640, 400);
  ctx.save();
  ctx.textAlign = 'center';
  const cx = viewWidth / 2;
  ctx.fillStyle = '#ffb13c';
  ctx.font = '700 15px Georgia, serif';
  ctx.fillText('T H E   D U S K   F E S T I V A L', cx, card.y + 56);
  ctx.fillStyle = '#f8efdb';
  ctx.font = '700 44px Georgia, serif';
  ctx.fillText('Every beacon is lit!', cx, card.y + 112);
  ctx.fillStyle = '#f2e8d2';
  ctx.font = '600 18px Georgia, serif';
  const lines = [
    'From Gullwing Lighthouse to Frostspire Peak, the vale',
    'glows amber against the dark — and Emberfall Village',
    'dances until the stars come out.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, cx, card.y + 158 + i * 28));
  ctx.fillStyle = '#ffd98a';
  ctx.font = '700 19px Georgia, serif';
  ctx.fillText(
    `◉ ${state.player.coins} coins · ◆ ${state.player.shards} shards · finished with ${Math.max(0, Math.round(state.duskSeconds))}s of daylight to spare`,
    cx,
    card.y + 276,
  );
  ctx.fillStyle = '#ffb13c';
  ctx.font = '700 20px Georgia, serif';
  ctx.fillText('Press R to run the vale again', cx, card.y + 338);
  ctx.restore();
}

export function drawNightfallScreen(ctx, viewWidth, viewHeight) {
  const card = centreCard(ctx, viewWidth, viewHeight, 600, 330);
  ctx.save();
  ctx.textAlign = 'center';
  const cx = viewWidth / 2;
  ctx.fillStyle = '#aebfe0';
  ctx.font = '700 15px Georgia, serif';
  ctx.fillText('N I G H T F A L L', cx, card.y + 56);
  ctx.fillStyle = '#f8efdb';
  ctx.font = '700 42px Georgia, serif';
  ctx.fillText('Dusk caught the run', cx, card.y + 112);
  ctx.fillStyle = '#f2e8d2';
  ctx.font = '600 18px Georgia, serif';
  const lines = [
    'The unlit beacons wait for tomorrow. Roads are faster',
    'than meadows, the cart loves a tailwind, and the boat',
    'cuts Mirrorlake clean in half.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, cx, card.y + 160 + i * 28));
  ctx.fillStyle = '#ffb13c';
  ctx.font = '700 20px Georgia, serif';
  ctx.fillText('Press R to try again at dawn', cx, card.y + 278);
  ctx.restore();
}
