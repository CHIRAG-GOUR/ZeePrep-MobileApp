import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { User, UserRole } from "@/types";

interface AuthState {
  user: User | null;
  firebaseUid: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  role: UserRole | null;

  // Actions
  setUser: (user: User | null) => void;
  setFirebaseUid: (uid: string | null) => void;
  setLoading: (loading: boolean) => void;
  logout: () => void;

  // Role checks — convenience helpers
  isSuperadmin: () => boolean;
  isAdmin: () => boolean;
  isTeacher: () => boolean;
  isStudent: () => boolean;
  canManageAdmins: () => boolean;
  canManageUsers: () => boolean;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      firebaseUid: null,
      isLoading: true,
      isAuthenticated: false,
      role: null,

      setUser: (user) =>
        set({
          user,
          isAuthenticated: !!user,
          role: user?.role ?? null,
          isLoading: false,
        }),

      setFirebaseUid: (uid) => set({ firebaseUid: uid }),

      setLoading: (isLoading) => set({ isLoading }),

      logout: () =>
        set({
          user: null,
          firebaseUid: null,
          isAuthenticated: false,
          role: null,
          isLoading: false,
        }),

      // ─── Role Checks ──────────────────────────────────────────────
      isSuperadmin: () => get().role === "superadmin",
      isAdmin: () => get().role === "admin" || get().role === "superadmin",
      isTeacher: () => get().role === "teacher",
      isStudent: () => get().role === "student",
      canManageAdmins: () => get().role === "superadmin",
      canManageUsers: () =>
        get().role === "superadmin" || get().role === "admin",
    }),
    {
      name: "zeeprep-auth",
      // Only persist non-sensitive fields for faster hydration
      partialize: (state) => ({
        user: state.user,
        role: state.role,
        isAuthenticated: state.isAuthenticated,
        firebaseUid: state.firebaseUid,
      }),
    }
  )
);