import React, { useMemo } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { colors, styles } from "../theme";
import {
  burnedForDay,
  dayKey,
  dayTotals,
  loggingStreak,
  useStore,
} from "../store/useStore";
import type { Meal } from "../types";

const MEALS: Meal[] = ["breakfast", "lunch", "dinner", "snacks"];
const WATER_QUICK = [
  { label: "+ Glass (8 oz)", ml: 237 },
  { label: "+ Bottle (16 oz)", ml: 473 },
  { label: "+ Pogo 32 oz", ml: 946 },
];
const COFFEE_TEA = [
  { name: "Black coffee (12 oz)", kcal: 5 },
  { name: "Black tea (12 oz)", kcal: 0 },
  { name: "Latte (12 oz, whole milk)", kcal: 150 },
  { name: "Cappuccino (12 oz)", kcal: 90 },
  { name: "Cold brew (12 oz)", kcal: 5 },
  { name: "Green tea (12 oz)", kcal: 0 },
];

export default function TodayScreen() {
  const today = dayKey();
  const history = useStore((s) => s.history);
  const activities = useStore((s) => s.activities);
  const water = useStore((s) => s.water);
  const goalKcal = useStore((s) => s.goalKcal);
  const addWater = useStore((s) => s.addWater);
  const addEntry = useStore((s) => s.addEntry);
  const removeEntry = useStore((s) => s.removeEntry);

  const entries = history[today] || [];
  const totals = useMemo(() => dayTotals(entries), [entries]);
  const burned = burnedForDay(activities[today] || []);
  const net = totals.kcal - burned;
  const left = goalKcal - net;
  const streak = loggingStreak(history);
  const waterMl = water[today] || 0;

  return (
    <ScrollView style={styles.screen}>
      <Text style={styles.h1}>Today</Text>
      {streak > 0 && (
        <Text style={{ color: colors.premium, fontWeight: "700", marginBottom: 4 }}>
          🔥 {streak}-day logging streak
        </Text>
      )}
      <View style={styles.card}>
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text, fontSize: 34, fontWeight: "800" }}>
              {left.toLocaleString()}
            </Text>
            <Text style={styles.hint}>Cal left</Text>
          </View>
          <View>
            <Text style={styles.hint}>Goal {goalKcal.toLocaleString()}</Text>
            <Text style={styles.hint}>Eaten {totals.kcal.toLocaleString()}</Text>
            <Text style={styles.hint}>Burned {burned.toLocaleString()}</Text>
            <Text style={styles.hint}>Net {net.toLocaleString()}</Text>
          </View>
        </View>
        <View style={{ marginTop: 14 }}>
          <MacroBar label="Protein" value={totals.p} goal={150} color="#b79cff" />
          <MacroBar label="Carbs" value={totals.c} goal={225} color="#ffb020" />
          <MacroBar label="Fat" value={totals.f} goal={67} color="#3ecf6e" />
        </View>
      </View>

      <View style={styles.card}>
        <Text style={{ color: colors.text, fontWeight: "700", fontSize: 16 }}>
          Water — {Math.round(waterMl / 29.5735)} fl oz today
        </Text>
        <View style={[styles.row, { flexWrap: "wrap" }]}>
          {WATER_QUICK.map((w) => (
            <Pressable key={w.label} style={styles.chip} onPress={() => addWater(today, w.ml)}>
              <Text style={styles.chipText}>{w.label}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={[styles.h2, { marginTop: 14 }]}>Coffee & tea</Text>
        <View style={[styles.row, { flexWrap: "wrap" }]}>
          {COFFEE_TEA.map((d) => (
            <Pressable
              key={d.name}
              style={styles.chip}
              onPress={() =>
                addEntry(today, {
                  meal: "snacks",
                  name: d.name,
                  kcal: d.kcal,
                  p: 0,
                  c: 0,
                  f: 0,
                })
              }
            >
              <Text style={styles.chipText}>{d.name}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {MEALS.map((meal) => {
        const mealEntries = entries.filter((e) => e.meal === meal);
        if (!mealEntries.length) return null;
        return (
          <View key={meal} style={styles.card}>
            <Text style={{ color: colors.text, fontWeight: "700", fontSize: 16 }}>
              {meal[0].toUpperCase() + meal.slice(1)} ·{" "}
              {dayTotals(mealEntries).kcal} Cal
            </Text>
            {mealEntries.map((e) => (
              <Pressable
                key={e.id}
                style={styles.entryRow}
                onLongPress={() =>
                  Alert.alert("Remove entry?", e.name, [
                    { text: "Cancel", style: "cancel" },
                    {
                      text: "Remove",
                      style: "destructive",
                      onPress: () => removeEntry(today, e.id),
                    },
                  ])
                }
              >
                <View style={{ flexShrink: 1 }}>
                  <Text style={styles.entryName}>{e.name}</Text>
                  {!!e.detail && <Text style={styles.entryDetail}>{e.detail}</Text>}
                </View>
                <Text style={styles.entryKcal}>{e.kcal}</Text>
              </Pressable>
            ))}
          </View>
        );
      })}
      <View style={{ height: 28 }} />
    </ScrollView>
  );
}

function MacroBar({
  label,
  value,
  goal,
  color,
}: {
  label: string;
  value: number;
  goal: number;
  color: string;
}) {
  const pct = Math.min(100, goal > 0 ? (value / goal) * 100 : 0);
  return (
    <View style={{ marginTop: 8 }}>
      <View style={[styles.row, { justifyContent: "space-between" }]}>
        <Text style={{ color: colors.text, fontWeight: "600" }}>{label}</Text>
        <Text style={styles.hint}>
          {Math.round(value)} / {goal} g
        </Text>
      </View>
      <View
        style={{
          height: 6,
          backgroundColor: colors.cardAlt,
          borderRadius: 3,
          marginTop: 4,
        }}
      >
        <View
          style={{ height: 6, width: `${pct}%`, backgroundColor: color, borderRadius: 3 }}
        />
      </View>
    </View>
  );
}
