import React, { useState, useCallback } from "react";
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
  TouchableOpacity,
} from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import { useAuthStore } from "../../stores/auth-store";
import { getTeacherReports } from "../../services/firestore";
import type { Report } from "../../types";
import { ZEEPREP_THEME } from "../../constants/theme";
import { Users, FileCheck, Award, Clock } from "lucide-react-native";

import { AppHeader } from "../../components/AppHeader";
import { C } from "../../constants/tokens";

export default function TeacherSubmissionsScreen() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const fetchReports = async () => {
    if (!user) return;
    setLoading(true);
    try {
      setLoadError(null);
      const data = await getTeacherReports(user);
      setReports(data);
    } catch (err: any) {
      console.error("Error loading submissions:", err);
      setLoadError(
        String(err?.code || "").includes("permission-denied")
          ? "Your account is not authorised to view these reports. Ask an administrator to check your assigned classes."
          : "Could not load submissions. Check your connection and pull down to retry."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchReports();
    }, [user])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchReports();
  };

  return (
    <View style={styles.container}>
      <AppHeader
        title="Live Student Submissions"
        subtitle="Real-time attempt scores and completion diagnostics"
      />
      {loadError && (
        <View
          accessibilityRole="alert"
          style={{ marginHorizontal: 16, marginTop: 12, padding: 12, borderRadius: 10, backgroundColor: C.red50, borderWidth: 1, borderColor: C.red200 }}
        >
          <Text style={{ color: C.red800, fontSize: 13, fontWeight: "600" }}>{loadError}</Text>
          <TouchableOpacity onPress={() => fetchReports()} accessibilityRole="button" style={{ marginTop: 8, alignSelf: "flex-start", paddingVertical: 6, paddingHorizontal: 12, borderRadius: 8, backgroundColor: C.red800 }}>
            <Text style={{ color: C.white, fontWeight: "700", fontSize: 12 }}>Retry</Text>
          </TouchableOpacity>
        </View>
      )}

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={ZEEPREP_THEME.colors.primary}
          />
        }
      >
        {loading ? (
          <ActivityIndicator color={ZEEPREP_THEME.colors.primary} style={{ marginTop: 40 }} />
        ) : reports.length > 0 ? (
          reports.map((r) => (
            <TouchableOpacity
              key={r.id}
              style={styles.card}
              onPress={() => router.push(`/results/${r.id}` as any)}
              activeOpacity={0.85}
            >
              <View style={styles.cardHeader}>
                <Text style={styles.studentName}>{r.studentName || "Student Attempt"}</Text>
                <View
                  style={[
                    styles.scorePill,
                    { backgroundColor: r.passed ? C.emerald50 : C.red50 },
                  ]}
                >
                  <Text
                    style={[
                      styles.scoreText,
                      { color: r.passed ? C.emerald600 : C.red600 },
                    ]}
                  >
                    {r.percentage}%
                  </Text>
                </View>
              </View>

              <Text style={styles.examTitle}>{r.examTitle || "Assessment"}</Text>
              <Text style={styles.metaText}>
                Grade {r.grade || "10"} • Score: {r.obtainedMarks} / {r.totalMarks} • Time: {Math.floor((r.timeSpentSeconds || 0) / 60)} mins
              </Text>
            </TouchableOpacity>
          ))
        ) : (
          <View style={styles.emptyBox}>
            <Users size={40} color={ZEEPREP_THEME.colors.textMuted} />
            <Text style={styles.emptyTitle}>No Submissions Recorded</Text>
            <Text style={styles.emptySubtitle}>Student attempts will populate here in real-time.</Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ZEEPREP_THEME.colors.background,
  },
  header: {
    paddingTop: 54,
    paddingHorizontal: 20,
    paddingBottom: 16,
    backgroundColor: ZEEPREP_THEME.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: ZEEPREP_THEME.colors.border,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: ZEEPREP_THEME.colors.textPrimary,
  },
  headerSubtitle: {
    fontSize: 12,
    color: ZEEPREP_THEME.colors.textSecondary,
    marginTop: 2,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: ZEEPREP_THEME.colors.surface,
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: ZEEPREP_THEME.colors.border,
    shadowColor: C.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.02,
    shadowRadius: 6,
    elevation: 1,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  studentName: {
    fontSize: 16,
    fontWeight: "700",
    color: ZEEPREP_THEME.colors.textPrimary,
  },
  scorePill: {
    backgroundColor: ZEEPREP_THEME.colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  scoreText: {
    fontSize: 13,
    fontWeight: "800",
    color: ZEEPREP_THEME.colors.primary,
  },
  examTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: ZEEPREP_THEME.colors.textSecondary,
    marginBottom: 4,
  },
  metaText: {
    fontSize: 12,
    color: ZEEPREP_THEME.colors.textMuted,
  },
  emptyBox: {
    backgroundColor: ZEEPREP_THEME.colors.surface,
    borderRadius: 18,
    padding: 32,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: ZEEPREP_THEME.colors.border,
    marginTop: 20,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: ZEEPREP_THEME.colors.textPrimary,
  },
  emptySubtitle: {
    fontSize: 13,
    color: ZEEPREP_THEME.colors.textSecondary,
    textAlign: "center",
  },
});
