// AI photo scan + barcode lookup — same backends as the web app.
// AI scan: the existing `ai-scan` Supabase function (Gemini chain,
// Premium-gated server-side). Barcode: Open Food Facts product API,
// then the caller can prefill Quick Add / the portion editor.
import { callFunction } from "./supabase";

export interface ScanItem {
  name: string;
  portion: string;
  kcal: number;
  p: number;
  c: number;
  f: number;
  confidence?: number;
}

export async function aiScanMeal(
  base64Jpeg: string,
  note?: string,
): Promise<ScanItem[]> {
  const res = await callFunction<any>("ai-scan", {
    images: [base64Jpeg],
    mode: "meal",
    note: note || undefined,
  });
  const items = Array.isArray(res?.items) ? res.items : [];
  return items.map((it: any) => ({
    name: String(it.name || "Food"),
    portion: String(it.portion || ""),
    kcal: Math.max(0, Math.round(Number(it.kcal) || 0)),
    p: Number(it.protein ?? it.p) || 0,
    c: Number(it.carbs ?? it.c) || 0,
    f: Number(it.fat ?? it.f) || 0,
    confidence: typeof it.confidence === "number" ? it.confidence : undefined,
  }));
}

export interface BarcodeHit {
  name: string;
  kcal: number;
  p: number;
  c: number;
  f: number;
  servingGrams: number | null;
}

/** Open Food Facts lookup by barcode (same source the web app uses). */
export async function lookupBarcode(code: string): Promise<BarcodeHit | null> {
  const res = await fetch(
    `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json`,
  );
  if (!res.ok) return null;
  const j = await res.json().catch(() => null);
  const prod = j?.product;
  if (!prod) return null;
  const n = prod.nutriments || {};
  const serving = Number(prod.serving_quantity) || null;
  const per100 = {
    kcal: Number(n["energy-kcal_100g"]) || 0,
    p: Number(n.proteins_100g) || 0,
    c: Number(n.carbohydrates_100g) || 0,
    f: Number(n.fat_100g) || 0,
  };
  const g = serving || 100;
  return {
    name: prod.product_name || "Scanned product",
    kcal: Math.round((per100.kcal * g) / 100),
    p: Math.round(((per100.p * g) / 100) * 10) / 10,
    c: Math.round(((per100.c * g) / 100) * 10) / 10,
    f: Math.round(((per100.f * g) / 100) * 10) / 10,
    servingGrams: serving,
  };
}
