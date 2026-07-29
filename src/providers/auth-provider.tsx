"use client";

import { useEffect, type ReactNode } from "react";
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
          const profile = await getUserProfile(firebaseUser.uid);

          if (profile) {
            setUser(profile);

            // Set cookies for middleware route protection
            document.cookie = `user_role=${profile.role}; path=/; max-age=${60 * 60 * 24 * 7}; SameSite=Strict`;
            document.cookie = `user_authenticated=true; path=/; max-age=${60 * 60 * 24 * 7}; SameSite=Strict`;
          } else {
            // Firebase user exists but no Firestore profile — edge case
            // This can happen if the user was deleted from Firestore but
            // their Firebase Auth account still exists.
            logError(
              new Error("Firebase user exists without Firestore profile"),
              `AuthProvider:${firebaseUser.uid}`
            );
            handleLogout();
          }
        } else {
          handleLogout();
        }
      } catch (error) {
        logError(error, "AuthProvider:onAuthChange");
        handleLogout();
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