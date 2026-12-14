// Website crash reports land in Firestore `crashReports`, same as the mobile app
// (rules: signed-in users create their own; admins read).
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";

const MAX_PER_SESSION = 5; // a render loop must not flood Firestore
let sent = 0;
let installed = false;

// Browser-extension and benign layout noise, not our bugs.
const IGNORE = /ResizeObserver loop|chrome-extension:|moz-extension:|Non-Error promise rejection captured/i;

export function reportCrash(error: unknown, fatal = false, componentStack = ""): void {
  if (typeof window === "undefined") return;
  const uid = auth.currentUser?.uid;
  if (!uid || sent >= MAX_PER_SESSION) return;
  const err = error instanceof Error ? error : new Error(String(error));
  if (IGNORE.test(`${err.message} ${err.stack || ""}`)) return;
  sent++;
  addDoc(collection(db, "crashReports"), {
    uid,
    message: String(err.message || err.name).slice(0, 500),
    stack: String(err.stack || "").slice(0, 4000),
    componentStack: String(componentStack).slice(0, 2000),
    fatal,
    route: window.location.pathname.slice(0, 200),
    platform: "web",
    osVersion: "",
    device: navigator.userAgent.slice(0, 100),
    appVersion: "",
    createdAt: serverTimestamp(),
  }).catch(() => {});
}

/** Catches errors no React boundary sees (event handlers, timers, rejected promises). */
export function installCrashHandler(): void {
  if (installed || typeof window === "undefined") return;
  installed = true;
  window.addEventListener("error", (e) => reportCrash(e.error || e.message, true));
  window.addEventListener("unhandledrejection", (e) => reportCrash(e.reason, false));
}
