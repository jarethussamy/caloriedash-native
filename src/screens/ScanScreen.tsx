import React, { useRef, useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import * as FileSystem from "expo-file-system";
import { colors, styles } from "../theme";
import { dayKey, defaultMeal, useStore } from "../store/useStore";
import { aiScanMeal, lookupBarcode, type ScanItem } from "../lib/scan";

/**
 * Scan: live barcode scanning (expo-camera; on iOS it uses Apple's
 * Vision/AVFoundation barcode engines) + AI meal photo scan through
 * the existing ai-scan function. Barcode hits log straight from
 * Open Food Facts, exactly like the web app's flow.
 */
export default function ScanScreen() {
  const premium = useStore((s) => s.premium);
  const addEntry = useStore((s) => s.addEntry);
  const [permission, requestPermission] = useCameraPermissions();
  const [cameraOn, setCameraOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<ScanItem[]>([]);
  const lastCode = useRef<string>("");
  const today = dayKey();

  const onBarcode = async ({ data }: { data: string }) => {
    if (!data || data === lastCode.current || busy) return;
    lastCode.current = data;
    setBusy(true);
    try {
      const hit = await lookupBarcode(data);
      if (!hit) {
        Alert.alert("Barcode", "That product isn't in Open Food Facts yet.");
        return;
      }
      Alert.alert(hit.name, `${hit.kcal} Cal per serving. Log it?`, [
        { text: "Cancel", style: "cancel" },
        {
          text: "Log it",
          onPress: () =>
            addEntry(today, {
              meal: defaultMeal(),
              name: hit.name,
              detail: hit.servingGrams ? `${hit.servingGrams} g serving` : "1 serving",
              kcal: hit.kcal,
              p: hit.p,
              c: hit.c,
              f: hit.f,
              grams: hit.servingGrams ?? undefined,
            }),
        },
      ]);
    } finally {
      setBusy(false);
      setTimeout(() => (lastCode.current = ""), 2500);
    }
  };

  const photoScan = async () => {
    if (!premium) {
      Alert.alert("Premium", "AI photo scanning is part of CalorieDash Premium.");
      return;
    }
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 1,
    });
    if (picked.canceled || !picked.assets?.length) return;
    setBusy(true);
    try {
      // Match the web app's compression: meal photos at 768px, q0.80.
      const shot = await ImageManipulator.manipulateAsync(
        picked.assets[0].uri,
        [{ resize: { width: 768 } }],
        { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG },
      );
      const b64 = await FileSystem.readAsStringAsync(shot.uri, {
        encoding: "base64" as FileSystem.EncodingType,
      });
      const items = await aiScanMeal(b64);
      if (!items.length) {
        Alert.alert("AI scan", "No foods recognized in that photo. Try a closer shot.");
        return;
      }
      setResults(items);
    } catch (e: any) {
      Alert.alert("AI scan", e?.message || "Scan failed. Check your connection.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView style={styles.screen}>
      <Text style={styles.h1}>Scan</Text>

      <View style={styles.card}>
        <Text style={{ color: colors.text, fontWeight: "700", fontSize: 16 }}>
          Barcode
        </Text>
        {!permission?.granted ? (
          <>
            <Text style={styles.hint}>
              CalorieDash uses the camera only while you scan — photos are
              never stored.
            </Text>
            <Pressable style={[styles.btn, { marginTop: 10 }]} onPress={requestPermission}>
              <Text style={styles.btnText}>Allow camera</Text>
            </Pressable>
          </>
        ) : cameraOn ? (
          <>
            <View
              style={{
                height: 300,
                borderRadius: 12,
                overflow: "hidden",
                marginTop: 10,
              }}
            >
              <CameraView
                style={{ flex: 1 }}
                facing="back"
                barcodeScannerSettings={{
                  barcodeTypes: ["ean13", "ean8", "upc_a", "upc_e", "code128", "qr"],
                }}
                onBarcodeScanned={onBarcode}
              />
            </View>
            <Pressable
              style={[styles.btnSoft, { marginTop: 10 }]}
              onPress={() => setCameraOn(false)}
            >
              <Text style={styles.btnSoftText}>Stop camera</Text>
            </Pressable>
          </>
        ) : (
          <Pressable style={[styles.btn, { marginTop: 10 }]} onPress={() => setCameraOn(true)}>
            <Text style={styles.btnText}>Start barcode scan</Text>
          </Pressable>
        )}
      </View>

      <View style={styles.card}>
        <Text style={{ color: colors.text, fontWeight: "700", fontSize: 16 }}>
          AI meal photo {premium ? "" : "· Premium"}
        </Text>
        <Text style={styles.hint}>
          Snap or pick a meal photo — the AI estimates each item, grounded
          against the food database where it can.
        </Text>
        <Pressable
          style={[styles.btn, { marginTop: 10, opacity: busy ? 0.6 : 1 }]}
          disabled={busy}
          onPress={photoScan}
        >
          <Text style={styles.btnText}>{busy ? "Working…" : "Scan a meal photo"}</Text>
        </Pressable>
        {results.map((it, i) => (
          <Pressable
            key={`${it.name}-${i}`}
            style={styles.entryRow}
            onPress={() =>
              addEntry(today, {
                meal: defaultMeal(),
                name: it.name,
                detail: it.portion || undefined,
                kcal: it.kcal,
                p: it.p,
                c: it.c,
                f: it.f,
              })
            }
          >
            <View style={{ flexShrink: 1 }}>
              <Text style={styles.entryName}>{it.name}</Text>
              {!!it.portion && <Text style={styles.entryDetail}>{it.portion} · tap to log</Text>}
            </View>
            <Text style={styles.entryKcal}>{it.kcal}</Text>
          </Pressable>
        ))}
      </View>
      <View style={{ height: 28 }} />
    </ScrollView>
  );
}
