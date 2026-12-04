import React from "react";
import { Tabs } from "expo-router";
import { Text } from "react-native";
import { colors } from "../../src/theme";

const icon = (glyph: string) =>
  function TabIcon({ color }: { color: unknown }) {
    return <Text style={{ color: color as string, fontSize: 20 }}>{glyph}</Text>;
  };

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.card },
        headerTintColor: colors.text,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.line },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Today", tabBarIcon: icon("🏠") }} />
      <Tabs.Screen name="add" options={{ title: "Add", tabBarIcon: icon("＋") }} />
      <Tabs.Screen name="scan" options={{ title: "Scan", tabBarIcon: icon("📷") }} />
      <Tabs.Screen name="diary" options={{ title: "Diary", tabBarIcon: icon("📖") }} />
      <Tabs.Screen name="track" options={{ title: "Track", tabBarIcon: icon("💧") }} />
      <Tabs.Screen name="more" options={{ title: "More", tabBarIcon: icon("•••") }} />
    </Tabs>
  );
}
