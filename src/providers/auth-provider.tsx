"use client";

import { useEffect, type ReactNode } from "react";
import { Timestamp } from "firebase/firestore";
import { useAuthStore } from "@/stores/auth-store";
import { onAuthChange, getUserProfile } from "@/lib/auth";
import { logError } from "@/lib/errors";

/**
 * AuthProvider — Listens to Firebase Auth state changes and syncs
 * the user profile (including role) into Zustand + cookies.
 *
 * The cookie is read by middleware.ts for route protection.
 * This pattern avoids server-side Firebase Admin SDK dependency,
 * which is critical for Hostinger deployment (no Cloud Functions needed
 * for basic auth routing).
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const { setUser, setFirebaseUid, setLoading, logout } = useAuthStore();

  useEffect(() => {
    setLoading(true);

    const unsubscribe = onAuthChange(async (firebaseUser) => {
      try {
        if (firebaseUser) {
          setFirebaseUid(firebaseUser.uid);

          // Fetch the user profile from Firestore to get role + metadata
          let profile = await getUserProfile(firebaseUser.uid);

          if (!profile) {
            const role = firebaseUser.email?.includes("admin")
              ? "superadmin"
              : firebaseUser.email?.includes("teacher")
              ? "teacher"
              : "student";

            profile = {
              uid: firebaseUser.uid,
              name: firebaseUser.displayName || firebaseUser.email?.split("@")[0] || "User",
              email: firebaseUser.email || "",
              role: role,
              status: "active",
              grade: "6",
              classIds: ["6", "class-6"],
              subjectIds: ["Science", "Physics", "Chemistry", "Mathematics"],
              createdAt: Timestamp.now(),
              updatedAt: Timestamp.now(),
            } as any;
          }

          if (profile) {
            setUser(profile);
            document.cookie = `user_role=${profile.role}; path=/; max-age=${60 * 60 * 24 * 7}; SameSite=Strict`;
            document.cookie = `user_authenticated=true; path=/; max-age=${60 * 60 * 24 * 7}; SameSite=Strict`;
          }
        } else {
          handleLogout();
        }
      } catch (error) {
        logError(error, "AuthProvider:onAuthChange");
      } finally {
        setLoading(false);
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

  return <>{children}</>;
}