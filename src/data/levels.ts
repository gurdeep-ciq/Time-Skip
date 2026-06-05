/**
 * Level definitions — data-driven so new levels are just config, not code.
 * Coordinates are in world pixels. A platform is an axis-aligned rectangle.
 */

export interface PlatformDef {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Optional tint for decoration (e.g. a tree trunk/canopy). */
  color?: number;
}

export interface BreakableDef {
  x: number;
  y: number;
  hp?: number;
  loot?: "fragment" | "blood" | "none";
}

export interface NpcDef {
  x: number;
  y: number;
  name: string;
  color?: number;
  /** Which generated sprite to use. */
  sprite?: "oldMan" | "wanderer" | "oldWoman";
  /** Static conversation lines. */
  lines?: { speaker?: string; text: string; color?: number; portrait?: string }[];
  /** Id into the npcScripts registry — scripted, flag-aware behaviour. Wins over lines. */
  script?: string;
  /** Only spawn this NPC once the given story flag is set. */
  requiresFlag?: string;
}

/** A decorative (non-colliding) prop. `x`,`y` is its base (feet) position.
 *  `bush` renders in the foreground (in front of the player) with a subtle sway.
 *  `bigtree` is a large tree (usually paired with a climbable trunk zone). */
export interface PropDef {
  type: "tree" | "grass" | "bush" | "bigtree";
  x: number;
  y: number;
}

