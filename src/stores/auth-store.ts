import { create } from "zustand";
import type { User, UserRole } from "@/types";

interface AuthState {
  user: User | null;
  firebaseUid: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  role: UserRole | null;
  setUser: (user: User | null) => void;
  setFirebaseUid: (uid: string | null) => void;
  setLoading: (loading: boolean) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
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
}));