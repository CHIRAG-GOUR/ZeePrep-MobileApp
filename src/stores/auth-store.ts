import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { User, UserRole } from "@/types";

export function isRealSuperAdminUser(user: User | null): boolean {
  if (!user) return false;
  if (user.role === "superadmin") return true;
  const email = (user.email || "").toLowerCase().trim();
  return email === "pa1@skillizee.io" || email === "tech@skillizee.io" || email.includes("superadmin");
}

interface AuthState {
  user: User | null;
  firebaseUid: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  
  // Real authenticated role from Firestore
  realRole: UserRole | null;
  
  // UI View Mode for Super Admin preview ONLY
  viewMode: UserRole | null;
  
  // Effective role used for UI rendering
  role: UserRole | null;

  // Actions
  setUser: (user: User | null) => void;
  setViewMode: (mode: UserRole | null) => void;
  setFirebaseUid: (uid: string | null) => void;
  setLoading: (loading: boolean) => void;
  logout: () => void;

  // Role checks
  isRealSuperAdmin: () => boolean;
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
      realRole: null,
      viewMode: null,
      role: null,

      setUser: (user) => {
        const isSuper = isRealSuperAdminUser(user);
        const realRole = user?.role ?? null;

        if (!isSuper) {
          // Non-SuperAdmin: View mode is strictly NULL. Effective role is ALWAYS realRole.
          set({
            user,
            isAuthenticated: !!user,
            realRole,
            viewMode: null,
            role: realRole,
            isLoading: false,
          });
        } else {
          // SuperAdmin: Allow viewMode if set, else default to superadmin
          const currentViewMode = get().viewMode;
          const effectiveRole = currentViewMode || "superadmin";
          set({
            user,
            isAuthenticated: !!user,
            realRole: "superadmin",
            viewMode: currentViewMode,
            role: effectiveRole,
            isLoading: false,
          });
        }
      },

      setViewMode: (mode) => {
        const isSuper = isRealSuperAdminUser(get().user);
        if (!isSuper) {
          // Reject setting viewMode for non-SuperAdmins
          set({ viewMode: null, role: get().user?.role ?? null });
          return;
        }

        const validModes: UserRole[] = ["superadmin", "teacher", "student"];
        const targetMode = mode && validModes.includes(mode) ? mode : "superadmin";

        set({
          viewMode: targetMode,
          role: targetMode,
        });
      },

      setFirebaseUid: (uid) => set({ firebaseUid: uid }),

      setLoading: (isLoading) => set({ isLoading }),

      logout: () =>
        set({
          user: null,
          firebaseUid: null,
          isAuthenticated: false,
          realRole: null,
          viewMode: null,
          role: null,
          isLoading: false,
        }),

      // ─── Role Checks ──────────────────────────────────────────────
      isRealSuperAdmin: () => isRealSuperAdminUser(get().user),

      isSuperadmin: () => {
        const user = get().user;
        return isRealSuperAdminUser(user) || get().realRole === "superadmin";
      },

      isAdmin: () => {
        const user = get().user;
        return isRealSuperAdminUser(user) || get().realRole === "superadmin" || get().realRole === "admin";
      },

      isTeacher: () => {
        return get().realRole === "teacher";
      },

      isStudent: () => {
        return get().realRole === "student";
      },

      canManageAdmins: () => get().isRealSuperAdmin(),
      canManageUsers: () => get().isAdmin(),
    }),
    {
      name: "zeeprep-auth",
      partialize: (state) => {
        const isSuper = isRealSuperAdminUser(state.user);
        return {
          user: state.user,
          realRole: state.user?.role ?? null,
          viewMode: isSuper ? state.viewMode : null,
          role: isSuper ? (state.viewMode || "superadmin") : (state.user?.role ?? null),
          isAuthenticated: state.isAuthenticated,
          firebaseUid: state.firebaseUid,
        };
      },
    }
  )
);