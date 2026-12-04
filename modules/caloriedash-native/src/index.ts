// TypeScript API for the first-party Swift module (StoreKit 2 +
// HealthKit). Every call degrades gracefully when the native module
// is not linked (Expo Go, Android for now): purchases report
// "unavailable" and health calls no-op, so the JS app never crashes
// on a missing native side.
import { requireNativeModule } from "expo-modules-core";

export interface NativeProduct {
  id: string;
  displayName: string;
  displayPrice: string;
  price: number;
}

export type PurchaseResult =
  | { status: "success"; jws: string }
  | { status: "cancelled" }
  | { status: "pending" }
  | { status: "unavailable" };

export interface HealthWorkout {
  id: string;
  name: string;
  start: string; // ISO-8601
  end: string; // ISO-8601
  durationMins: number;
  kcal?: number;
}

interface NativeModuleShape {
  getProducts(): Promise<NativeProduct[]>;
  purchase(productId: string): Promise<{ status: string; jws?: string }>;
  restorePurchases(): Promise<{ jws: string | null }>;
  getActiveEntitlement(): Promise<{ jws: string | null }>;
  startTransactionListener(): void;
  isHealthAvailable(): Promise<boolean>;
  syncHealthDay(
    dayKey: string,
    kcal: number,
    protein: number,
    carbs: number,
    fat: number,
    waterMl: number,
  ): Promise<boolean>;
  readWorkouts(startISO: string, endISO: string): Promise<HealthWorkout[]>;
  addListener(eventName: string, listener: (e: { jws: string }) => void): { remove(): void };
}

let native: NativeModuleShape | null = null;
try {
  native = requireNativeModule<NativeModuleShape>("CalorieDashNative");
} catch {
  native = null;
}

export const isNativeLinked = native !== null;

export async function getProducts(): Promise<NativeProduct[]> {
  if (!native) return [];
  return native.getProducts();
}

export async function purchase(productId: string): Promise<PurchaseResult> {
  if (!native) return { status: "unavailable" };
  const r = await native.purchase(productId);
  if (r.status === "success" && r.jws) return { status: "success", jws: r.jws };
  if (r.status === "cancelled") return { status: "cancelled" };
  return { status: "pending" };
}

export async function restorePurchases(): Promise<string | null> {
  if (!native) return null;
  const r = await native.restorePurchases();
  return r.jws ?? null;
}

export async function getActiveEntitlementJws(): Promise<string | null> {
  if (!native) return null;
  const r = await native.getActiveEntitlement();
  return r.jws ?? null;
}

export function onTransactionUpdate(fn: (jws: string) => void): () => void {
  if (!native) return () => undefined;
  native.startTransactionListener();
  const sub = native.addListener("onTransactionUpdate", (e) => fn(e.jws));
  return () => sub.remove();
}

export async function isHealthAvailable(): Promise<boolean> {
  if (!native) return false;
  return native.isHealthAvailable();
}

export async function syncHealthDay(
  dayKey: string,
  totals: { kcal: number; p: number; c: number; f: number },
  waterMl: number,
): Promise<boolean> {
  if (!native) return false;
  return native.syncHealthDay(dayKey, totals.kcal, totals.p, totals.c, totals.f, waterMl);
}

export async function readWorkouts(
  startISO: string,
  endISO: string,
): Promise<HealthWorkout[]> {
  if (!native) return [];
  return native.readWorkouts(startISO, endISO);
}

export const PRODUCT_IDS = {
  monthly: "com.caloriedash.app.premium.monthly",
  annual: "com.caloriedash.app.premium.annual",
} as const;
