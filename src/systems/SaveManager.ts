import { GameState, type SaveData } from "./GameState";

const STORAGE_KEY = "time-skip-save-v1";

/** Persists GameState to localStorage. Demon blood is kept even after death. */
export const SaveManager = {
  save(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(GameState.data));
    } catch (e) {
      console.warn("Time-Skip: failed to save", e);
    }
  },

  load(): boolean {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      GameState.load(parsed);
      return true;
    } catch (e) {
      console.warn("Time-Skip: failed to load", e);
      return false;
    }
  },

  clear(): void {
    localStorage.removeItem(STORAGE_KEY);
    GameState.reset();
  },
};
