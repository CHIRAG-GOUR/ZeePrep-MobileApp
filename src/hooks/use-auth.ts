"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/stores/auth-store";
import { ROLE_ROUTES } from "@/lib/constants";
import type { UserRole } from "@/types";
import { Timestamp } from "@/lib/firestore";

export function useLogin() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const { setUser, setFirebaseUid } = useAuthStore();

  const login = async (email: string, password: string) => {
    setIsLoading(true);
    setError(null);
    
    // BYPASS FIREBASE: Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 800));

    let role: UserRole = "student";
    if (email.includes("teacher")) role = "teacher";
    if (email.includes("admin")) role = "admin";

    const mockProfile = {
      uid: "mock-uid-12345",
      name: `Mock ${role.charAt(0).toUpperCase() + role.slice(1)}`,
      email: email,
      role: role,
      cohortIds: ["cohort-1"],
      createdAt: Timestamp.now()
    };

    setFirebaseUid(mockProfile.uid);
    setUser(mockProfile);
    
    document.cookie = `user_role=${role}; path=/; max-age=${60 * 60 * 24 * 7}`;
    const redirectPath = ROLE_ROUTES[role] || "/student";
    
    setIsLoading(false);
    router.push(redirectPath);
  };

  return { login, isLoading, error, setError };
}