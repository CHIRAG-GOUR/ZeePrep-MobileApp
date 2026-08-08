"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Timestamp } from "firebase/firestore";
import { useAuthStore } from "@/stores/auth-store";
import { onAuthChange, getUserProfile, startPresenceHeartbeat, stopPresenceHeartbeat, updatePresence } from "@/lib/auth";
import { setDocument, COLLECTIONS } from "@/lib/firestore";
import { logError } from "@/lib/errors";
import { ZeePrepLogo } from "@/components/shared/zeeprep-logo";
import { Loader2 } from "lucide-react";

/**
 * AuthProvider — Listens to Firebase Auth state changes and syncs
 * the authoritative user profile (including role) from Firestore into Zustand + cookies.
 * NO automatic role creation for unregistered Google accounts.
 * Manages presence heartbeat for online/offline tracking.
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
          const userEmail = (firebaseUser.email || "").toLowerCase().trim();

          // Fetch the authoritative user profile from Firestore
          let profile = await getUserProfile(firebaseUser.uid);

          // Exception ONLY for seed SuperAdmins if doc not found
          if (!profile && (userEmail === "tech@skillizee.io" || userEmail === "pa1@skillizee.io")) {
            profile = {
              uid: firebaseUser.uid,
              name: userEmail === "tech@skillizee.io" ? "Tech SuperAdmin" : "SuperAdmin PA1",
              email: userEmail,
              role: "superadmin",
              status: "active",
              grade: "12",
              classIds: ["12"],
              createdAt: Timestamp.now(),
              updatedAt: Timestamp.now(),
            } as any;
            if (profile) {
              await setDocument(COLLECTIONS.USERS, firebaseUser.uid, profile);
            }
          }

          // If valid active user profile exists in Firestore, set user state
          if (profile && profile.role && profile.status === "active") {
            setUser(profile);
            const maxAge30Days = 60 * 60 * 24 * 30; // 30 Days Persistent Session
            document.cookie = `user_role=${profile.role}; path=/; max-age=${maxAge30Days}; SameSite=Strict`;
            document.cookie = `user_authenticated=true; path=/; max-age=${maxAge30Days}; SameSite=Strict`;

            // Start presence heartbeat for online tracking
            startPresenceHeartbeat(firebaseUser.uid);
          } else {
            // Unregistered or blocked/inactive account — clear user state (do NOT auto-provision role)
            handleLogout();
          }
        } else {
          handleLogout();
        }
      } catch (error) {
        logError(error, "AuthProvider:onAuthChange");
        handleLogout();
      } finally {
        setLoading(false);
        setIsInitializing(false);
      }
    });

    function handleLogout() {
      stopPresenceHeartbeat();
      logout();
      if (typeof document !== "undefined") {
        document.cookie = "user_role=; path=/; max-age=0";
        document.cookie = "user_authenticated=; path=/; max-age=0";
      }
    }

    // Handle browser close / tab close — mark user offline
    const handleBeforeUnload = () => {
      const uid = useAuthStore.getState().firebaseUid;
      if (uid) {
        // Use sendBeacon for reliable delivery on page unload
        const data = JSON.stringify({ uid, isOnline: false });
        if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
          // Cannot use sendBeacon with Firestore directly, so just stop heartbeat
          // The heartbeat timeout will mark the user offline within 2 minutes
          stopPresenceHeartbeat();
        }
      }
    };

    if (typeof window !== "undefined") {
      window.addEventListener("beforeunload", handleBeforeUnload);
    }

    return () => {
      unsubscribe();
      stopPresenceHeartbeat();
      if (typeof window !== "undefined") {
        window.removeEventListener("beforeunload", handleBeforeUnload);
      }
    };
  }, [setUser, setFirebaseUid, setLoading, logout]);

  // Restoring Session Splash Screen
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