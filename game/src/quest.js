// The Tide Trail: what the island asks of you, what Keeper Mira says at each stage, and what
// each landmark does when you reach it. Pure text and small state changes; main.js applies them.

export const KEEPER_NAME = 'Keeper Mira';

/** Steps of the trail, in the order the Keeper gives them. `target` is the site id to reach. */
export const STEPS = [
  {
    id: 'keeper', title: 'Meet Keeper Mira', target: 'harbor',
    hint: 'Find Keeper Mira by the fountain on the plaza in Harbor\'s Rest.',
  },
  {
    id: 'windmill', title: 'Wake the Windmill', target: 'windmill',
    hint: 'Take the north road out of town to the Old Windmill and free its sails.',
  },
  {
    id: 'stones', title: 'The Nine Sisters', target: 'stones',
    hint: 'Follow the road east to the Standing Stones and stand inside the ring.',
  },
  {
    id: 'observatory', title: 'Open Starwatch', target: 'observatory',
    hint: 'Climb to the Hilltop Observatory above the eastern coast and open the shutter.',
  },
  {
    id: 'lighthouse', title: 'Relight Beacon Point', target: 'lighthouse',
    hint: 'Carry the Starwatch light north to Beacon Point Light and set it in the lamp.',
  },
  {
    id: 'grove', title: 'The Whispering Grove', target: 'grove',
    hint: 'The grove has woken. Follow the path south-east of town to what it keeps.',
  },
  {
    id: 'islet', title: 'Gull Rock', target: 'islet',
    hint: 'Board the boat at the harbor dock, row out to Gull Rock and open the chest with the shard.',
  },
  {
    id: 'done', title: 'Driftlight Isle, whole again', target: null,
    hint: 'Wander as you please. The roads, the sea and the light are yours.',
  },
];

/** What Keeper Mira says, one entry per step. */
const KEEPER = [
  [
    'You must be the new arrival. Welcome to Harbor\'s Rest — I\'m Mira, keeper of this harbor.',
    'The great light on Beacon Point has been dark for a season, and without it the island gets restless. Strange things wake up when nobody is watching the sea.',
    'Start with the Old Windmill up the north road. Wake its sails, and the lift-house tells us what weather is coming.',
  ],
  [
    'Listen — the sails are turning again! I can hear them from here.',
    'Next, the Standing Stones. Nine sisters on the high ground to the east, older than any map. Follow the road and stand inside their ring.',
  ],
  [
    'The sisters are humming. I felt it in the cobbles under my feet.',
    'Now the sky. The Hilltop Observatory watches the eastern sea. Open its shutter and see what the storm has been hiding.',
  ],
  [
    'The observatory has a storm in its lens now, and a light to carry.',
    'Take it north to Beacon Point and set it under the great lamp. Climb the tower and relight her.',
  ],
  [
    'The light is back! Every boat off this coast will steer home by it tonight.',
    'And the Whispering Grove has woken with it — I can hear the pines from the plaza. Follow the old path south-east and bring back whatever the grove gives you.',
  ],
  [
    'That tide shard in your pack was the grove\'s last secret. It hums in time with the light.',
    'Gull Rock sits out in the bay past the harbor mouth. Take the boat from the dock — the chest on the rock only opens for the shard.',
  ],
  [
    'You did it. The light is lit, the grove is quiet, and the Driftlight is home in the hall.',
    'Rest a while. Walk the roads, sail the bay. You\'re one of ours now.',
  ],
];

export function keeperLines(step) {
  return KEEPER[Math.min(step, KEEPER.length - 1)];
}

/** Short line for an action that is not yet part of the trail — or already done. */
export const IDLE = {
  windmill: 'The four sails hang idle, held by an old iron brake.',
  stones: 'The Nine Sisters stand silent in the wind.',
  observatory: 'The shutter is shut tight beneath the copper dome.',
  lighthouse: 'The great lamp is dark and cold.',
  arch: 'Wind and surf sing through the stone arch.',
  grove: 'The old pines stand closed and quiet. Something here is still asleep.',
  islet: 'The chest is sealed. A shard-shaped hollow waits in the lid.',
};

/** What reaching the current target does, in words. `apply(game)` runs the state change. */
export const ACTIONS = {
  windmill: {
    prompt: 'Free the sails',
    lines: [
      'You pull the brake free. With a long creak the four sails of the Old Windmill catch the wind and begin to turn.',
      'From up here the whole north coast is spread out like a map — roads, harbor, and the sea beyond.',
    ],
    apply(game) {
      game.stages.windmill = 1;
    },
  },
  stones: {
    prompt: 'Stand in the ring',
    lines: [
      'You step into the ring. One by one the Nine Sisters begin to hum with the old tide-song, and runes wake along their faces.',
      'The hum gathers, rises through the soles of your boots, and settles into a warm pulse.',
    ],
    apply(game) {
      game.stages.stones = 1;
    },
  },
  observatory: {
    prompt: 'Open the shutter',
    lines: [
      'The shutter rolls open with a clank. In the great star lens, far out over the eastern sea, a storm is turning.',
      'The lens throws a cold blue light into your hands — the Starwatch light. It will hold for the walk north.',
    ],
    apply(game) {
      game.observatoryOn = true;
      game.hasLight = true;
    },
  },
  lighthouse: {
    prompt: 'Set the Starwatch light',
    lines: [
      'You climb the spiral stair and set the Starwatch light beneath the great lamp.',
      'With a flare that lights the whole point, Beacon Point burns again. The golden beam swings out across the water.',
    ],
    apply(game) {
      game.lighthouseOn = true;
      game.hasLight = false;
    },
  },
  grove: {
    prompt: 'Walk into the grove',
    lines: [
      'The old pines lean close and hush. On a mossy stone at the heart of the ring lies a shard of smooth sea-glass, humming in time with the light.',
      'You take the tide shard. It grows warm in your pack.',
    ],
    apply(game) {
      game.stages.grove = 1;
      game.hasShard = true;
    },
  },
  islet: {
    prompt: 'Open the chest',
    lines: [
      'The lid opens at the touch of the tide shard. Inside, wrapped in oilcloth, is the Driftlight — a little glass star glowing like a coal.',
      'You wrap it back up, tuck it away, and row for home with the light on your shoulder.',
    ],
    apply(game) {
      game.chestOpen = true;
      game.hasShard = false;
    },
  },
};
