/**
 * GameState — the single source of truth for everything that persists across
 * scenes and play sessions: currency, unlocked abilities, upgrades, story flags.
 *
 * It is a plain serializable object so SaveManager can dump/restore it as JSON.
 */

export interface AbilityState {
  /** Whether the player has unlocked this ability at all. */
  unlocked: boolean;
  /** Upgrade level purchased from the old woman (0 = base). */
  level: number;
}

export interface SaveData {
  demonBlood: number;
  /** Number of demon fragments delivered to the old man (each lowers bar fill). */
  fragments: number;
  abilities: {
    orbShot: AbilityState;
    timeStop: AbilityState;
    heal: AbilityState;
  };
  /** levelId -> beaten */
  levelsBeaten: Record<string, boolean>;
  /** Breakables already destroyed ("levelId:index" -> true). They never respawn. */
  brokenBreakables: Record<string, boolean>;
  /** Story progression flags, e.g. intro seen, old woman rescued. */
  flags: Record<string, boolean>;
}

function freshSave(): SaveData {
  return {
    demonBlood: 0,
    fragments: 0,
    abilities: {
      orbShot: { unlocked: false, level: 0 },
      timeStop: { unlocked: false, level: 0 },
      heal: { unlocked: false, level: 0 },
    },
    levelsBeaten: {},
    brokenBreakables: {},
    flags: {},
  };
}

class GameStateManager {
  data: SaveData = freshSave();

  reset(): void {
    this.data = freshSave();
  }

  load(data: Partial<SaveData>): void {
    this.data = { ...freshSave(), ...data };
  }

  /** Each delivered fragment shaves a fraction off the demon bar fill rate. */
  fragmentFillReduction(): number {
    // 8% slower per fragment, capped so it can never fully stop.
    return Math.min(0.75, this.data.fragments * 0.08);
  }

  addBlood(amount: number): void {
    this.data.demonBlood += amount;
  }

  spendBlood(amount: number): boolean {
    if (this.data.demonBlood < amount) return false;
    this.data.demonBlood -= amount;
    return true;
  }

  hasFlag(flag: string): boolean {
    return !!this.data.flags[flag];
  }

  setFlag(flag: string, value = true): void {
    this.data.flags[flag] = value;
  }
}

export const GameState = new GameStateManager();