/** A climbable zone (e.g. a tree trunk): the player grabs on and climbs up/down. */
export interface ClimbDef {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A row of hazard spikes sitting on a surface. `y` is the surface top (tips up). */
export interface SpikeDef {
  x: number;
  y: number;
  w: number;
}

/** A floating in-world hint (used to teach the controls in the tutorial level). */
export interface TutorialDef {
  x: number;
  y: number;
  text: string;
}

/** An enemy spawn: type keys into ENEMY_DEFS. */
export interface EnemyPlacement {
  type: string;
  x: number;
  y: number;
}

/** A boss arena: crossing triggerX seals both doors until the boss dies. */
export interface ArenaDef {
  triggerX: number;
  leftDoorX: number;
  rightDoorX: number;
}

export interface BossPlacement {
  type: string;
  x: number;
  y: number;
}

export interface LevelDef {
  id: string;
  name: string;
  worldWidth: number;
  worldHeight: number;
  playerSpawn: { x: number; y: number };
  /** null = no portal. */
  portal: { x: number; y: number } | null;
  /** Portal stays dormant until this story flag is set (then a script reveals it). */
  portalRequiresFlag?: string;
  platforms: PlatformDef[];
  breakables?: BreakableDef[];
  npcs?: NpcDef[];
  props?: PropDef[];
  tutorials?: TutorialDef[];
  enemies?: EnemyPlacement[];
  boss?: BossPlacement;
  arena?: ArenaDef;
  climbables?: ClimbDef[];
  spikes?: SpikeDef[];
  /** Y below which the world is underground — draws a dark cave backdrop. */
  caveBelow?: number;
  /** Visual theme for the backdrop. Defaults to the ruins/village look. */
  theme?: "village" | "forest";
  /** levelIds that must be beaten before this is selectable. Empty = always. */
  unlockRequires: string[];
  /** Hidden from the level-select list. */
  hidden?: boolean;
  /** A safe hub: the demon bar does not fill and the face overlay never shows. */
  safe?: boolean;
}

const OLD_MAN = 0x6fae8a;

export const LEVELS: Record<string, LevelDef> = {
  // The village hub. Reached first via the intro cutscene; revisitable to bring
  // the old man fragments/items. No demon-bar threat here.
  home: {
    id: "home",
    name: "The Village",
    worldWidth: 1280,
    worldHeight: 540,
    playerSpawn: { x: 120, y: 420 },
    portal: { x: 1180, y: 372 },
    portalRequiresFlag: "homeComplete",
    safe: true,
    unlockRequires: [],
    platforms: [
      { x: 0, y: 500, w: 1280, h: 40 }, // ground
      { x: 520, y: 455, w: 44, h: 45 }, // a low step to jump over
      { x: 700, y: 360, w: 120, h: 20 }, // jump-up ledge by the tree
    ],
    breakables: [
      // The box lodged in the tree — holds the first demon fragment.
      { x: 858, y: 372, hp: 18, loot: "fragment" },
    ],
    props: [
      { type: "tree", x: 888, y: 500 },
      { type: "grass", x: 180, y: 500 },
      { type: "grass", x: 430, y: 500 },
      { type: "grass", x: 1000, y: 500 },
      { type: "grass", x: 1120, y: 500 },
      { type: "bush", x: 90, y: 540 },
      { type: "bush", x: 640, y: 540 },
      { type: "bush", x: 1180, y: 540 },
    ],
    npcs: [
      { x: 300, y: 500, name: "Old Man", color: OLD_MAN, sprite: "oldMan", script: "oldMan" },
      // Appears at home once rescued (the old man's wife).
      { x: 430, y: 500, name: "Old Woman", color: 0xb86b78, sprite: "oldWoman", script: "oldWomanHome", requiresFlag: "hasDemonHeart" },
    ],
    tutorials: [
      { x: 130, y: 430, text: "A / D to move" },
      { x: 540, y: 400, text: "W to jump" },
      { x: 715, y: 300, text: "Aim with the mouse\nHold to charge — release to shoot" },
      { x: 1040, y: 420, text: "Hold right-click\nto stop time" },
    ],
  },

  level1: {
    id: "level1",
    name: "Wretched Hollow",
    theme: "forest",
    worldWidth: 4400,
    worldHeight: 820,
    caveBelow: 540,
    playerSpawn: { x: 120, y: 380 },
    portal: { x: 4300, y: 452 }, // beyond the right arena door (post-boss)
    // Arena is exactly one screen wide (960); the camera locks centred on it.
    arena: { triggerX: 3000, leftDoorX: 2960, rightDoorX: 3920 },
    boss: { type: "elderTree", x: 3760, y: 500 },
    unlockRequires: ["home"],
    platforms: [
      // === Surface floor (y500) with two holes: tunnel A (540–660) and the
      //     secret tunnel B (2480–2600). All gaps/rises below are jump-checked. ===
      { x: 0, y: 500, w: 540, h: 40 },
      { x: 660, y: 500, w: 1820, h: 40 }, // 660–2480
      { x: 2600, y: 500, w: 1800, h: 40 }, // 2600–4400 (includes boss arena)

      // Spike parkour #1 — hop these to cross the spikes at x760–1050.
      { x: 744, y: 418, w: 96, h: 22 },
      { x: 862, y: 396, w: 96, h: 22 },
      { x: 980, y: 418, w: 96, h: 22 },

      // Giant climbable tree canopy.
      { x: 1240, y: 180, w: 180, h: 22, color: 0x2f5d3a },
      { x: 1480, y: 250, w: 140, h: 22, color: 0x2f5d3a },

      // Climb up to the high blood ledge (rises ≤ 80).
      { x: 1600, y: 425, w: 130, h: 22 },
      { x: 1740, y: 348, w: 120, h: 22 },
      { x: 1880, y: 272, w: 150, h: 22 },

      // Spike parkour #2 — cross the spikes at x2110–2410.
      { x: 2096, y: 420, w: 96, h: 22 },
      { x: 2214, y: 398, w: 96, h: 22 },
      { x: 2332, y: 420, w: 96, h: 22 },

      // End approach platforms before the arena.
      { x: 2740, y: 420, w: 120, h: 22 },
      { x: 2940, y: 356, w: 120, h: 22 },
      // Two low cover platforms inside the boss arena (for dodging thorns).
      { x: 3200, y: 432, w: 130, h: 22 },
      { x: 3460, y: 400, w: 130, h: 22 },

      // --- Tunnel A (under hole 540–660): blood + wolf, stair back up ---
      { x: 360, y: 720, w: 560, h: 40 },
      { x: 360, y: 540, w: 24, h: 180 },
      { x: 896, y: 540, w: 24, h: 180 },
      { x: 470, y: 650, w: 90, h: 16 },
      { x: 560, y: 592, w: 90, h: 16 },
      { x: 610, y: 534, w: 80, h: 16 },

      // --- Tunnel B (secret, under hole 2480–2600): Dire Wolf, stair back up ---
      { x: 2360, y: 742, w: 460, h: 40 },
      { x: 2360, y: 540, w: 24, h: 202 },
      { x: 2796, y: 540, w: 24, h: 202 },
      { x: 2440, y: 652, w: 90, h: 16 },
      { x: 2540, y: 594, w: 90, h: 16 },
      { x: 2520, y: 536, w: 80, h: 16 },
    ],
    climbables: [{ x: 1316, y: 190, w: 36, h: 312 }], // giant tree trunk
    spikes: [
      { x: 760, y: 500, w: 290 },
      { x: 2110, y: 500, w: 300 },
    ],
    breakables: [
      { x: 1300, y: 156, hp: 18, loot: "fragment" }, // reward atop the climbable tree
      { x: 1948, y: 250, hp: 16, loot: "blood" }, // high ledge reward
      { x: 780, y: 690, hp: 16, loot: "blood" }, // tunnel A cache
    ],
    props: [
      { type: "tree", x: 220, y: 500 },
      { type: "bigtree", x: 1334, y: 502 },
      { type: "tree", x: 1700, y: 500 },
      { type: "tree", x: 2700, y: 500 },
      { type: "tree", x: 3300, y: 500 },
      { type: "grass", x: 120, y: 500 },
      { type: "grass", x: 1000, y: 500 },
      { type: "grass", x: 2000, y: 500 },
      { type: "grass", x: 3000, y: 500 },
      { type: "bush", x: 360, y: 540 },
      { type: "bush", x: 2540, y: 540 }, // hides the secret tunnel B entrance
      { type: "bush", x: 3200, y: 540 },
    ],
    enemies: [
      { type: "wolf", x: 420, y: 498 },
      { type: "wolf", x: 1180, y: 498 },
      { type: "wolf", x: 1760, y: 498 },
      { type: "wolf", x: 3000, y: 498 },
      { type: "bat", x: 900, y: 300 },
      { type: "bat", x: 1300, y: 120 }, // guards the canopy fragment
      { type: "bat", x: 1860, y: 210 }, // by the high ledge
      { type: "bat", x: 2900, y: 260 },
      { type: "wolf", x: 600, y: 716 }, // tunnel A
      { type: "direwolf", x: 2580, y: 716 }, // tunnel B secret
    ],
    npcs: [
      {
        x: 240,
        y: 500,
        name: "Wanderer",
        color: 0x9aa0ad,
        sprite: "wanderer",
        lines: [
          { speaker: "Wanderer", text: "Careful out here, traveller. The demon's minions roam these grounds.", color: 0x9aa0ad, portrait: "portrait_wanderer" },
          { speaker: "Wanderer", text: "Mind the spikes — and they say a great beast lurks where the foliage hides a hole.", color: 0x9aa0ad, portrait: "portrait_wanderer" },
        ],
      },
      // Rescued past the boss arena — she gives the demon heart.
      { x: 4120, y: 500, name: "Old Woman", color: 0xb86b78, sprite: "oldWoman", script: "oldWomanRescue" },
    ],
    tutorials: [
      { x: 140, y: 430, text: "A / D to move" },
      { x: 360, y: 360, text: "Aim with the mouse\nhold to charge — release to shoot" },
      { x: 700, y: 430, text: "Hold right-click to stop time" },
      { x: 1180, y: 300, text: "W / ↑ to climb" },
    ],
  },
};

export const LEVEL_ORDER: string[] = ["home", "level1"];
