/** Global tunables. Side-scrolling action platformer. */
export const GAME_WIDTH = 960;
export const GAME_HEIGHT = 540;

export const COLORS = {
  bg: 0x1a1224,
  ground: 0x3a2e4d,
  player: 0x4ad6c0,
  playerHurt: 0xff6b6b,
  orb: 0xffe66d,
  demonFace: 0x8b0000,
  uiText: "#f5f0ff",
  barBack: 0x2a2233,
  barDemon: 0xb01030,
  barHealth: 0x4ad66a,
};

export const PHYSICS = {
  gravity: 1400,
  moveSpeed: 240,
  jumpVelocity: 560,
};

export const DEMON_BAR = {
  /** The bar represents demon corruption from using his powers. It steadily
   *  RECOVERS (decays) when no abilities are used, and rises when they are. */
  decayPerSec: 6,
  /** Corruption added per second while time is stopped. */
  timeStopPerSec: 14,
  max: 100,
};

export const PLAYER = {
  maxHealth: 100,
  width: 28,
  height: 44,
};

/**
 * Ability tunables. Each ability scales with the upgrade level bought from the
 * old woman (index 0 = base, bought from the old man's stew). AbilitySystem
 * reads these tables; values beyond the array length clamp to the last entry.
 */
export const ABILITIES = {
  orbShot: {
    // Per upgrade level.
    damage: [12, 16, 22, 30],
    cooldownMs: [380, 320, 260, 200],
    speed: 520,
    lifespanMs: 1400,
    radius: 7,
    // Charging: hold to grow damage, but it pours into the demon bar too.
    charge: {
      maxMs: 1100,
      maxDamageMult: 3.5, // fully-charged shot hits this many times base
      maxScaleMult: 2.4, // visual size growth
      demonPerSec: 16, // demon-bar corruption added per second while holding
    },
  },
  timeStop: {
    durationMs: [2500, 3200, 4000, 5000],
    cooldownMs: [9000, 8000, 7000, 6000],
  },
  heal: {
    amount: [35, 45, 55, 70],
    // Healing is risky: it spikes the demon bar by this much.
    demonBarSpike: [22, 20, 18, 15],
    cooldownMs: [12000, 11000, 10000, 9000],
  },
};

/** Per-ability icon colours used by the HUD. */
export const ABILITY_COLORS: Record<"orbShot" | "timeStop" | "heal", number> = {
  orbShot: 0xffe66d,
  timeStop: 0x6a9ad6,
  heal: 0x4ad66a,
};
