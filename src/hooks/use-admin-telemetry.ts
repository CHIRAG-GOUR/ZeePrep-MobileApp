"use client";

import { useQuery } from "@tanstack/react-query";
import { getCollectionCount, COLLECTIONS } from "@/lib/firestore";
import type { AdminTelemetry } from "@/types";

export function useAdminTelemetry() {
  return useQuery<AdminTelemetry>({
    queryKey: ["admin-telemetry"],
    queryFn: async () => {
      try {
        const [
          totalStudents,
          totalQuestions,
          totalSubjects,
          totalClasses,
          totalExams,
          totalAttempts,
        ] = await Promise.all([
          getCollectionCount(COLLECTIONS.USERS),
          getCollectionCount(COLLECTIONS.QUESTIONS),
          getCollectionCount(COLLECTIONS.SUBJECTS),
          getCollectionCount(COLLECTIONS.CLASSES),
          getCollectionCount(COLLECTIONS.EXAMS),
          getCollectionCount(COLLECTIONS.EXAM_ATTEMPTS),
        ]);

        return {
          totalStudents: totalStudents || 0,
          totalTeachers: 1,
          totalAdmins: 1,
          totalQuestions: totalQuestions || 0,
          totalSubjects: totalSubjects || 0,
          totalClasses: totalClasses || 0,
          totalExams: totalExams || 0,
          totalAttempts: totalAttempts || 0,
          activeStudents: totalStudents || 0,
          averageAccuracy: 0,
        };
      } catch {
        return {
          totalStudents: 0,
          totalTeachers: 1,
          totalAdmins: 1,
          totalQuestions: 0,
          totalSubjects: 0,
          totalClasses: 0,
          totalExams: 0,
          totalAttempts: 0,
          activeStudents: 0,
          averageAccuracy: 0,
        };
      }
    },
  });
}