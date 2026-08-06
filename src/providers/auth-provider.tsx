"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Timestamp } from "firebase/firestore";
import { useAuthStore } from "@/stores/auth-store";
import { onAuthChange, getUserProfile } from "@/lib/auth";
import { logError } from "@/lib/errors";
import { ZeePrepLogo } from "@/components/shared/zeeprep-logo";
import { Loader2 } from "lucide-react";

/**
 * AuthProvider — Listens to Firebase Auth state changes and syncs
 * the user profile (including role) into Zustand + cookies across refreshes.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const { setUser, setFirebaseUid, setLoading, logout } = useAuthStore();
  const [isInitializing, setIsInitializing] = useState(true);

  useEffect(() => {
    setLoading(true);

    const unsubscribe = onAuthChange(async (firebaseUser) => {
      try {
        if (firebaseUser) {
          setFirebaseUid(firebaseUser.uid);

          // Fetch the user profile from Firestore to get role + metadata
          let profile = await getUserProfile(firebaseUser.uid);

          if (!profile) {
            const userEmail = (firebaseUser.email || "").toLowerCase().trim();
            const isSuperAdmin =
              userEmail === "tech@skillizee.io" ||
              userEmail === "pa1@skillizee.io" ||
              userEmail.includes("superadmin") ||
              userEmail.includes("admin");
            const isTeacher = userEmail.includes("teacher");
            const role = isSuperAdmin ? "superadmin" : isTeacher ? "teacher" : "student";

            profile = {
              uid: firebaseUser.uid,
              name: firebaseUser.displayName || (userEmail ? userEmail.split("@")[0].toUpperCase() : "User"),
              email: userEmail,
              role: role,
              status: "active",
              grade: "10",
              classIds: ["10", "class-10"],
              subjectIds: ["Science", "Physics", "Chemistry", "Mathematics"],
              createdAt: Timestamp.now(),
              updatedAt: Timestamp.now(),
            } as any;
          }

          if (profile) {
            setUser(profile);
            const maxAge30Days = 60 * 60 * 24 * 30; // 30 Days Persistent Session
            document.cookie = `user_role=${profile.role}; path=/; max-age=${maxAge30Days}; SameSite=Strict`;
            document.cookie = `user_authenticated=true; path=/; max-age=${maxAge30Days}; SameSite=Strict`;
          }
        } else {
          handleLogout();
        }
      } catch (error) {
        logError(error, "AuthProvider:onAuthChange");
      } finally {
        setLoading(false);
        setIsInitializing(false);
      }
    });

    function handleLogout() {
      logout();
      // Clear auth cookies
      document.cookie = "user_role=; path=/; max-age=0";
      document.cookie = "user_authenticated=; path=/; max-age=0";
    }

    return () => unsubscribe();
  }, [setUser, setFirebaseUid, setLoading, logout]);

  // Restoring Session Splash Screen (Prevents Login Page Flicker)
  if (isInitializing) {
    return (
      <div className="fixed inset-0 z-50 bg-white flex flex-col items-center justify-center space-y-4">
        <ZeePrepLogo size="lg" />
        <div className="flex items-center gap-2 text-slate-500 font-mono text-xs font-bold pt-2">
          <Loader2 className="h-4 w-4 text-indigo-600 animate-spin" />
          <span>Restoring authenticated session...</span>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}