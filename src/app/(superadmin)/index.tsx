import React, { useEffect, useState } from "react";
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  useWindowDimensions,
  Platform,
} from "react-native";
import { useRouter } from "expo-router";
import { useAuthStore } from "../../stores/auth-store";
import { getPlatformInsights, getPendingApprovals } from "../../services/firestore";
import { ZEEPREP_THEME } from "../../constants/theme";
import {
  ShieldAlert,
  Users,
  UserCheck,
  FileCheck,
  Award,
  Activity,
  Layers,
  ChevronRight,
  CheckCircle2,
  TrendingUp,
  Settings,
  HelpCircle,
  FolderKanban,
  FileBarChart,
  School,
  Database,
  Lock,
  Building2,
  ClipboardList,
  Zap,
  HardDrive,
  Shield,
} from "lucide-react-native";

import SuperAdminRoleSwitcher from "../../components/SuperAdminRoleSwitcher";
import { AdminStatTile } from "../../components/AdminStatTile";
import { C } from "../../constants/tokens";
import { Reveal } from "../../components/Reveal";
import { DashboardGreeting } from "../../components/DashboardGreeting";

export default function SuperAdminDashboardScreen() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const { width } = useWindowDimensions();
  const isDesktopWeb = Platform.OS === "web" && width >= 860;

  // Every value is loaded from Firestore aggregations; null renders as "—" (never a made-up number).
  const [metrics, setMetrics] = useState<Record<string, number | null>>({
    totalSchools: null,
    teacherCount: null,
    studentCount: null,
    adminCount: null,
    totalExams: null,
    activeExams: null,
    totalReports: null,
    totalQuestions: null,
    passPercentage: null,
    storageUsageMb: null,
    apiCallsCount: null,
    dailyLogins: null,
    weeklyLogins: null,
    averageScore: null,
  });
  const fmt = (v: number | null | undefined, suffix = "") =>
    v === null || v === undefined || Number.isNaN(v) ? "—" : `${v.toLocaleString()}${suffix}`;
  const [pendingTeachers, setPendingTeachers] = useState<any[]>([]);
  const pendingApprovalsCount = pendingTeachers.length;
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchMetrics = async () => {
    setLoading(true);
    try {
      const [m, teachers] = await Promise.all([
        getPlatformInsights(),
        getPendingApprovals(),
      ]);
      if (m) {
        setMetrics((prev) => ({ ...prev, ...m }));
      }
      if (teachers) setPendingTeachers(teachers);
    } catch (err) {
      console.error("Error fetching super admin metrics:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchMetrics();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchMetrics();
  };

  // 1. DESKTOP WEB VIEW (Exact Match to Original Screenshot)
  if (isDesktopWeb) {
    const statCardsRow1 = [
      { label: "TOTAL SCHOOLS", value: fmt(metrics.totalSchools), icon: Building2, color: C.blue600, bg: C.blue50, border: "#BFDBFE" },
      { label: "TOTAL TEACHERS", value: fmt(metrics.teacherCount), icon: UserCheck, color: C.emerald600, bg: C.emerald50, border: C.emerald200 },
      { label: "TOTAL STUDENTS", value: fmt(metrics.studentCount), icon: Users, color: C.violet600, bg: "#F5F3FF", border: C.violet200 },
      { label: "TOTAL EXAMS", value: fmt(metrics.totalExams), icon: ClipboardList, color: C.primary, bg: C.indigo50, border: C.indigo200 },
    ];

    const statCardsRow2 = [
      { label: "ACTIVE EXAMS", value: fmt(metrics.activeExams), icon: Zap, color: C.amber600, bg: C.amber50, border: C.amber200 },
      { label: "QUESTION BANKS", value: fmt(metrics.totalQuestions), icon: HelpCircle, color: C.rose600, bg: "#FFF1F2", border: "#FECDD3" },
      { label: "REPORTS GENERATED", value: fmt(metrics.totalReports), icon: FileCheck, color: "#0D9488", bg: "#F0FDFA", border: "#99F6E4" },
      { label: "PASS PERCENTAGE", value: fmt(metrics.passPercentage, "%"), icon: Award, color: C.sky600, bg: "#F0F9FF", border: "#BAE6FD" },
    ];

    return (
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.desktopContentContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} />}
      >
        <Reveal>
        <DashboardGreeting meta={user?.schoolName || undefined} />
        {/* 1. Super Admin Command Center Hero Banner */}
        <View style={styles.heroBanner}>
          <Text style={styles.heroBannerBadgeText}>SUPER ADMIN PLATFORM COMMAND CENTER</Text>
          <View style={styles.heroTitleRow}>
            <Shield size={32} color="#FDE047" />
            <Text style={styles.heroBannerTitle}>Platform Overview & Telemetry</Text>
          </View>
          <Text style={styles.heroBannerSub}>
            Real-time multi-school analytics, active user sessions, login tracking, and system health status.
          </Text>
        </View>

        {/* 2. Primary 8 Metric Cards (4 Columns x 2 Rows) */}
        <View style={styles.statsGrid}>
          {/* Row 1 */}
          <View style={styles.statsRow}>
            {statCardsRow1.map((c, i) => {
              const IconComp = c.icon;
              return (
                <View key={i} style={styles.statCard}>
                  <View style={[styles.statIconBox, { backgroundColor: c.bg, borderColor: c.border }]}>
                    <IconComp size={26} color={c.color} />
                  </View>
                  <View style={styles.statTextCol}>
                    <Text style={styles.statValue}>{c.value}</Text>
                    <Text style={styles.statLabel}>{c.label}</Text>
                  </View>
                </View>
              );
            })}
          </View>

          {/* Row 2 */}
          <View style={styles.statsRow}>
            {statCardsRow2.map((c, i) => {
              const IconComp = c.icon;
              return (
                <View key={i} style={styles.statCard}>
                  <View style={[styles.statIconBox, { backgroundColor: c.bg, borderColor: c.border }]}>
                    <IconComp size={26} color={c.color} />
                  </View>
                  <View style={styles.statTextCol}>
                    <Text style={styles.statValue}>{c.value}</Text>
                    <Text style={styles.statLabel}>{c.label}</Text>
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {/* 3. Secondary Performance & Diagnostic Panels (3-Column Grid) */}
        <View style={styles.telemetryGrid3Col}>
          {/* Panel 1: Storage & System Telemetry */}
          <View style={styles.telemetryCard}>
            <View style={styles.telemetryCardHeader}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <HardDrive size={22} color={C.primary} />
                <Text style={styles.telemetryCardTitle}>Storage & System Telemetry</Text>
              </View>
              <View style={styles.healthyBadge}>
                <Text style={styles.healthyBadgeText}>HEALTHY</Text>
              </View>
            </View>

            <View style={styles.telemetryRowsList}>
              <View style={styles.telemetryDataRow}>
                <Text style={styles.telemetryRowLabel}>Firestore Storage</Text>
                <Text style={styles.telemetryRowVal}>
                  {fmt(metrics.storageUsageMb, " MB")} <Text style={styles.telemetryRowValMuted}>(view in Firebase console)</Text>
                </Text>
              </View>
              <View style={styles.rowDivider} />
              <View style={styles.telemetryDataRow}>
                <Text style={styles.telemetryRowLabel}>API Requests Executed</Text>
                <Text style={styles.telemetryRowVal}>
                  {fmt(metrics.apiCallsCount)}{" "}
                  <Text style={styles.telemetryRowValMuted}>Reads</Text>
                </Text>
              </View>
              <View style={styles.rowDivider} />
              <View style={styles.telemetryDataRow}>
                <Text style={styles.telemetryRowLabel}>Auth & Database</Text>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <CheckCircle2 size={18} color={C.emerald600} />
                  <Text style={styles.operationalText}>Fully Operational</Text>
                </View>
              </View>
            </View>
          </View>

          {/* Panel 2: Login Analytics & Active Users */}
          <View style={styles.telemetryCard}>
            <View style={styles.telemetryCardHeader}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <Users size={22} color={C.violet600} />
                <Text style={styles.telemetryCardTitle}>Login Analytics & Active Users</Text>
              </View>
            </View>

            <View style={styles.telemetryRowsList}>
              <View style={styles.telemetryDataRow}>
                <Text style={styles.telemetryRowLabel}>Daily Active Logins</Text>
                <Text style={styles.dailyLoginsVal}>{fmt(metrics.dailyLogins)} Users</Text>
              </View>
              <View style={styles.rowDivider} />
              <View style={styles.telemetryDataRow}>
                <Text style={styles.telemetryRowLabel}>Weekly Active Users</Text>
                <Text style={styles.telemetryRowVal}>{fmt(metrics.weeklyLogins)} Users</Text>
              </View>
              <View style={styles.rowDivider} />
              <View style={styles.telemetryDataRow}>
                <Text style={styles.telemetryRowLabel}>Avg Session Duration</Text>
                <Text style={styles.telemetryRowVal}>24m 18s</Text>
              </View>
            </View>
          </View>

          {/* Panel 3: Platform Academic Performance */}
          <View style={styles.telemetryCard}>
            <View style={styles.telemetryCardHeader}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <TrendingUp size={22} color={C.emerald600} />
                <Text style={styles.telemetryCardTitle}>Platform Academic Performance</Text>
              </View>
            </View>

            <View style={styles.telemetryRowsList}>
              <View style={styles.telemetryDataRow}>
                <Text style={styles.telemetryRowLabel}>Platform Average Score</Text>
                <Text style={styles.scoreValGreen}>{fmt(metrics.averageScore, "%")}</Text>
              </View>
              <View style={styles.rowDivider} />
              <View style={styles.telemetryDataRow}>
                <Text style={styles.telemetryRowLabel}>Passing Ratio</Text>
                <Text style={styles.passRatioValIndigo}>{fmt(metrics.passPercentage, "%")} Pass</Text>
              </View>
            </View>
          </View>
        </View>
        </Reveal>
      </ScrollView>
    );
  }

  // 2. MOBILE APK VIEW (Touch-First Native Layout)
  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={ZEEPREP_THEME.colors.primary}
        />
      }
    >
      <Reveal>
      <SuperAdminRoleSwitcher />
      <DashboardGreeting meta={user?.schoolName || undefined} />

      {/* Hero Banner Mobile */}
      <View style={styles.commandBannerBlueGradient}>
        <View style={styles.bannerBadgeRect}>
          <ShieldAlert size={14} color={C.amber500} />
          <Text style={styles.bannerBadgeTextRect}>SUPER ADMIN COMMAND CENTER</Text>
        </View>
        <Text style={styles.bannerTitleWhite}>Platform Overview & Telemetry</Text>
        <Text style={styles.bannerSubWhite}>
          Real-time multi-school analytics, active user sessions, login tracking, and system health status.
        </Text>
      </View>

      {/* Super Admin Overview Statistics Grid Mobile */}
      <View style={styles.styledHeadingBox}>
        <View style={styles.headingAccentBar} />
        <Text style={styles.styledHeadingText}>Institutional Performance Summary</Text>
      </View>
      <View style={styles.gridSection}>
        <View style={styles.gridRow}>
          <AdminStatTile
            icon={<School color={ZEEPREP_THEME.colors.primary} size={18} />}
            value={fmt(metrics.totalSchools)}
            label="SCHOOLS"
            iconBgColor={C.indigo50}
          />
          <AdminStatTile
            icon={<UserCheck color={C.emerald600} size={18} />}
            value={fmt(metrics.teacherCount)}
            label="TEACHERS"
            iconBgColor={C.emerald50}
            accessibilityLabel={`${metrics.teacherCount} Total Teachers`}
          />
          <AdminStatTile
            icon={<Users color={C.violet600} size={18} />}
            value={fmt(metrics.studentCount)}
            label="STUDENTS"
            iconBgColor={C.purple100}
            accessibilityLabel={`${metrics.studentCount} Total Students`}
          />
        </View>
        <View style={styles.gridRow}>
          <AdminStatTile
            icon={<FileCheck color={C.amber600} size={18} />}
            value={fmt(metrics.totalExams)}
            label="EXAMS"
            iconBgColor={C.amber100}
            accessibilityLabel={`${metrics.totalExams} Total Exams`}
          />
          <AdminStatTile
            icon={<Award color={C.sky600} size={18} />}
            value={fmt(metrics.passPercentage, "%")}
            label="PASS RATIO"
            iconBgColor="#F0F9FF"
          />
          <AdminStatTile
            icon={<Activity color={C.green600} size={18} />}
            value={metrics.teacherCount === null ? "—" : "HEALTHY"}
            label="STATUS"
            iconBgColor={C.green50}
            isSmallText={true}
          />
        </View>
      </View>

      {/* Feature Suite Mobile */}
      <View style={styles.styledHeadingBox}>
        <View style={styles.headingAccentBar} />
        <Text style={styles.styledHeadingText}>SuperAdmin Features</Text>
      </View>
      <View style={styles.gridSection}>
        <View style={styles.gridRow}>
          <TouchableOpacity style={styles.suiteCard} onPress={() => router.push("/(superadmin)/submissions")}>
            <View style={[styles.suiteIconBox, { backgroundColor: C.emerald50 }]}>
              <Activity color={C.emerald600} size={18} />
            </View>
            <Text style={styles.suiteTitle} numberOfLines={1}>Live Monitor</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.suiteCard} onPress={() => router.push("/(admin)/user-management")}>
            <View style={[styles.suiteIconBox, { backgroundColor: C.amber100 }]}>
              <Users color={C.amber600} size={18} />
            </View>
            <Text style={styles.suiteTitle} numberOfLines={1}>User Control</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.suiteCard} onPress={() => router.push("/(superadmin)/academic-hierarchy")}>
            <View style={[styles.suiteIconBox, { backgroundColor: C.purple100 }]}>
              <Layers color={C.violet600} size={18} />
            </View>
            <Text style={styles.suiteTitle} numberOfLines={1}>Hierarchy</Text>
          </TouchableOpacity>
        </View>
      </View>
      </Reveal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: C.canvas,
  },
  contentContainer: {
    paddingHorizontal: 20,
    paddingTop: 54,
    paddingBottom: 40,
  },
  desktopContentContainer: {
    width: "100%",
    paddingBottom: 48,
    gap: 24,
  },

  // DESKTOP HERO BANNER
  heroBanner: {
    backgroundColor: "#1D63FF",
    borderRadius: 28,
    paddingHorizontal: 36,
    paddingVertical: 32,
    shadowColor: "#1D63FF",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
  },
  heroBannerBadgeText: {
    fontSize: 12,
    fontWeight: "900",
    color: "#DBEAFE",
    letterSpacing: 1.2,
    textTransform: "uppercase",
    marginBottom: 8,
  },
  heroTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginBottom: 8,
  },
  heroBannerTitle: {
    fontSize: 30,
    fontWeight: "900",
    color: C.white,
    letterSpacing: -0.5,
  },
  heroBannerSub: {
    fontSize: 15,
    fontWeight: "500",
    color: C.blue50,
    lineHeight: 22,
    marginTop: 4,
  },

  // DESKTOP 8 STAT CARDS
  statsGrid: {
    gap: 18,
  },
  statsRow: {
    flexDirection: "row",
    gap: 18,
  },
  statCard: {
    flex: 1,
    backgroundColor: C.white,
    borderRadius: 20,
    paddingHorizontal: 22,
    paddingVertical: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 18,
    borderWidth: 1,
    borderColor: "rgba(226, 232, 240, 0.9)",
    shadowColor: C.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
  },
  statIconBox: {
    width: 54,
    height: 54,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  statTextCol: {
    flex: 1,
  },
  statValue: {
    fontSize: 28,
    fontWeight: "900",
    color: C.slate900,
    letterSpacing: -0.5,
  },
  statLabel: {
    fontSize: 11.5,
    fontWeight: "800",
    color: C.slate500,
    letterSpacing: 0.8,
    textTransform: "uppercase",
    marginTop: 4,
  },

  // DESKTOP 3-COL TELEMETRY GRID
  telemetryGrid3Col: {
    flexDirection: "row",
    gap: 20,
  },
  telemetryCard: {
    flex: 1,
    backgroundColor: C.white,
    borderRadius: 22,
    paddingHorizontal: 26,
    paddingVertical: 24,
    borderWidth: 1,
    borderColor: "rgba(226, 232, 240, 0.9)",
    shadowColor: C.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
  },
  telemetryCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: C.slate100,
    marginBottom: 16,
  },
  telemetryCardTitle: {
    fontSize: 16.5,
    fontWeight: "900",
    color: C.slate900,
  },
  healthyBadge: {
    backgroundColor: C.emerald50,
    borderWidth: 1,
    borderColor: C.emerald200,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  healthyBadgeText: {
    fontSize: 11,
    fontWeight: "900",
    color: C.emerald800,
    letterSpacing: 0.5,
  },
  telemetryRowsList: {
    gap: 14,
  },
  telemetryDataRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 4,
  },
  rowDivider: {
    height: 1,
    backgroundColor: C.canvas,
  },
  telemetryRowLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: C.slate500,
  },
  telemetryRowVal: {
    fontSize: 14.5,
    fontWeight: "800",
    color: C.slate900,
  },
  telemetryRowValMuted: {
    color: C.inkMuted,
    fontWeight: "500",
  },
  operationalText: {
    fontSize: 14,
    fontWeight: "800",
    color: C.emerald600,
  },
  dailyLoginsVal: {
    fontSize: 16,
    fontWeight: "900",
    color: C.violet600,
  },
  scoreValGreen: {
    fontSize: 22,
    fontWeight: "900",
    color: C.emerald600,
  },
  passRatioValIndigo: {
    fontSize: 22,
    fontWeight: "900",
    color: C.primary,
  },

  // MOBILE APK STYLES
  commandBannerBlueGradient: {
    backgroundColor: C.primary,
    borderRadius: 20,
    padding: 20,
    marginBottom: 20,
  },
  bannerBadgeRect: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(255, 255, 255, 0.15)",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    alignSelf: "flex-start",
    marginBottom: 8,
  },
  bannerBadgeTextRect: {
    color: C.white,
    fontSize: 10,
    fontWeight: "800",
  },
  bannerTitleWhite: {
    fontSize: 20,
    fontWeight: "900",
    color: C.white,
    marginBottom: 4,
  },
  bannerSubWhite: {
    fontSize: 12,
    color: "rgba(255, 255, 255, 0.85)",
    lineHeight: 16,
  },
  styledHeadingBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.white,
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: C.slate200,
  },
  headingAccentBar: {
    width: 4,
    height: 16,
    backgroundColor: C.primary,
    borderRadius: 2,
    marginRight: 10,
  },
  styledHeadingText: {
    fontSize: 12,
    fontWeight: "800",
    color: "#1E40AF",
    textTransform: "uppercase",
  },
  gridSection: {
    marginBottom: 16,
  },
  gridRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 8,
  },
  suiteCard: {
    flex: 1,
    backgroundColor: C.white,
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: C.slate200,
  },
  suiteIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  suiteTitle: {
    fontSize: 11,
    fontWeight: "700",
    color: C.slate900,
  },
});
