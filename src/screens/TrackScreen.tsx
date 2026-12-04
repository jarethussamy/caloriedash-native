import React, { useState } from "react";
import { Alert, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { colors, styles } from "../theme";
import { dayKey, dayTotals, useStore } from "../store/useStore";
import { readWorkouts, syncHealthDay } from "../../modules/caloriedash-native/src";

// Small MET table (Compendium of Physical Activities), same approach
// as the web app: kcal = MET × bodyKg × hours. Body weight defaults
// to the latest logged weight, else 70 kg.
const ACTIVITIES = [
  { name: "Walking (3 mph)", met: 3.5 },
  { name: "Running (6 mph)", met: 9.8 },
  { name: "Cycling (leisure)", met: 6.0 },
  { name: "Weight lifting", met: 5.0 },
  { name: "Swimming (laps)", met: 8.3 },
  { name: "Yoga", met: 2.5 },
  { name: "Hiking", met: 6.0 },
  { name: "Rowing machine", met: 7.0 },
];

export default function TrackScreen() {
  const today = dayKey();
  const water = useStore((s) => s.water);
  const weights = useStore((s) => s.weights);
  const activities = useStore((s) => s.activities);
  const history = useStore((s) => s.history);
  const addWater = useStore((s) => s.addWater);
  const logWeight = useStore((s) => s.logWeight);
  const addActivity = useStore((s) => s.addActivity);
  const [weightInput, setWeightInput] = useState("");
  const [mins, setMins] = useState("30");
  const [actName, setActName] = useState(ACTIVITIES[0].name);
  const [busy, setBusy] = useState(false);

  const latestWeightLb =
    Object.keys(weights)
      .sort()
      .reverse()
      .map((k) => weights[k])[0] || 154;
  const bodyKg = latestWeightLb / 2.20462;
  const waterMl = water[today] || 0;

  const importFromHealth = async () => {
    setBusy(true);
    try {
      const end = new Date();
      const start = new Date(end.getTime() - 30 * 24 * 3600 * 1000);
      const workouts = await readWorkouts(start.toISOString(), end.toISOString());
      if (!workouts.length) {
        Alert.alert("Apple Health", "No workouts found in the last 30 days.");
        return;
      }
      let added = 0;
      const existing = new Set(
        Object.values(activities)
          .flat()
          .map((a) => `${a.name}|${a.mins}`),
      );
      for (const w of workouts) {
        const day = w.start.slice(0, 10);
        const mins = Math.round(w.durationMins);
        const key = `${w.name}|${mins}`;
        if (existing.has(key)) continue;
        addActivity(day, {
          name: w.name,
          met: 0,
          mins,
          kcal: Math.round(w.kcal ?? 0),
        });
        added += 1;
      }
      Alert.alert(
        "Apple Health",
        added
          ? `Imported ${added} workout${added === 1 ? "" : "s"}.`
          : "Those workouts are already in your log.",
      );
    } catch (e: any) {
      Alert.alert("Apple Health", e?.message || "Import failed.");
    } finally {
      setBusy(false);
    }
  };

  const syncToHealth = async () => {
    setBusy(true);
    try {
      const totals = dayTotals(history[today] || []);
      const ok = await syncHealthDay(today, totals, waterMl);
      Alert.alert(
        "Apple Health",
        ok ? "Today's totals saved to Apple Health." : "Health sync is not available here.",
      );
    } catch (e: any) {
      Alert.alert("Apple Health", e?.message || "Sync failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView style={styles.screen}>
      <Text style={styles.h1}>Track</Text>

      <View style={styles.card}>
        <Text style={{ color: colors.text, fontWeight: "700", fontSize: 16 }}>Water</Text>
        <Text style={styles.hint}>
          {waterMl} ml today — about {(waterMl / 237).toFixed(1)} glasses.
        </Text>
        <View style={[styles.row, { flexWrap: "wrap" }]}>
          {[237, 355, 473, 946].map((ml) => (
            <Pressable key={ml} style={styles.chip} onPress={() => addWater(today, ml)}>
              <Text style={styles.chipText}>+ {Math.round(ml / 29.5735)} oz</Text>
            </Pressable>
          ))}
          <Pressable style={styles.chip} onPress={() => addWater(today, -waterMl)}>
            <Text style={styles.chipText}>Reset today</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={{ color: colors.text, fontWeight: "700", fontSize: 16 }}>Weight</Text>
        <Text style={styles.hint}>
          Latest: {weights[today] || latestWeightLb} lb
        </Text>
        <TextInput
          style={styles.input}
          placeholder="Weight (lb)"
          placeholderTextColor={colors.muted}
          keyboardType="numeric"
          value={weightInput}
          onChangeText={setWeightInput}
        />
        <Pressable
          style={[styles.btn, { marginTop: 10 }]}
          onPress={() => {
            const lb = Number(weightInput);
            if (!lb || lb <= 0) return Alert.alert("Weight", "Enter a weight in lb.");
            logWeight(today, lb);
            setWeightInput("");
          }}
        >
          <Text style={styles.btnText}>Save weight</Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <Text style={{ color: colors.text, fontWeight: "700", fontSize: 16 }}>Exercise</Text>
        <View style={[styles.row, { flexWrap: "wrap" }]}>
          {ACTIVITIES.map((a) => (
            <Pressable
              key={a.name}
              style={[
                styles.chip,
                actName === a.name && { borderColor: colors.accent },
              ]}
              onPress={() => setActName(a.name)}
            >
              <Text style={styles.chipText}>{a.name}</Text>
            </Pressable>
          ))}
        </View>
        <TextInput
          style={styles.input}
          placeholder="Minutes"
          placeholderTextColor={colors.muted}
          keyboardType="numeric"
          value={mins}
          onChangeText={setMins}
        />
        <Pressable
          style={[styles.btn, { marginTop: 10 }]}
          onPress={() => {
            const act = ACTIVITIES.find((a) => a.name === actName) || ACTIVITIES[0];
            const m = Number(mins) || 0;
            if (m <= 0) return Alert.alert("Exercise", "Enter minutes.");
            const kcal = Math.round(act.met * bodyKg * (m / 60));
            addActivity(today, { name: act.name, met: act.met, mins: m, kcal });
            Alert.alert("Logged", `${act.name} — ${kcal} Cal burned`);
          }}
        >
          <Text style={styles.btnText}>Add activity</Text>
        </Pressable>
        {(activities[today] || []).map((a) => (
          <View key={a.id} style={styles.entryRow}>
            <Text style={styles.entryName}>{a.name}</Text>
            <Text style={styles.entryKcal}>
              {a.mins} min · {a.kcal} Cal
            </Text>
          </View>
        ))}
      </View>

      <View style={styles.card}>
        <Text style={{ color: colors.text, fontWeight: "700", fontSize: 16 }}>
          Apple Health
        </Text>
        <Text style={styles.hint}>
          Import workouts from Apple Health, and save today's nutrition
          totals back to it. (iPhone only; asks permission first.)
        </Text>
        <Pressable
          style={[styles.btn, { marginTop: 10, opacity: busy ? 0.6 : 1 }]}
          disabled={busy}
          onPress={importFromHealth}
        >
          <Text style={styles.btnText}>Import workouts (30 days)</Text>
        </Pressable>
        <Pressable
          style={[styles.btnSoft, { marginTop: 8, opacity: busy ? 0.6 : 1 }]}
          disabled={busy}
          onPress={syncToHealth}
        >
          <Text style={styles.btnSoftText}>Save today's totals to Health</Text>
        </Pressable>
      </View>
      <View style={{ height: 28 }} />
    </ScrollView>
  );
}
