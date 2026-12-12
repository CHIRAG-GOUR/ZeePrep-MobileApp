import { Platform } from "react-native";
import Constants from "expo-constants";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { auth, db } from "../lib/firebase";

// Crash reports land in Firestore `crashReports` (admins read them in the Firebase console).
// shortcut: JS errors only, not native crashes; move to Crashlytics/Sentry if native crashes show up.
const MAX_PER_SESSION = 5; // a render loop must not flood Firestore
let sent = 0;
let currentRoute = "";

export function setCrashRoute(route: string) {
  currentRoute = route;
}

export function reportCrash(error: unknown, fatal = false, componentStack?: string) {
  const uid = auth.currentUser?.uid;
  if (!uid || sent >= MAX_PER_SESSION || Platform.OS === "web") return; // rules require sign-in
  sent++;
  const err = error instanceof Error ? error : new Error(String(error));
  const c = (Platform.constants || {}) as { Brand?: string; Model?: string };
  addDoc(collection(db, "crashReports"), {
    uid,
    message: String(err.message || err.name).slice(0, 500),
    stack: String(err.stack || "").slice(0, 4000),
    componentStack: String(componentStack || "").slice(0, 2000),
    fatal,
    route: currentRoute.slice(0, 200),
    platform: Platform.OS,
    osVersion: String(Platform.Version),
    device: `${c.Brand || ""} ${c.Model || ""}`.trim().slice(0, 100),
    appVersion: String(Constants.expoConfig?.version || ""),
    createdAt: serverTimestamp(),
  }).catch(() => {});
}

/** Wraps React Native's global JS error handler so uncaught errors are reported first. */
export function installCrashHandler() {
  const g = globalThis as { ErrorUtils?: { getGlobalHandler(): (e: unknown, fatal?: boolean) => void; setGlobalHandler(h: (e: unknown, fatal?: boolean) => void): void } };
  const eu = g.ErrorUtils;
  if (!eu) return;
  const previous = eu.getGlobalHandler();
  eu.setGlobalHandler((e, fatal) => {
    reportCrash(e, !!fatal);
    previous(e, fatal);
  });
}
