import React, { useEffect, useState } from "react";
import {
  Alert,
  Linking,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { colors, styles } from "../theme";
import { useStore } from "../store/useStore";
import {
  callFunction,
  deleteAccount,
  fetchEntitlement,
  getSession,
  onSessionChange,
  signIn,
  signOut,
  signUp,
} from "../lib/supabase";
import {
  PRODUCT_IDS,
  getProducts,
  purchase,
  restorePurchases,
  type NativeProduct,
} from "../../modules/caloriedash-native/src";

export default function MoreScreen() {
  const premium = useStore((s) => s.premium);
  const setPremium = useStore((s) => s.setPremium);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [signedInEmail, setSignedInEmail] = useState<string | null>(
    getSession()?.user.email ?? null,
  );
  const [products, setProducts] = useState<NativeProduct[]>([]);
  const [showDelete, setShowDelete] = useState(false);
  const [deletePw, setDeletePw] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    onSessionChange((s) => setSignedInEmail(s?.user.email ?? null));
    getProducts().then(setProducts).catch(() => setProducts([]));
  }, []);

  const refreshPremium = async () => {
    const p = await fetchEntitlement();
    setPremium(p);
    return p;
  };

  const verifyWithServer = async (jws: string) => {
    // apple-verify writes the same entitlements row Stripe writes.
    await callFunction("apple-verify", { signedTransaction: jws });
    await refreshPremium();
  };

  const buy = async (productId: string) => {
    if (!signedInEmail) {
      Alert.alert(
        "Sign in first",
        "Premium attaches to your CalorieDash account. Sign in or create an account in the Account section below, then subscribe — otherwise Apple would charge you with no account to attach Premium to.",
      );
      return;
    }
    setBusy(true);
    try {
      const r = await purchase(productId);
      if (r.status === "success") {
        await verifyWithServer(r.jws);
        Alert.alert("Premium", "You're Premium — enjoy!");
      } else if (r.status === "cancelled") {
        // user backed out; nothing to say
      } else if (r.status === "unavailable") {
        Alert.alert(
          "Premium",
          "In-app purchases aren't available in this build yet.",
        );
      } else {
        Alert.alert("Premium", "Purchase is pending approval.");
      }
    } catch (e: any) {
      Alert.alert("Premium", e?.message || "Purchase failed.");
    } finally {
      setBusy(false);
    }
  };

  const restore = async () => {
    if (!signedInEmail) {
      Alert.alert(
        "Sign in first",
        "Sign in with the account you subscribed on, then tap Restore purchases.",
      );
      return;
    }
    setBusy(true);
    try {
      const jws = await restorePurchases();
      if (jws) {
        await verifyWithServer(jws);
        Alert.alert("Premium", "Purchases restored.");
      } else {
        const p = await refreshPremium();
        Alert.alert(
          "Premium",
          p ? "Your Premium is active." : "No active subscription found.",
        );
      }
    } catch (e: any) {
      Alert.alert("Premium", e?.message || "Restore failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView style={styles.screen}>
      <Text style={styles.h1}>More</Text>

      <View style={styles.card}>
        <Text style={{ color: colors.text, fontWeight: "700", fontSize: 16 }}>
          CalorieDash Premium {premium ? "· Active ✓" : ""}
        </Text>
        <Text style={styles.hint}>
          $9.99/month or $39.99/year — AI photo meal scans and the full
          chain & packaged food database (520+ items). Free logging
          stays free.
        </Text>
        {!premium && !signedInEmail && (
          <Text style={[styles.hint, { marginTop: 6 }]}>
            You're not signed in — sign in or create an account in the
            Account section below first, so Premium attaches to your
            account.
          </Text>
        )}
        {!premium &&
          products.map((p) => (
            <Pressable
              key={p.id}
              style={[styles.btn, { marginTop: 10, opacity: busy ? 0.6 : 1 }]}
              disabled={busy}
              onPress={() => buy(p.id)}
            >
              <Text style={styles.btnText}>
                Subscribe with Apple — {p.displayPrice}
                {p.id === PRODUCT_IDS.annual ? " / year" : " / month"}
              </Text>
            </Pressable>
          ))}
        {!premium && products.length === 0 && (
          <Text style={[styles.hint, { marginTop: 8 }]}>
            Subscription options load from the App Store in the release build.
          </Text>
        )}
        <Pressable style={[styles.btnSoft, { marginTop: 10 }]} onPress={restore}>
          <Text style={styles.btnSoftText}>Restore purchases</Text>
        </Pressable>
        <Pressable
          style={[styles.btnSoft, { marginTop: 8 }]}
          onPress={() =>
            Linking.openURL("https://apps.apple.com/account/subscriptions")
          }
        >
          <Text style={styles.btnSoftText}>Manage or cancel subscription</Text>
        </Pressable>
        <Text style={[styles.hint, { marginTop: 6 }]}>
          Apple subscriptions are managed with Apple — this opens your App
          Store subscriptions, where you can cancel anytime. Subscribed on
          our website instead? You can manage or cancel from the website's
          Premium page.
        </Text>
        <View style={[styles.row, { marginTop: 10, gap: 14 }]}>
          <Text
            style={{ color: colors.premium, fontSize: 13 }}
            onPress={() => Linking.openURL("https://www.caloriedash.com/privacy.html")}
          >
            Privacy Policy
          </Text>
          <Text
            style={{ color: colors.premium, fontSize: 13 }}
            onPress={() =>
              Linking.openURL(
                "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/",
              )
            }
          >
            Terms of Use (EULA)
          </Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={{ color: colors.text, fontWeight: "700", fontSize: 16 }}>
          Account
        </Text>
        {signedInEmail ? (
          <>
            <Text style={styles.hint}>Signed in as {signedInEmail}.</Text>
            <Pressable
              style={[styles.btnSoft, { marginTop: 10 }]}
              onPress={async () => {
                const p = await refreshPremium();
                Alert.alert("Premium", p ? "Premium is active on this account." : "No Premium on this account.");
              }}
            >
              <Text style={styles.btnSoftText}>Refresh Premium status</Text>
            </Pressable>
            <Pressable
              style={[styles.btnSoft, { marginTop: 8 }]}
              onPress={() => signOut()}
            >
              <Text style={styles.btnSoftText}>Sign out</Text>
            </Pressable>

            {!showDelete ? (
              <Pressable style={{ marginTop: 16 }} onPress={() => setShowDelete(true)}>
                <Text style={{ color: colors.danger, fontWeight: "600" }}>
                  Delete my account
                </Text>
              </Pressable>
            ) : (
              <View style={{ marginTop: 12 }}>
                <Text style={styles.hint}>
                  This permanently deletes your CalorieDash account and your
                  synced data, leaderboard entry, check-ins and meetups.
                  If you pay for Premium through Apple, deleting your account
                  does not cancel that subscription — Apple keeps billing
                  until you cancel at apps.apple.com/account/subscriptions.
                </Text>
                <TextInput
                  style={styles.input}
                  placeholder="Password to confirm"
                  placeholderTextColor={colors.muted}
                  secureTextEntry
                  value={deletePw}
                  onChangeText={setDeletePw}
                />
                <Pressable
                  style={[
                    styles.btn,
                    { backgroundColor: colors.danger, marginTop: 10, opacity: busy ? 0.6 : 1 },
                  ]}
                  disabled={busy}
                  onPress={async () => {
                    setBusy(true);
                    const okDel = await deleteAccount(deletePw);
                    setBusy(false);
                    if (okDel) {
                      setShowDelete(false);
                      setDeletePw("");
                      Alert.alert("Account deleted", "Your account has been deleted.");
                    } else {
                      Alert.alert(
                        "Delete account",
                        "Couldn't delete — check your password and try again.",
                      );
                    }
                  }}
                >
                  <Text style={styles.btnText}>Permanently delete my account</Text>
                </Pressable>
                <Pressable
                  style={[styles.btnSoft, { marginTop: 8 }]}
                  onPress={() => setShowDelete(false)}
                >
                  <Text style={styles.btnSoftText}>Keep my account</Text>
                </Pressable>
              </View>
            )}
          </>
        ) : (
          <>
            <Text style={styles.hint}>
              Signing in is optional — CalorieDash works fully without an
              account. Sign in to back up your data and sync across devices.
            </Text>
            <TextInput
              style={styles.input}
              placeholder="Email"
              placeholderTextColor={colors.muted}
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
            />
            <TextInput
              style={styles.input}
              placeholder="Password"
              placeholderTextColor={colors.muted}
              secureTextEntry
              value={password}
              onChangeText={setPassword}
            />
            <View style={[styles.row, { marginTop: 12, gap: 8 }]}>
              <Pressable
                style={[styles.btn, { flex: 1 }]}
                onPress={async () => {
                  const r = await signIn(email.trim(), password);
                  if (r.ok) await refreshPremium();
                  else Alert.alert("Sign in", r.error);
                }}
              >
                <Text style={styles.btnText}>Sign in</Text>
              </Pressable>
              <Pressable
                style={[styles.btnSoft, { flex: 1 }]}
                onPress={async () => {
                  const r = await signUp(email.trim(), password);
                  if (r.ok && r.needsConfirm)
                    Alert.alert("Account created", "Check your email to confirm, then sign in.");
                  else if (r.ok) await refreshPremium();
                  else Alert.alert("Create account", r.error);
                }}
              >
                <Text style={styles.btnSoftText}>Create account</Text>
              </Pressable>
            </View>
          </>
        )}
      </View>
      <View style={{ height: 28 }} />
    </ScrollView>
  );
}
