"use client";

import { useQuery } from "@tanstack/react-query";
import { getDocument, COLLECTIONS } from "@/lib/firestore";
import { useAuthStore } from "@/stores/auth-store";
import type { StudentAnalytics } from "@/types";

const getInitialAnalytics = (uid: string): StudentAnalytics => ({
  uid,
  studyStreak: 0,
  totalSessions: 0,
  totalTimeSpent: 0,
  subjectMastery: {},
  topicMastery: {},
  examScorePrediction: { predictedScore: 0, marginOfError: 0 },
  testHistory: [],
});

const MOCK_ANALYTICS: StudentAnalytics = {
  uid: "demo",
  studyStreak: 12,
  totalSessions: 47,
  totalTimeSpent: 86400,
  subjectMastery: {
    "math-10": 78,
    "physics-10": 65,
    "chemistry-10": 82,
    "biology-10": 71,
    "english-10": 88,
  },
  topicMastery: {
    "algebra": 85,
    "geometry": 72,
    "mechanics": 60,
    "organic-chem": 78,
    "ecology": 90,
  },
  examScorePrediction: { predictedScore: 76, marginOfError: 8 },
  testHistory: [
    { assessmentId: "t1", score: 65, completedAt: { toMillis: () => Date.now() - 86400000 * 30 } as any },
    { assessmentId: "t2", score: 72, completedAt: { toMillis: () => Date.now() - 86400000 * 20 } as any },
    { assessmentId: "t3", score: 68, completedAt: { toMillis: () => Date.now() - 86400000 * 14 } as any },
    { assessmentId: "t4", score: 78, completedAt: { toMillis: () => Date.now() - 86400000 * 7 } as any },
    { assessmentId: "t5", score: 82, completedAt: { toMillis: () => Date.now() - 86400000 * 2 } as any },
  ],
};

export function useStudentAnalytics() {
  const { user } = useAuthStore();

  return useQuery<StudentAnalytics>({
    queryKey: ["student-analytics", user?.uid],
    queryFn: async () => {
      if (!user?.uid) return getInitialAnalytics("demo");
      try {
        const data = await getDocument<StudentAnalytics>(COLLECTIONS.STUDENT_ANALYTICS, user.uid);
        if (data) {
          // Sort test history by completedAt date to ensure correct order
          if (data.testHistory) {
             data.testHistory.sort((a, b) => {
               const timeA = a.completedAt?.toMillis ? a.completedAt.toMillis() : 0;
               const timeB = b.completedAt?.toMillis ? b.completedAt.toMillis() : 0;
               return timeA - timeB;
             });
          }
          return data;
        }
        return getInitialAnalytics(user.uid);
      } catch {
        return getInitialAnalytics(user?.uid || "demo");
      }
    },
    enabled: true,
  });
}