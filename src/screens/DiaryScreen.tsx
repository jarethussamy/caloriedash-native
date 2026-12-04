import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { colors, styles } from "../theme";
import { dayKey, dayTotals, shiftKey, useStore } from "../store/useStore";

export default function DiaryScreen() {
  const history = useStore((s) => s.history);
  const [cursor, setCursor] = useState(dayKey());
  const entries = history[cursor] || [];
  const totals = useMemo(() => dayTotals(entries), [entries]);

  // Last 14 days summary strip
  const days = useMemo(() => {
    const out: Array<{ key: string; kcal: number; logged: boolean }> = [];
    let k = dayKey();
    for (let i = 0; i < 14; i++) {
      const list = history[k] || [];
      out.push({ key: k, kcal: dayTotals(list).kcal, logged: list.length > 0 });
      k = shiftKey(k, -1);
    }
    return out.reverse();
  }, [history]);

  return (
    <ScrollView style={styles.screen}>
      <Text style={styles.h1}>Diary</Text>
      <Text style={styles.hint}>Browse any day. Long-press an entry on Today to remove it.</Text>

      <View style={styles.card}>
        <Text style={{ color: colors.text, fontWeight: "700", marginBottom: 8 }}>
          Last 14 days
        </Text>
        {days.map((d) => (
          <Pressable
            key={d.key}
            style={styles.entryRow}
            onPress={() => setCursor(d.key)}
          >
            <Text
              style={{
                color: d.key === cursor ? colors.accent : colors.text,
                fontWeight: d.key === cursor ? "700" : "500",
              }}
            >
              {d.key}
            </Text>
            <Text style={styles.entryKcal}>
              {d.logged ? `${d.kcal} Cal` : "—"}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={[styles.row, { justifyContent: "space-between", marginTop: 16 }]}>
        <Pressable style={styles.btnSoft} onPress={() => setCursor(shiftKey(cursor, -1))}>
          <Text style={styles.btnSoftText}>‹ Prev</Text>
        </Pressable>
        <Text style={{ color: colors.text, fontWeight: "700" }}>{cursor}</Text>
        <Pressable style={styles.btnSoft} onPress={() => setCursor(shiftKey(cursor, 1))}>
          <Text style={styles.btnSoftText}>Next ›</Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <Text style={{ color: colors.text, fontWeight: "700", fontSize: 16 }}>
          {totals.kcal} Cal eaten · P {Math.round(totals.p)} · C {Math.round(totals.c)} · F{" "}
          {Math.round(totals.f)}
        </Text>
        {entries.length === 0 ? (
          <Text style={[styles.hint, { marginTop: 8 }]}>Nothing logged this day.</Text>
        ) : (
          entries.map((e) => (
            <View key={e.id} style={styles.entryRow}>
              <View style={{ flexShrink: 1 }}>
                <Text style={styles.entryName}>{e.name}</Text>
                <Text style={styles.entryDetail}>
                  {e.meal}
                  {e.detail ? ` · ${e.detail}` : ""}
                </Text>
              </View>
              <Text style={styles.entryKcal}>{e.kcal}</Text>
            </View>
          ))
        )}
      </View>
      <View style={{ height: 28 }} />
    </ScrollView>
  );
}
