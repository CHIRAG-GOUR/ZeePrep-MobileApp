import React from "react";
import { Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import { useAuthStore } from "../stores/auth-store";
import { C } from "../constants/tokens";
import type { User } from "../types";

export function timeGreeting(hour = new Date().getHours()) {
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 17) return "Good afternoon";
  if (hour >= 17 && hour < 21) return "Good evening";
  return "Good night";
}

/** How the dashboard addresses someone: students are "Kid", teachers "Sir"/"Ma'am" by gender. */
export function honorific(user?: Pick<User, "role" | "gender"> | null) {
  if (user?.role === "student") return "Kid";
  if (user?.role === "teacher") return user.gender === "female" ? "Ma'am" : user.gender === "male" ? "Sir" : "Sir/Ma'am";
  return "";
}

const PROFILE_ROUTE: Record<string, string> = { student: "/(tabs)/profile", teacher: "/(teacher)/profile" };

/** Profile photo + "Good morning, Kid" + name (or Login ID). Tapping the photo opens the profile. */
export function DashboardGreeting({ meta }: { meta?: string }) {
  const user = useAuthStore((s) => s.user);
  const router = useRouter();
  const photo = user?.avatarUrl || user?.photoURL || "";
  const hasPhoto = /^(https?:|file:|data:)/.test(photo);
  const who = user?.name || user?.loginId || "";
  const title = [timeGreeting(), honorific(user)].filter(Boolean).join(", ");

  return (
    <View style={styles.card}>
      <TouchableOpacity
        onPress={() => router.push((PROFILE_ROUTE[user?.role || ""] || "/(superadmin)/profile") as any)}
        accessibilityRole="button"
        accessibilityLabel="Open my profile"
        activeOpacity={0.8}
      >
        {hasPhoto ? (
          <Image source={{ uri: photo }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, styles.fallback]}>
            <Text style={styles.initial}>{(who || "Z").charAt(0).toUpperCase()}</Text>
          </View>
        )}
      </TouchableOpacity>
      <View style={styles.text}>
        <Text style={styles.greeting}>{title}</Text>
        {!!who && <Text style={styles.name} numberOfLines={1}>{who}</Text>}
        {!!meta && <Text style={styles.meta} numberOfLines={1}>{meta}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: C.white,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: C.slate200,
    marginBottom: 16,
  },
  avatar: { width: 52, height: 52, borderRadius: 26, borderWidth: 1.5, borderColor: C.primary },
  fallback: { backgroundColor: C.primary, alignItems: "center", justifyContent: "center" },
  initial: { fontSize: 22, fontWeight: "700", color: C.white },
  text: { flex: 1 },
  greeting: { fontSize: 14, fontWeight: "600", color: C.slate500 },
  name: { fontSize: 18, fontWeight: "800", color: C.primary, letterSpacing: -0.2, marginTop: 1 },
  meta: { fontSize: 12, color: C.slate500, marginTop: 3, fontWeight: "500" },
});
