import { NativeModules, Platform } from "react-native";

/**
 * Role-Based Screen Protection Controller
 * - Superadmin / Admin / Teacher: screenshots allowed (FLAG_SECURE cleared).
 * - Student / signed-out: screenshots and recordings blocked.
 */
export function configureScreenSecurity(role?: string) {
  if (Platform.OS !== "android") return;

  try {
    const { ScreenSecurityModule } = NativeModules;
    if (!ScreenSecurityModule) return;

    // Only students (and signed-out / not-yet-loaded users) are blocked.
    ScreenSecurityModule.allowScreenshots(!!role && role !== "student");
  } catch (err) {
    console.warn("Screen security configuration notice:", err);
  }
}
