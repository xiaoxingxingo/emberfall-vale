// Emberfall Vale — the lantern run itself: which errand is active, whether
// its target has been reached (and its shard toll paid), and what completing
// it grants. The route guide is refreshed here too, so the dashed line, the
// minimap and the HUD distance always agree.

import { QUESTS, SHARDS, beaconById } from './world-data.js';
import { distance } from './terrain.js';
import { findRoute, routeLength } from './route.js';

export function currentQuest(state) {
  return state.questIndex < QUESTS.length ? QUESTS[state.questIndex] : null;
}

export function shardsStillNeeded(state) {
  const quest = currentQuest(state);
  if (!quest || !quest.needShards) return 0;
  return Math.max(0, quest.needShards - (state.player.shards - state.questShardBase));
}

export function questTargetDistance(state) {
  const quest = currentQuest(state);
  if (!quest) return 0;
  return distance(state.player.x, state.player.y, quest.target.x, quest.target.y);
}

// Recompute the road-following guide when the errand changes or the runner
// has strayed far from where the line was drawn.
export function refreshRoute(state, force) {
  const quest = currentQuest(state);
  if (!quest) {
    state.route = [];
    state.routeDistance = 0;
    return;
  }
  const anchor = state.routeAnchor;
  const strayed = !anchor || distance(state.player.x, state.player.y, anchor.x, anchor.y) > 260;
  if (!force && !strayed && state.routeQuestId === quest.id) return;
  state.route = findRoute(state.player.x, state.player.y, quest.target.x, quest.target.y);
  state.routeDistance = routeLength(state.route);
  state.routeAnchor = { x: state.player.x, y: state.player.y };
  state.routeQuestId = quest.id;
}

function completeQuest(state, quest) {
  const player = state.player;
  player.coins += quest.reward;
  player.energy = Math.min(100, player.energy + 45);
  state.duskSeconds += quest.daylight;
  state.completedQuests.push(quest.id);
  if (quest.beacon) {
    state.beaconsLit.add(quest.beacon);
    const beacon = beaconById(quest.beacon);
    state.spawnEmbers(beacon.x, beacon.y, 42);
    state.audio.beaconLit();
  } else {
    state.audio.questDone();
  }
  state.spawnEmbers(player.x, player.y - 30, 26);
  state.questIndex += 1;
  state.questShardBase = player.shards;
  const next = currentQuest(state);
  if (next) {
    state.showToast(`Errand done: ${quest.title} (+${quest.reward} coins). Next: ${next.title}.`);
    refreshRoute(state, true);
  } else {
    state.mode = 'win';
    state.audio.festival();
  }
}

// Called every frame while playing: shard pickups, then errand arrival.
export function updateQuests(state) {
  const player = state.player;
  SHARDS.forEach(([x, y], index) => {
    if (state.collectedShards.has(index)) return;
    if (distance(player.x, player.y, x, y) < 58) {
      state.collectedShards.add(index);
      player.shards += 1;
      player.energy = Math.min(100, player.energy + 30);
      state.spawnEmbers(x, y - 16, 18);
      state.audio.shard();
      const needed = shardsStillNeeded(state);
      state.showToast(needed > 0
        ? `Ember shard gathered (${player.shards} carried, ${needed} more for the court).`
        : `Ember shard gathered — energy restored (${player.shards} carried).`);
    }
  });

  const quest = currentQuest(state);
  if (!quest) return;
  refreshRoute(state, false);
  const arrived = questTargetDistance(state) < 105;
  if (arrived && shardsStillNeeded(state) === 0) {
    completeQuest(state, quest);
  } else if (arrived && !state.shardHintShown) {
    state.shardHintShown = true;
    state.showToast(`Scholar Tam shakes his head: ${shardsStillNeeded(state)} more ember shards first.`);
  }
  if (!arrived) state.shardHintShown = false;
}
