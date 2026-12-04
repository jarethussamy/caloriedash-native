// App state — zustand + MMKV persistence. Mirrors the web app's state
// shape (history/activities/water/weights keyed by day) so cloud sync
// payloads stay identical across platforms.
import { create } from "zustand";
import { createMMKV } from "react-native-mmkv";
import type {
  ActivityEntry,
  AppStateData,
  LogEntry,
  Meal,
} from "../types";

const storage = createMMKV({ id: "caloriedash-native" });
const STATE_KEY = "caloriedash-v1";

export function dayKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function shiftKey(key: string, deltaDays: number): string {
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  return dayKey(dt);
}

export function defaultMeal(now = new Date()): Meal {
  const mins = now.getHours() * 60 + now.getMinutes();
  if (mins < 10 * 60 + 30) return "breakfast";
  if (mins < 15 * 60) return "lunch";
  if (mins < 21 * 60 + 30) return "dinner";
  return "snacks";
}

const DEFAULTS: AppStateData = {
  premium: false,
  goalKcal: 2000,
  history: {},
  activities: {},
  water: {},
  weights: {},
  board: { name: "", code: "", joined: false },
};

function loadInitial(): AppStateData {
  try {
    const raw = storage.getString(STATE_KEY);
    if (!raw) return DEFAULTS;
    const parsed = JSON.parse(raw);
    return { ...DEFAULTS, ...parsed, board: { ...DEFAULTS.board, ...(parsed.board || {}) } };
  } catch {
    return DEFAULTS;
  }
}

function persist(data: AppStateData) {
  try {
    storage.set(STATE_KEY, JSON.stringify(data));
  } catch {
    // storage full / unavailable — app keeps running in-memory
  }
}

let uidCounter = 0;
function uid(): string {
  uidCounter += 1;
  return `${Date.now().toString(36)}-${uidCounter.toString(36)}-${Math.floor(
    Math.random() * 1e6,
  ).toString(36)}`;
}

interface Store extends AppStateData {
  addEntry: (day: string, entry: Omit<LogEntry, "id">) => void;
  removeEntry: (day: string, id: string) => void;
  addActivity: (day: string, act: Omit<ActivityEntry, "id">) => void;
  addWater: (day: string, ml: number) => void;
  logWeight: (day: string, lb: number) => void;
  setPremium: (premium: boolean) => void;
  setGoalKcal: (kcal: number) => void;
  replaceAll: (data: AppStateData) => void;
}

export const useStore = create<Store>((set, get) => {
  const commit = (partial: Partial<AppStateData>) => {
    set(partial);
    const s = get();
    persist({
      premium: s.premium,
      goalKcal: s.goalKcal,
      history: s.history,
      activities: s.activities,
      water: s.water,
      weights: s.weights,
      board: s.board,
    });
  };
  return {
    ...loadInitial(),
    addEntry: (day, entry) => {
      const list = [...(get().history[day] || []), { ...entry, id: uid() }];
      commit({ history: { ...get().history, [day]: list } });
    },
    removeEntry: (day, id) => {
      const list = (get().history[day] || []).filter((e) => e.id !== id);
      commit({ history: { ...get().history, [day]: list } });
    },
    addActivity: (day, act) => {
      const list = [...(get().activities[day] || []), { ...act, id: uid() }];
      commit({ activities: { ...get().activities, [day]: list } });
    },
    addWater: (day, ml) => {
      commit({ water: { ...get().water, [day]: Math.max(0, (get().water[day] || 0) + ml) } });
    },
    logWeight: (day, lb) => {
      commit({ weights: { ...get().weights, [day]: lb } });
    },
    setPremium: (premium) => commit({ premium }),
    setGoalKcal: (goalKcal) => commit({ goalKcal }),
    replaceAll: (data) => commit({ ...data }),
  };
});

// ---- Derived helpers (ports of the web app's math) ----

export function dayTotals(entries: LogEntry[] = []) {
  return entries.reduce(
    (acc, e) => ({
      kcal: acc.kcal + (e.kcal || 0),
      p: acc.p + (e.p || 0),
      c: acc.c + (e.c || 0),
      f: acc.f + (e.f || 0),
    }),
    { kcal: 0, p: 0, c: 0, f: 0 },
  );
}

export function burnedForDay(acts: ActivityEntry[] = []): number {
  return acts.reduce((sum, a) => sum + (a.kcal || 0), 0);
}

/** Consecutive logged days ending today (or yesterday if today is empty). */
export function loggingStreak(history: Record<string, LogEntry[]>): number {
  let streak = 0;
  let key = dayKey();
  if (!history[key]?.length) key = shiftKey(key, -1);
  while (history[key]?.length) {
    streak += 1;
    key = shiftKey(key, -1);
  }
  return streak;
}

export function daysLoggedLast7(history: Record<string, LogEntry[]>): number {
  let count = 0;
  let key = dayKey();
  for (let i = 0; i < 7; i++) {
    if (history[key]?.length) count += 1;
    key = shiftKey(key, -1);
  }
  return count;
}
