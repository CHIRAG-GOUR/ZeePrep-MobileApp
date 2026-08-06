"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/stores/auth-store";
import { ROLE_DASHBOARD } from "@/lib/constants";
import { signIn, signUpStudent, configureAuthPersistence } from "@/lib/auth";
import { getUserMessage } from "@/lib/errors";

export function useLogin() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const { setUser, setFirebaseUid } = useAuthStore();

  const login = async (email: string, password: string, rememberMe: boolean = true) => {
    setIsLoading(true);
    setError(null);

    try {
      // 1. Configure Firebase Auth Persistence based on Remember Me choice
      await configureAuthPersistence(rememberMe);

      const cleanEmail = email.trim().toLowerCase();
      const userProfile = await signIn(cleanEmail, password);

      setFirebaseUid(userProfile.uid);
      setUser(userProfile);

      // Set cookie duration (30 Days if Remember Me, else 1 day)
      const maxAgeSeconds = rememberMe ? 60 * 60 * 24 * 30 : 60 * 60 * 24;
      document.cookie = `user_role=${userProfile.role}; path=/; max-age=${maxAgeSeconds}; SameSite=Strict`;
      document.cookie = `user_authenticated=true; path=/; max-age=${maxAgeSeconds}; SameSite=Strict`;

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
      await configureAuthPersistence(true);
      const userProfile = await signUpStudent(email, password, data);
      
      setFirebaseUid(userProfile.uid);
      setUser(userProfile);

      const maxAgeSeconds = 60 * 60 * 24 * 30; // 30 Days
      document.cookie = `user_role=${userProfile.role}; path=/; max-age=${maxAgeSeconds}; SameSite=Strict`;
      document.cookie = `user_authenticated=true; path=/; max-age=${maxAgeSeconds}; SameSite=Strict`;

      setIsLoading(false);
      router.push("/student");
    } catch (err) {
      setIsLoading(false);
      setError(getUserMessage(err));
    }
  };

  return { signup, isLoading, error };
}