"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/stores/auth-store";
import { ROLE_DASHBOARD } from "@/lib/constants";
import { signIn, signUpStudent } from "@/lib/auth";
import { getUserMessage } from "@/lib/errors";
import type { UserRole } from "@/types";

export function useLogin() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const { setUser, setFirebaseUid } = useAuthStore();

  const login = async (email: string, password: string) => {
    setIsLoading(true);
    setError(null);

    try {
      let userProfile;

      const cleanEmail = email.trim().toLowerCase();
      userProfile = await signIn(cleanEmail, password);

      setFirebaseUid(userProfile.uid);
      setUser(userProfile);

      document.cookie = `user_role=${userProfile.role}; path=/; max-age=${60 * 60 * 24 * 7}; SameSite=Strict`;
      document.cookie = `user_authenticated=true; path=/; max-age=${60 * 60 * 24 * 7}; SameSite=Strict`;

      const redirectPath = ROLE_DASHBOARD[userProfile.role] || "/admin";
      setIsLoading(false);
      router.push(redirectPath);
    } catch (err) {
      setIsLoading(false);
      setError(getUserMessage(err));
    }
  };

  return { login, isLoading, error, setError };
}

export function useSignup() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const { setUser, setFirebaseUid } = useAuthStore();
  
  const signup = async (
    email: string, 
    password: string, 
    data: { name: string; phone: string; schoolName: string; grade: string; stream?: string; avatarUrl: string; }
  ) => {
    setIsLoading(true);
    setError(null);
    try {
      const userProfile = await signUpStudent(email, password, data);
      
      setFirebaseUid(userProfile.uid);
      setUser(userProfile);

      document.cookie = `user_role=${userProfile.role}; path=/; max-age=${60 * 60 * 24 * 7}; SameSite=Strict`;
      document.cookie = `user_authenticated=true; path=/; max-age=${60 * 60 * 24 * 7}; SameSite=Strict`;

      setIsLoading(false);
      router.push("/student");
    } catch (err) {
      setIsLoading(false);
      setError(getUserMessage(err));
    }
  };

  return { signup, isLoading, error, setError };
}