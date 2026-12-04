// CalorieDash native — shared types (ported from the web app's data model).

export interface Per100 {
  kcal: number;
  p: number; // protein g
  c: number; // carbs g
  f: number; // fat g
}

export interface FoodItem {
  name: string;
  brand?: string; // present for restaurant / packaged items (Premium)
  kw: string[];
  per100: Per100;
  portion: { grams: number; unit: string };
  perPortion: {
    kcal: number;
    p: number;
    c: number;
    f: number;
    fiber: number | null;
    sugar: number | null;
    satfat: number | null;
    sodium: number | null;
    potassium: number | null;
    chol: number | null;
    calcium: number | null;
    iron: number | null;
  };
  source: "builtin" | "restaurant" | "usda" | "custom";
}

export type Meal = "breakfast" | "lunch" | "dinner" | "snacks";

export interface LogEntry {
  id: string;
  meal: Meal;
  name: string;
  detail?: string;
  kcal: number;
  p: number;
  c: number;
  f: number;
  grams?: number;
}

export interface ActivityEntry {
  id: string;
  name: string;
  met: number;
  mins: number;
  kcal: number;
}

/** state.history in the web app: dayKey (YYYY-MM-DD) -> entries */
export type HistoryMap = Record<string, LogEntry[]>;
export type ActivityMap = Record<string, ActivityEntry[]>;
export type WaterMap = Record<string, number>; // dayKey -> ml
export type WeightMap = Record<string, number>; // dayKey -> lb

export interface BoardState {
  name: string;
  code: string;
  joined: boolean;
}

export interface AppStateData {
  premium: boolean;
  goalKcal: number;
  history: HistoryMap;
  activities: ActivityMap;
  water: WaterMap;
  weights: WeightMap;
  board: BoardState;
}

export interface Session {
  accessToken: string;
  refreshToken: string;
  expiresAt: number; // ms epoch
  user: { id: string; email: string };
}
