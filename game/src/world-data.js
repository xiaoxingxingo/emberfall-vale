// Emberfall Vale — the authored map: landmarks, roads, towns, quests, people.
// Everything spatial that a designer placed by hand lives here; terrain.js
// derives biomes and scatter from these anchors, and route.js walks the road
// network to draw the player's guide line.

export const WORLD = { width: 4200, height: 4200 };

export const PLAYER_START = { x: 1010, y: 2820 };
export const CART_START = { x: 1090, y: 2890, angle: 0.5 };
export const BOAT_START = { x: 1290, y: 3990, angle: -0.4 };

// kind drives the bespoke landmark painter in render-world.js.
export const LANDMARKS = [
  { id: 'village', name: 'Emberfall Village', kind: 'windmill-village', x: 950, y: 2750 },
  { id: 'harbor', name: 'Lantern Harbor', kind: 'harbor', x: 1150, y: 3680 },
  { id: 'lighthouse', name: 'Gullwing Lighthouse', kind: 'lighthouse', x: 560, y: 3790 },
  { id: 'castle', name: 'Thornkeep Castle', kind: 'castle', x: 3380, y: 760 },
  { id: 'peak', name: 'Frostspire Peak', kind: 'snow-peak', x: 820, y: 640 },
  { id: 'waterfall', name: 'Mothwing Falls', kind: 'waterfall', x: 1640, y: 1470 },
  { id: 'lake', name: 'Mirrorlake', kind: 'lake-label', x: 1810, y: 2290 },
  { id: 'shrine', name: 'Isle Shrine', kind: 'shrine', x: 2150, y: 2100 },
  { id: 'bridge', name: 'Ember Bridge', kind: 'bridge', x: 2280, y: 3150 },
  { id: 'ruins', name: 'Thornwood Ruins', kind: 'forest-ruins', x: 2820, y: 1320 },
  { id: 'volcano', name: 'Ember Peak', kind: 'volcano', x: 3680, y: 2620 },
  { id: 'desert-ruins', name: 'Sunken Court', kind: 'desert-ruins', x: 3480, y: 3450 },
  { id: 'oasis', name: 'Palmshade Oasis', kind: 'oasis', x: 3180, y: 3640 },
];

// Beacon braziers the lantern run relights, one per corner of the vale.
export const BEACONS = [
  { id: 'beacon-village', name: 'Village Beacon', x: 1030, y: 2660 },
  { id: 'beacon-lighthouse', name: 'Lighthouse Beacon', x: 640, y: 3870 },
  { id: 'beacon-castle', name: 'Thornkeep Beacon', x: 3300, y: 880 },
  { id: 'beacon-peak', name: 'Frostspire Beacon', x: 820, y: 850 },
  { id: 'beacon-court', name: 'Sunken Court Beacon', x: 3410, y: 3360 },
  { id: 'beacon-volcano', name: 'Ember Peak Beacon', x: 3680, y: 2780 },
];

// The road network: polylines of waypoints. Roads are painted sandy, carts
// roll faster on them, and the route guide follows them (route.js).
export const ROADS = [
  // Village down to the harbor and along the coast to the lighthouse.
  [[950, 2750], [1010, 3060], [1080, 3380], [1150, 3650], [920, 3760], [640, 3800]],
  // Village east across Ember Bridge to the Sunken Court.
  [[950, 2750], [1420, 2920], [1880, 3070], [2280, 3150], [2720, 3220], [3120, 3340], [3460, 3440]],
  // Village north to the Frostspire foothills.
  [[950, 2750], [900, 2260], [850, 1780], [830, 1320], [820, 920]],
  // Village around Mirrorlake's north shore to Thornkeep Castle.
  [[950, 2750], [1240, 2300], [1580, 1900], [1960, 1640], [2420, 1420], [2880, 1150], [3380, 830]],
  // Castle south through the Thornwood Ruins and past Ember Peak.
  [[3380, 830], [3060, 1120], [2840, 1330], [3060, 1780], [3400, 2220], [3660, 2700], [3600, 3120], [3480, 3440]],
  // Harbor shortcut up to Ember Bridge.
  [[1150, 3650], [1580, 3430], [1980, 3260], [2280, 3150]],
  // The high north road, castle to Frostspire.
  [[3380, 760], [2720, 600], [1980, 640], [1320, 700], [900, 800]],
  // Oasis spur off the desert road.
  [[3120, 3340], [3160, 3520], [3180, 3620]],
];

// Houses and town buildings: x/y is the centre, w/d the footprint in world
// units, roof the roof colour. They collide and cast shadows.
export const BUILDINGS = [
  // Emberfall Village
  { x: 860, y: 2680, w: 96, d: 76, roof: '#b5542f', wall: '#f2e2c4' },
  { x: 1040, y: 2720, w: 84, d: 68, roof: '#8a4b6d', wall: '#f6e8ce' },
  { x: 880, y: 2860, w: 88, d: 70, roof: '#3f7d6b', wall: '#efe0c0' },
  { x: 968, y: 2972, w: 78, d: 64, roof: '#c07a2e', wall: '#f8ecd2' },
  { x: 760, y: 2780, w: 72, d: 60, roof: '#7a5aa0', wall: '#f2e2c4' },
  { x: 1140, y: 2790, w: 70, d: 58, roof: '#b5542f', wall: '#f6e8ce' },
  // Lantern Harbor
  { x: 1040, y: 3600, w: 92, d: 72, roof: '#2e6f8e', wall: '#f4e7cb' },
  { x: 1240, y: 3620, w: 84, d: 66, roof: '#b5542f', wall: '#f8ecd2' },
  { x: 980, y: 3730, w: 76, d: 60, roof: '#c07a2e', wall: '#efe0c0' },
  { x: 1320, y: 3740, w: 80, d: 62, roof: '#3f7d6b', wall: '#f2e2c4' },
  // Thornkeep hamlet under the castle walls
  { x: 3240, y: 940, w: 84, d: 66, roof: '#5d4a7a', wall: '#e9dfc9' },
  { x: 3520, y: 930, w: 78, d: 62, roof: '#8a4b6d', wall: '#f2e2c4' },
  // Desert caravanserai by the oasis
  { x: 3080, y: 3560, w: 88, d: 68, roof: '#c98f3d', wall: '#f6e3bd' },
  // Peak hermit's hut
  { x: 960, y: 960, w: 66, d: 54, roof: '#6d4c33', wall: '#e8dcc2' },
];

