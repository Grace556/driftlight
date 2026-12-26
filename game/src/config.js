// Every tuning number, terrain code and colour in one place. The world is a grid of 32 px
// tiles, the screen a fixed 1280x720 logical area that the renderer scales to the window.

export const VIEW = { width: 1280, height: 720 };
export const TILE = 32;
export const WORLD = { cols: 192, rows: 144 };
export const STEP = 1 / 60;

/** Terrain codes stored in the world's Uint8Array grid. */
export const T = {
  DEEP: 0,
  SEA: 1,
  SAND: 2,
  GRASS: 3,
  MEADOW: 4,
  FOREST: 5,
  HILL: 6,
  PEAK: 7,
  ROAD: 8,
  BRICK: 9,
  BRIDGE: 10,
  DOCK: 11,
};

/** What each terrain is like to stand on and to look at. */
export const TERRAIN = [
  { key: 'deep', color: '#14384f', foot: 0, car: 0, boat: 1, map: '#14384f' },
  { key: 'sea', color: '#2a6d86', foot: 0, car: 0, boat: 1, map: '#2a6d86' },
  { key: 'sand', color: '#e6cf97', foot: 0.86, car: 0.72, boat: 0, map: '#e6cf97' },
  { key: 'grass', color: '#7fb25a', foot: 1, car: 0.82, boat: 0, map: '#7fb25a' },
  { key: 'meadow', color: '#5e9a4d', foot: 1, car: 0.78, boat: 0, map: '#5e9a4d' },
  { key: 'forest', color: '#3d7844', foot: 0.92, car: 0.55, boat: 0, map: '#3d7844' },
  { key: 'hill', color: '#8e9a70', foot: 0.8, car: 0.5, boat: 0, map: '#8e9a70' },
  { key: 'peak', color: '#d8dde2', foot: 0.7, car: 0.36, boat: 0, map: '#d8dde2' },
  { key: 'road', color: '#7fb25a', foot: 1, car: 1, boat: 0, map: '#d9b77e' },
  { key: 'brick', color: '#cdbba3', foot: 1, car: 1, boat: 0, map: '#cdbba3' },
  { key: 'bridge', color: '#2a6d86', foot: 1, car: 1, boat: 0, map: '#b98a55' },
  { key: 'dock', color: '#2a6d86', foot: 1, car: 0, boat: 0, map: '#b98a55' },
];

/** The island's default seed: the same seed always builds the same coast, roads and sites. */
export const DEFAULT_SEED = 20261226;

export const PALETTE = {
  ink: '#12202b',
  paper: '#f6edd8',
  gold: '#f2c14e',
  goldDeep: '#b9862b',
  sea: '#14384f',
  road: '#d9b77e',
  roadEdge: '#9c7b47',
  bridge: '#9b6b3f',
  bridgeDark: '#6d4726',
  dock: '#a97b4b',
  text: '#f8f1e0',
  muted: '#b9c4c9',
  panel: 'rgba(13, 26, 36, 0.84)',
  panelLine: 'rgba(242, 193, 78, 0.45)',
  accent: '#ffb54a',
  good: '#8fe08a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
export const SERIF = 'Georgia, "Times New Roman", serif';

/** Walking, sprinting and the two vehicles. Speeds are pixels per second. */
export const FOOT = {
  speed: 190,
  sprint: 285,
  radius: 11,
  stepSeconds: 0.26,
};

export const CAR = {
  accel: 420,
  brake: 620,
  max: 470,
  reverse: 150,
  drag: 0.6,
  turn: 2.5,
  radius: 22,
};

export const BOAT = {
  accel: 300,
  max: 290,
  reverse: 90,
  drag: 1.1,
  turn: 1.7,
  radius: 22,
};

/** Interaction distance (pixels) for talking, picking things up and boarding. */
export const REACH = 78;

/** A full day lasts this many real seconds; the world starts at the golden hour. */
export const DAY = { seconds: 720, start: 0.70 };

/** Where the landmarks stand, in tiles, before the generator snaps them onto good ground. */
export const SITE_PLAN = [
  { id: 'harbor', name: "Harbor's Rest", kind: 'town', x: 62, y: 96, blurb: 'A fishing town on the southern shore.' },
  { id: 'windmill', name: 'Old Windmill', kind: 'windmill', x: 76, y: 62, blurb: 'Its sails still turn over the corn rows.' },
  { id: 'stones', name: 'The Standing Stones', kind: 'stones', x: 128, y: 42, blurb: 'Nine stones older than any map.' },
  { id: 'observatory', name: 'Hilltop Observatory', kind: 'observatory', x: 142, y: 86, blurb: 'A copper dome watching the eastern sea.' },
  { id: 'lighthouse', name: 'Beacon Point Light', kind: 'lighthouse', x: 84, y: 30, blurb: 'The great lamp that guides the fleet home.' },
  { id: 'arch', name: 'The Sea Arch', kind: 'arch', x: 34, y: 58, blurb: 'Wind-carved rock standing in the surf.' },
  { id: 'grove', name: 'Whispering Grove', kind: 'grove', x: 112, y: 116, blurb: 'Old pines that hush the wind.' },
  { id: 'islet', name: 'Gull Rock', kind: 'islet', x: 30, y: 122, blurb: 'A lonely rock out past the harbor mouth.' },
];

/** The road loop, in the order the roads are laid. */
export const ROAD_CHAIN = ['harbor', 'windmill', 'stones', 'observatory', 'lighthouse', 'arch', 'harbor'];
