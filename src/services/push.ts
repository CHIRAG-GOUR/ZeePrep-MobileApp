import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { deleteDoc, doc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "../lib/firebase";

// Push via Firebase Cloud Messaging; Cloud Functions (functions/lib/push.js) send the messages.
// shortcut: one device per user (latest sign-in wins); store a token list if people need several phones.

// Show notifications that arrive while the app is open, too.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function registerForPush(uid: string) {
  if (Platform.OS !== "android") return; // iOS needs APNs keys, not set up yet
  try {
    await Notifications.setNotificationChannelAsync("default", {
      name: "Results and new tests",
      importance: Notifications.AndroidImportance.HIGH,
    });
    const { status } = await Notifications.requestPermissionsAsync(); // prompts only the first time
    if (status !== "granted") return;
    const { data: token } = await Notifications.getDevicePushTokenAsync();
    await setDoc(doc(db, "pushTokens", uid), { token: String(token), platform: Platform.OS, updatedAt: serverTimestamp() });
  } catch (e) {
    console.warn("ZeePrep: push registration failed", e);
  }
}

/** Call before signing out, so this phone stops getting the old account's notifications. */
export async function unregisterPush(uid: string | undefined) {
  if (!uid || Platform.OS !== "android") return;
  await deleteDoc(doc(db, "pushTokens", uid)).catch(() => {});
}
