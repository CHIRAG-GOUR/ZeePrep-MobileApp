"use client";

import { useQuery } from "@tanstack/react-query";
import { queryDocuments, COLLECTIONS, where, inMySchool } from "@/lib/firestore";
import type { User, SubjectReport } from "@/types";

export function useStudentRoster(classId?: string) {
  return useQuery<(User & { latestReport?: SubjectReport })[]>({
    queryKey: ["roster", classId],
    queryFn: async () => {
      try {
        const constraints = classId ? [where("classIds", "array-contains", classId)] : [];
        const students = await queryDocuments<User>(COLLECTIONS.USERS, [
          where("role", "==", "student"),
          ...inMySchool(),
          ...constraints,
        ]);
        return students;
      } catch {
        return [];
      }
    },
  });
}