// Emberfall Vale — staged screenshot scenes. A ?shot= query places the
// runner, camera, errand and daylight at a composed moment of real play
// (same renderer, same HUD, no overlays), so the four dossier screenshots
// show the valley the way a player meets it: the hero vista, the full map,
// the sail-cart at speed, and a beacon lit on the snowfield at dusk.

import { refreshRoute } from './quests.js';

const SCENES = {
  // Hero vista: runner beside her sail-cart on the meadow road west of
  // Mirrorlake, village and windmill behind, lake and bridge ahead, the
  // amber route winding north toward Thornkeep Castle.
  cover(state) {
    state.questIndex = 2; // A Tide Chart for Thornkeep
    state.beaconsLit = new Set(['beacon-lighthouse']);
    state.player.x = 1472;
    state.player.y = 2724;
    state.player.facing = -1;
    state.player.coins = 90;
    state.player.shards = 2;
    state.player.energy = 86;
    state.vehicles.cart.x = 1445;
    state.vehicles.cart.y = 2615;
    state.vehicles.cart.angle = -0.5;
    state.vehicles.cart.sail = 0.55;
    state.camera.x = 1600;
    state.camera.y = 2400;
    state.camera.zoom = 0.63;
    state.duskSeconds = 352;
  },
  // The whole valley at once: full map open over the lake shore, every
  // landmark named, the road route to the castle drawn in amber.
  map(state) {
    state.questIndex = 2;
    state.beaconsLit = new Set(['beacon-lighthouse']);
    state.player.x = 1760;
    state.player.y = 1810;
    state.player.facing = 1;
    state.player.coins = 90;
    state.player.shards = 3;
    state.vehicles.cart.x = 1860;
    state.vehicles.cart.y = 1860;
    state.vehicles.cart.angle = -0.35;
    state.camera.x = 1900;
    state.camera.y = 1900;
    state.camera.zoom = 0.85;
    state.duskSeconds = 330;
    state.mapOpen = true;
  },
  // At speed on Ember Bridge, sail bellied, river below, desert road and
  // the Sunken Court errand ahead.
  vehicle(state) {
    state.questIndex = 4; // Shards of the Sunken Court
    state.beaconsLit = new Set(['beacon-lighthouse', 'beacon-castle', 'beacon-peak']);
    state.player.shards = 6;
    state.questShardBase = 3;
    state.player.coins = 260;
    state.player.energy = 92;
    state.riding = 'cart';
    state.vehicles.cart.x = 2240;
    state.vehicles.cart.y = 3146;
    state.vehicles.cart.angle = 0.04;
    state.vehicles.cart.sail = 0.95;
    state.vehicles.cart.speed = 430;
    state.player.x = state.vehicles.cart.x;
    state.player.y = state.vehicles.cart.y;
    state.player.facing = 1;
    state.camera.x = 2380;
    state.camera.y = 3080;
    state.camera.zoom = 0.92;
    state.duskSeconds = 268;
  },
  // Dusk on the Frostspire snowfield: beacon flame lit, runner on foot
  // with her lantern, pines and the hermit's hut below the peak.
  discovery(state) {
    state.questIndex = 4;
    state.beaconsLit = new Set(['beacon-lighthouse', 'beacon-castle', 'beacon-peak']);
    state.player.x = 905;
    state.player.y = 955;
    state.player.facing = -1;
    state.player.coins = 260;
    state.player.shards = 5;
    state.questShardBase = 3;
    state.player.energy = 74;
    state.vehicles.cart.x = 1010;
    state.vehicles.cart.y = 1030;
    state.vehicles.cart.angle = 2.6;
    state.camera.x = 880;
    state.camera.y = 900;
    state.camera.zoom = 0.88;
    state.duskSeconds = 118;
  },
};

export function applyShotScene(state, name) {
  const scene = SCENES[name];
  if (!scene) return false;
  state.shot = name;
  state.mode = 'play';
  scene(state);
  state.duskFraction = Math.max(0, Math.min(1, 1 - state.duskSeconds / state.duskTotal));
  refreshRoute(state, true);
  return true;
}

export function shotNameFromQuery(search) {
  const params = new URLSearchParams(search);
  return params.get('shot');
}
