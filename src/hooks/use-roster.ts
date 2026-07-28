"use client";

import { useQuery } from "@tanstack/react-query";
import { queryDocuments, COLLECTIONS, where } from "@/lib/firestore";
import type { User, StudentAnalytics } from "@/types";

export function useStudentRoster(cohortId?: string) {
  return useQuery<(User & { analytics?: StudentAnalytics })[]>({
    queryKey: ["roster", cohortId],
    queryFn: async () => {
      try {
        const constraints = cohortId ? [where("cohortIds", "array-contains", cohortId)] : [];
        const students = await queryDocuments<User>(COLLECTIONS.USERS, [where("role", "==", "student"), ...constraints]);
        return students;
      } catch { return []; }
    },
  });
}