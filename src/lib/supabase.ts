// Supabase client — same backend as the web app (plain REST, no SDK),
// so accounts, entitlements, sync and social tables are shared across
// web, Android and this native iOS app from day one.
import type { Session } from "../types";

export const SB_URL = "https://gvkbxkxnvipqsbembktl.supabase.co";
// Public anon key — the same one shipped in the web app. Row Level
// Security is the protection; this key is not a secret.
export const SB_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd2a2J4a3hudmlwcXNiZW1ia3RsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTM2NTEyMTQsImV4cCI6MjEwOTIyNzIxNH0.IRr2rjxDB50cxWq5NeQWyjcWF_QDKmbZM9XRZ-_9IuQ";

let session: Session | null = null;
let sessionListener: ((s: Session | null) => void) | null = null;

// Session persistence in the iOS Keychain via expo-secure-store
// (the Supabase LargeSecureStore pattern from the stack research).
const SESSION_KEY = "caloriedash-session-v1";
// eslint-disable-next-line @typescript-eslint/no-var-requires
const SecureStore = require("expo-secure-store") as {
  getItemAsync(k: string): Promise<string | null>;
  setItemAsync(k: string, v: string): Promise<void>;
  deleteItemAsync(k: string): Promise<void>;
};

export async function loadPersistedSession(): Promise<void> {
  try {
    const raw = await SecureStore.getItemAsync(SESSION_KEY);
    if (raw) setSession(JSON.parse(raw) as Session);
  } catch {
    // no stored session — signed out is a valid state
  }
}

export function setSession(s: Session | null) {
  session = s;
  sessionListener?.(s);
  try {
    if (s) void SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(s));
    else void SecureStore.deleteItemAsync(SESSION_KEY);
  } catch {
    // secure store unavailable — session stays in memory only
  }
}
export function getSession(): Session | null {
  return session;
}
export function onSessionChange(fn: (s: Session | null) => void) {
  sessionListener = fn;
}

function headers(tok?: string | null, extra: Record<string, string> = {}) {
  const h: Record<string, string> = {
    apikey: SB_ANON_KEY,
    "Content-Type": "application/json",
    ...extra,
  };
  if (tok) h.Authorization = `Bearer ${tok}`;
  return h;
}

async function authPost(path: string, body: unknown, tok?: string) {
  const res = await fetch(`${SB_URL}/auth/v1${path}`, {
    method: "POST",
    headers: headers(tok),
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, j };
}

function normSession(j: any): Session {
  return {
    accessToken: j.access_token,
    refreshToken: j.refresh_token,
    expiresAt: Date.now() + (Number(j.expires_in) || 3600) * 1000,
    user: { id: j.user.id, email: j.user.email },
  };
}

export async function signIn(email: string, password: string) {
  const res = await authPost("/token?grant_type=password", { email, password });
  if (res.ok && res.j.access_token) {
    const s = normSession(res.j);
    setSession(s);
    return { ok: true as const, session: s };
  }
  return { ok: false as const, error: res.j?.error_description || "Sign-in failed" };
}

export async function signUp(email: string, password: string) {
  const res = await authPost("/signup", { email, password });
  if (res.ok && res.j.access_token) {
    const s = normSession(res.j);
    setSession(s);
    return { ok: true as const, session: s, needsConfirm: false };
  }
  if (res.ok) return { ok: true as const, session: null, needsConfirm: true };
  return { ok: false as const, error: res.j?.msg || "Sign-up failed" };
}

export async function refreshIfNeeded(): Promise<string | null> {
  if (!session) return null;
  if (session.expiresAt - Date.now() > 60_000) return session.accessToken;
  const res = await authPost("/token?grant_type=refresh_token", {
    refresh_token: session.refreshToken,
  });
  if (res.ok && res.j.access_token) {
    setSession(normSession(res.j));
    return session.accessToken;
  }
  if (res.status === 400 || res.status === 401) setSession(null);
  return null;
}

export async function signOut() {
  const tok = session?.accessToken;
  setSession(null);
  if (tok) await authPost("/logout", null, tok).catch(() => undefined);
}

/** Generic PostgREST call on the user's token (RLS applies). */
export async function rest<T = any>(
  path: string,
  method: "GET" | "POST" | "PATCH" | "DELETE" = "GET",
  body?: unknown,
  prefer?: string,
): Promise<{ ok: boolean; status: number; data: T }> {
  const tok = await refreshIfNeeded();
  const res = await fetch(`${SB_URL}/rest/v1/${path}`, {
    method,
    headers: headers(tok, prefer ? { Prefer: prefer } : {}),
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = (await res.json().catch(() => null)) as T;
  return { ok: res.ok, status: res.status, data };
}

/** Premium = entitlements row for the signed-in email (same rule as web). */
export async function fetchEntitlement(): Promise<boolean> {
  if (!session) return false;
  const email = encodeURIComponent(session.user.email);
  const { ok, data } = await rest<Array<{ premium: boolean }>>(
    `entitlements?select=premium&email=eq.${email}`,
  );
  return ok && Array.isArray(data) && data.length > 0 && !!data[0].premium;
}

/** Call an Edge Function with the user's JWT. */
export async function callFunction<T = any>(name: string, body: unknown): Promise<T> {
  const tok = await refreshIfNeeded();
  const res = await fetch(`${SB_URL}/functions/v1/${name}`, {
    method: "POST",
    headers: headers(tok),
    body: JSON.stringify(body ?? {}),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j?.error || `Function ${name} failed (${res.status})`);
  return j as T;
}

/** Account deletion (App Store 5.1.1(v)) — password re-verified first. */
export async function deleteAccount(password: string): Promise<boolean> {
  if (!session) return false;
  const res = await authPost("/token?grant_type=password", {
    email: session.user.email,
    password,
  });
  if (!res.ok || !res.j.access_token) return false;
  const r = await fetch(`${SB_URL}/functions/v1/delete-account`, {
    method: "POST",
    headers: headers(res.j.access_token),
    body: "{}",
  });
  const j = await r.json().catch(() => ({}));
  if (r.ok && j.ok) {
    setSession(null);
    return true;
  }
  return false;
}
