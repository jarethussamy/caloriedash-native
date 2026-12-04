import React, { useMemo, useState } from "react";
import {
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { colors, styles } from "../theme";
import { FOOD_COUNTS, scaleFood, searchFoods } from "../data/foods";
import { dayKey, defaultMeal, useStore } from "../store/useStore";
import type { FoodItem } from "../types";

/**
 * Add food: bundled-database search (built-in + Premium restaurant /
 * packaged), portion editor, quick add. Barcode and AI photo scan
 * plug into this screen (camera module + the existing ai-scan
 * Supabase function) — see scan.ts.
 */
export default function AddScreen() {
  const premium = useStore((s) => s.premium);
  const addEntry = useStore((s) => s.addEntry);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<FoodItem | null>(null);
  const [grams, setGrams] = useState("");
  const [qaName, setQaName] = useState("");
  const [qaKcal, setQaKcal] = useState("");

  const results = useMemo(() => searchFoods(query), [query]);
  const today = dayKey();

  const logFood = (item: FoodItem, g: number) => {
    const scaled = scaleFood(item, g);
    addEntry(today, {
      meal: defaultMeal(),
      name: item.brand ? `${item.brand} ${item.name}` : item.name,
      detail: `${g} g · ${item.portion.unit}`,
      kcal: scaled.kcal,
      p: scaled.p,
      c: scaled.c,
      f: scaled.f,
      grams: g,
    });
    setSelected(null);
    setGrams("");
    Alert.alert("Logged", `${item.name} — ${scaled.kcal} Cal`);
  };

  return (
    <ScrollView style={styles.screen} keyboardShouldPersistTaps="handled">
      <Text style={styles.h1}>Add food</Text>
      <Text style={styles.hint}>
        Built-in database of {FOOD_COUNTS.builtin} foods
        {premium
          ? ` plus ${FOOD_COUNTS.restaurants} chain & packaged favorites.`
          : `. Premium unlocks ${FOOD_COUNTS.restaurants} chain & packaged favorites.`}
      </Text>
      <TextInput
        style={styles.input}
        placeholder="Search foods… (try “olipop”)"
        placeholderTextColor={colors.muted}
        value={query}
        onChangeText={setQuery}
        autoCorrect={false}
      />

      {selected ? (
        <View style={styles.card}>
          <Text style={{ color: colors.text, fontSize: 17, fontWeight: "700" }}>
            {selected.brand ? `${selected.brand} ` : ""}
            {selected.name}
          </Text>
          <Text style={styles.hint}>
            {selected.perPortion.kcal} Cal per {selected.portion.unit} (
            {selected.portion.grams} g) · P {selected.perPortion.p} · C{" "}
            {selected.perPortion.c} · F {selected.perPortion.f}
          </Text>
          <TextInput
            style={styles.input}
            placeholder={`Grams (default ${selected.portion.grams})`}
            placeholderTextColor={colors.muted}
            keyboardType="numeric"
            value={grams}
            onChangeText={setGrams}
          />
          <View style={[styles.row, { marginTop: 12, gap: 8 }]}>
            <Pressable
              style={[styles.btn, { flex: 1 }]}
              onPress={() =>
                logFood(selected, Number(grams) || selected.portion.grams)
              }
            >
              <Text style={styles.btnText}>Add entry</Text>
            </Pressable>
            <Pressable style={styles.btnSoft} onPress={() => setSelected(null)}>
              <Text style={styles.btnSoftText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item, i) => `${item.brand || ""}-${item.name}-${i}`}
          scrollEnabled={false}
          renderItem={({ item }) => {
            const locked = item.source === "restaurant" && !premium;
            return (
              <Pressable
                style={styles.entryRow}
                onPress={() => {
                  if (locked) {
                    Alert.alert(
                      "Premium",
                      "Chain & packaged foods are part of CalorieDash Premium.",
                    );
                    return;
                  }
                  setSelected(item);
                  setGrams(String(item.portion.grams));
                }}
              >
                <View style={{ flexShrink: 1 }}>
                  <Text style={styles.entryName}>
                    {item.brand ? `${item.brand} ` : ""}
                    {item.name}
                    {locked ? " 🔒" : ""}
                  </Text>
                  <Text style={styles.entryDetail}>{item.portion.unit}</Text>
                </View>
                <Text style={styles.entryKcal}>{item.perPortion.kcal}</Text>
              </Pressable>
            );
          }}
          ListEmptyComponent={
            query ? (
              <Text style={[styles.hint, { marginTop: 12 }]}>
                No matches in the bundled database. Try fewer words, or use
                Quick add below.
              </Text>
            ) : undefined
          }
        />
      )}

      <View style={styles.card}>
        <Text style={{ color: colors.text, fontWeight: "700", fontSize: 16 }}>
          Quick add
        </Text>
        <TextInput
          style={styles.input}
          placeholder="Name"
          placeholderTextColor={colors.muted}
          value={qaName}
          onChangeText={setQaName}
        />
        <TextInput
          style={styles.input}
          placeholder="Calories (Cal)"
          placeholderTextColor={colors.muted}
          keyboardType="numeric"
          value={qaKcal}
          onChangeText={setQaKcal}
        />
        <Pressable
          style={[styles.btn, { marginTop: 12 }]}
          onPress={() => {
            const kcal = Number(qaKcal);
            if (!qaName.trim() || Number.isNaN(kcal) || kcal < 0) {
              Alert.alert("Quick add", "Enter a name and calories (0 or more).");
              return;
            }
            addEntry(today, {
              meal: defaultMeal(),
              name: qaName.trim(),
              kcal,
              p: 0,
              c: 0,
              f: 0,
            });
            setQaName("");
            setQaKcal("");
            Alert.alert("Logged", `${qaName.trim()} — ${kcal} Cal`);
          }}
        >
          <Text style={styles.btnText}>Add to today</Text>
        </Pressable>
      </View>
      <View style={{ height: 28 }} />
    </ScrollView>
  );
}
