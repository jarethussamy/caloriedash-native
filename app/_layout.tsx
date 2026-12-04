import React, { useEffect } from "react";
import { Stack } from "expo-router";
import {
  callFunction,
  fetchEntitlement,
  getSession,
  loadPersistedSession,
} from "../src/lib/supabase";
import { useStore } from "../src/store/useStore";
import { onTransactionUpdate } from "../modules/caloriedash-native/src";

export default function RootLayout() {
  useEffect(() => {
    (async () => {
      await loadPersistedSession().catch(() => undefined);
      // Returning subscriber: refresh Premium from the server
      // entitlement so the app opens in the right state (covers
      // renewals, lapses, and purchases made on another device).
      if (getSession()) {
        try {
          useStore.getState().setPremium(await fetchEntitlement());
        } catch {
          // offline — keep the locally persisted Premium state
        }
      }
      // Out-of-band transactions (renewals while the app was closed,
      // Ask to Buy approvals, purchases on another device): re-verify
      // each JWS with the server, then refresh the entitlement.
      onTransactionUpdate(async (jws) => {
        if (!getSession()) return;
        try {
          await callFunction("apple-verify", { signedTransaction: jws });
          useStore.getState().setPremium(await fetchEntitlement());
        } catch {
          // apple-notify server notifications keep the entitlement
          // correct even if this re-verify fails
        }
      });
    })();
  }, []);
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
    </Stack>
  );
}
