"use client";

import { useQuery } from "@tanstack/react-query";
import { queryDocuments, COLLECTIONS, where } from "@/lib/firestore";
import { useAuthStore } from "@/stores/auth-store";
import type { ExamAttempt } from "@/types";

export interface StudentAnalyticsState {
  studyStreak: number;
  totalSessions: number;
  totalTimeSpent: number;
  subjectMastery: Record<string, number>;
  topicMastery: Record<string, number>;
  testHistory: ExamAttempt[];
}

const MOCK_ANALYTICS: StudentAnalyticsState = {
  studyStreak: 12,
  totalSessions: 47,
  totalTimeSpent: 86400,
  subjectMastery: {
    Mathematics: 78,
    Physics: 65,
    Chemistry: 82,
    Biology: 71,
    English: 88,
  },
  topicMastery: {
    algebra: 85,
    geometry: 72,
    mechanics: 60,
    organic_chem: 78,
    ecology: 90,
  },
  testHistory: [
    {
      id: "att-1",
      examId: "exam-1",
      assignmentId: "asg-1",
      studentId: "demo",
      startedAt: { toMillis: () => Date.now() - 86400000 * 30 } as any,
      totalTimeMs: 3600000,
      status: "submitted",
      score: 65,
      totalMarks: 100,
      correctCount: 16,
      incorrectCount: 4,
      skippedCount: 5,
      accuracy: 65,
      answers: [],
    },
    {
      id: "att-2",
      examId: "exam-2",
      assignmentId: "asg-2",
      studentId: "demo",
      startedAt: { toMillis: () => Date.now() - 86400000 * 20 } as any,
      totalTimeMs: 4000000,
      status: "submitted",
      score: 72,
      totalMarks: 100,
      correctCount: 18,
      incorrectCount: 3,
      skippedCount: 4,
      accuracy: 72,
      answers: [],
    },
    {
      id: "att-3",
      examId: "exam-3",
      assignmentId: "asg-3",
      studentId: "demo",
      startedAt: { toMillis: () => Date.now() - 86400000 * 7 } as any,
      totalTimeMs: 4200000,
      status: "submitted",
      score: 80,
      totalMarks: 100,
      correctCount: 20,
      incorrectCount: 2,
      skippedCount: 3,
      accuracy: 80,
      answers: [],
    },
  ],
};

export function useStudentAnalytics() {
  const { user } = useAuthStore();

  return useQuery<StudentAnalyticsState>({
    queryKey: ["student-analytics", user?.uid],
    queryFn: async () => {
      if (!user?.uid) return MOCK_ANALYTICS;
      try {
        const attempts = await queryDocuments<ExamAttempt>(COLLECTIONS.EXAM_ATTEMPTS, [
          where("studentId", "==", user.uid),
        ]);
        if (attempts.length > 0) {
          return {
            studyStreak: 5,
            totalSessions: attempts.length,
            totalTimeSpent: attempts.reduce((acc, a) => acc + Math.round(a.totalTimeMs / 1000), 0),
            subjectMastery: MOCK_ANALYTICS.subjectMastery,
            topicMastery: MOCK_ANALYTICS.topicMastery,
            testHistory: attempts,
          };
        }
        return MOCK_ANALYTICS;
      } catch {
        return MOCK_ANALYTICS;
      }
    },
  });
}