// Villagers who wander near home and greet the lantern runner.
export const NPCS = [
  { name: 'Mara', home: [950, 2800], color: '#d95f43', line: 'The dusk festival needs every beacon lit!' },
  { name: 'Finn', home: [1150, 3700], color: '#2e6f8e', line: 'Take my boat if the road feels long.' },
  { name: 'Wren', home: [620, 3850], color: '#e8b13c', line: 'Gulls saw your lantern from the point.' },
  { name: 'Warden Ivo', home: [3340, 900], color: '#5d4a7a', line: 'Thornkeep stands watch over the vale.' },
  { name: 'Hermit Sella', home: [900, 900], color: '#7fb3c8', line: 'Ember shards sing near the Sunken Court.' },
  { name: 'Scholar Tam', home: [3460, 3400], color: '#c98f3d', line: 'The court was a harbour once, imagine that.' },
  { name: 'Pip', home: [1000, 2900], color: '#3f7d6b', line: 'Your sail-cart is faster on the road!' },
  { name: 'Noor', home: [3160, 3600], color: '#b5542f', line: 'Rest at the oasis, runner.' },
];

// Ember shards: glowing collectibles scattered off the beaten path. Each one
// restores energy; the Sunken Court errand asks for three of them.
export const SHARDS = [
  [700, 2400], [1300, 2050], [1750, 2550], [2150, 2230], [2550, 1900],
  [3000, 900], [2620, 1550], [1200, 1200], [620, 1500], [1500, 800],
  [3300, 2900], [3750, 3250], [3250, 3800], [2900, 3650], [2400, 3550],
  [1650, 3300], [800, 3350], [420, 3550], [2050, 1150], [3550, 1650],
  [1050, 1750], [2850, 2500], [1900, 2850], [3900, 900],
];

// The lantern run: a seven-errand chain that crosses every biome. Completing
// an errand pays coins, restores energy and buys daylight before dusk.
export const QUESTS = [
  {
    id: 'lantern-oil',
    title: 'Lantern Oil for the Harbor',
    giver: 'Mara of Emberfall Village',
    text: 'Carry a cask of lantern oil south to Finn at Lantern Harbor.',
    target: { x: 1150, y: 3680, label: 'Lantern Harbor' },
    reward: 40, daylight: 45,
  },
  {
    id: 'light-the-point',
    title: 'Light the Point',
    giver: 'Finn the harbourmaster',
    text: 'Take the lit ember west along the coast and relight Gullwing Lighthouse.',
    target: { x: 600, y: 3820, label: 'Gullwing Lighthouse' },
    reward: 50, daylight: 45, beacon: 'beacon-lighthouse',
  },
  {
    id: 'tide-chart',
    title: 'A Tide Chart for Thornkeep',
    giver: 'Wren, lighthouse keeper',
    text: 'Cross the vale to Thornkeep Castle. The sail-cart or the boat will speed you.',
    target: { x: 3360, y: 870, label: 'Thornkeep Castle' },
    reward: 70, daylight: 60, beacon: 'beacon-castle',
  },
  {
    id: 'frostspire-beacon',
    title: 'The Frostspire Beacon',
    giver: 'Warden Ivo',
    text: 'Climb the north road and relight the beacon under Frostspire Peak.',
    target: { x: 820, y: 850, label: 'Frostspire Beacon' },
    reward: 80, daylight: 60, beacon: 'beacon-peak',
  },
  {
    id: 'shards-of-the-court',
    title: 'Shards of the Sunken Court',
    giver: 'Hermit Sella',
    text: 'Gather 3 ember shards on your way south, then meet Scholar Tam at the Sunken Court.',
    target: { x: 3460, y: 3400, label: 'Sunken Court' },
    reward: 90, daylight: 60, needShards: 3, beacon: 'beacon-court',
  },
  {
    id: 'ember-peak-flame',
    title: 'Flame for Ember Peak',
    giver: 'Scholar Tam',
    text: 'Carry the court flame north and wake the Ember Peak beacon.',
    target: { x: 3680, y: 2780, label: 'Ember Peak Beacon' },
    reward: 100, daylight: 45, beacon: 'beacon-volcano',
  },
  {
    id: 'dusk-festival',
    title: 'Home for the Dusk Festival',
    giver: 'The whole vale',
    text: 'Race home to Emberfall Village and light the last beacon before dark.',
    target: { x: 1030, y: 2660, label: 'Emberfall Village' },
    reward: 150, daylight: 0, beacon: 'beacon-village',
  },
];

export function landmarkById(id) {
  return LANDMARKS.find((mark) => mark.id === id) || null;
}

export function beaconById(id) {
  return BEACONS.find((beacon) => beacon.id === id) || null;
}
