import React, { useEffect, useRef, useState } from "react";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useAuthStore } from "../stores/auth-store";
import { View, ActivityIndicator, LogBox, Platform, Text, TouchableOpacity } from "react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { initAuthListener } from "../services/auth";
import { ZEEPREP_THEME } from "../constants/theme";
import * as SplashScreen from "expo-splash-screen";

import { MobileWebShell } from "../components/MobileWebShell";
import { ZeePrepLaunchScreen } from "../components/ZeePrepLaunchScreen";
import { ZeePrepAlertModal } from "../components/ZeePrepAlertModal";

import { configureScreenSecurity } from "../utils/security-helper";
import { installCrashHandler, reportCrash, setCrashRoute } from "../services/crash-report";
import * as Notifications from "expo-notifications";
import { routeForNotification } from "../services/push";
import type { ErrorBoundaryProps } from "expo-router";
import { C } from "../constants/tokens";

installCrashHandler();

// Shown instead of a white screen when any screen throws while rendering; the error is reported.
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => reportCrash(error, false), [error]);
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24, backgroundColor: C.canvas }}>
      <Text style={{ fontSize: 18, fontWeight: "800", color: C.ink, marginBottom: 8 }}>Something went wrong</Text>
      <Text style={{ fontSize: 14, color: C.slate500, textAlign: "center", marginBottom: 20 }}>
        The problem has been reported. Please try again.
      </Text>
      <TouchableOpacity
        onPress={retry}
        accessibilityRole="button"
        style={{ backgroundColor: C.primary, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12 }}
      >
        <Text style={{ color: C.white, fontWeight: "700" }}>Try again</Text>
      </TouchableOpacity>
    </View>
  );
}

// Suppress non-critical warnings in production
LogBox.ignoreLogs(["Setting a timer", "AsyncStorage"]);

// Prevent splash screen from auto-hiding during initialization
SplashScreen.preventAutoHideAsync().catch(() => {});

const queryClient = new QueryClient();

export default function RootLayout() {
  const { user, isAuthenticated, isLoading } = useAuthStore();
  const segments = useSegments();
  const router = useRouter();
  const [showLaunchAnim, setShowLaunchAnim] = useState(Platform.OS !== "web");

  // Dynamically configure Screen Security based on User Role (SuperAdmin vs Others)
  useEffect(() => {
    configureScreenSecurity(user?.role);
    if (Platform.OS === "web" && typeof document !== "undefined") {
      document.title = "ZeePrep — Smart LMS & NTA CBT Prep Platform";
    }
  }, [user?.role]);

  // Initialize Firebase auth listener + safety timeout
  useEffect(() => {
    const unsub = initAuthListener();

    // CRITICAL: Force isLoading to false after 3s max to prevent ANR
    const safetyTimer = setTimeout(() => {
      if (useAuthStore.getState().isLoading) {
        console.warn("ZeePrep: Auth loading timeout, forcing ready state");
        useAuthStore.setState({ isLoading: false });
      }
    }, 3000);

    return () => {
      clearTimeout(safetyTimer);
      if (typeof unsub === "function") unsub();
    };
  }, []);

  // CRITICAL: Hide native splash screen as soon as isLoading resolves
  useEffect(() => {
    if (!isLoading) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [isLoading]);

  useEffect(() => setCrashRoute(segments.join("/")), [segments]);

  // Tapping a push opens what it was about, once the user is signed in and the intro is done.
  const lastTap = Notifications.useLastNotificationResponse();
  const handledTap = useRef<string | null>(null);
  useEffect(() => {
    if (!lastTap || !isAuthenticated || isLoading || showLaunchAnim) return;
    const tapId = lastTap.notification.request.identifier;
    if (handledTap.current === tapId) return;
    handledTap.current = tapId;
    const route = routeForNotification(lastTap.notification.request.content.data as Record<string, unknown>);
    if (route) router.push(route as any);
  }, [lastTap, isAuthenticated, isLoading, showLaunchAnim]);

  // Route protection based on auth state
  useEffect(() => {
    if (isLoading || showLaunchAnim) return;
    if (!segments || !segments[0]) return;

    const currentSegment = segments[0] as string;
    const inAuthGroup = currentSegment === "(auth)";
    const isPublicLegalRoute =
      currentSegment === "privacy-policy" ||
      currentSegment === "privacy" ||
      currentSegment === "terms" ||
      currentSegment === "terms-conditions" ||
      currentSegment === "delete-account" ||
      currentSegment === "delete-data";

    if (!isAuthenticated) {
      if (!inAuthGroup && !isPublicLegalRoute) {
        router.replace("/(auth)/login" as any);
      }
      return;
    }

    if (user && inAuthGroup) {
      if (user.role === "superadmin") router.replace("/(superadmin)" as any);
      else if (user.role === "admin") router.replace("/(admin)" as any);
      else if (user.role === "teacher") router.replace("/(teacher)" as any);
      else router.replace("/(tabs)" as any);
      return;
    }

    // Role-based access protection
    if (user) {
      if (user.role === "student") {
        if (currentSegment === "(teacher)" || currentSegment === "(admin)" || currentSegment === "(superadmin)") {
          router.replace("/(tabs)" as any);
        }
      } else if (user.role === "teacher") {
        if (currentSegment === "(superadmin)") {
          router.replace("/(teacher)" as any);
        }
      }
    }
  }, [isAuthenticated, isLoading, showLaunchAnim, user, segments]);

  return (
    <QueryClientProvider client={queryClient}>
      <MobileWebShell>
        <StatusBar hidden={true} style="dark" />
        {showLaunchAnim ? (
          <ZeePrepLaunchScreen onComplete={() => setShowLaunchAnim(false)} />
        ) : (
          <Stack screenOptions={{ headerShown: false, animation: "slide_from_right" }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="(auth)" />
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="(teacher)" />
            <Stack.Screen name="(admin)" />
            <Stack.Screen name="(superadmin)" />
            <Stack.Screen name="privacy-policy" />
            <Stack.Screen name="privacy" />
            <Stack.Screen name="terms" />
            <Stack.Screen name="terms-conditions" />
            <Stack.Screen name="delete-account" />
            <Stack.Screen name="exam/[id]" options={{ presentation: "fullScreenModal" }} />
            <Stack.Screen name="results/[id]" />
          </Stack>
        )}
        <ZeePrepAlertModal />
      </MobileWebShell>
    </QueryClientProvider>
  );
}
