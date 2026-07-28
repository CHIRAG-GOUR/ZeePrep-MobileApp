import { getDocument, setDocument, COLLECTIONS } from "@/lib/firestore";
import { Timestamp } from "firebase/firestore";
import type { StudentAnalytics, TestAnswer, Question } from "@/types";

export async function saveTestResult(
  uid: string,
  assessmentId: string,
  score: number,
  answers: TestAnswer[],
  questions: Question[],
  testTimeSpent: number
): Promise<void> {
  try {
    let analytics = await getDocument<StudentAnalytics>(COLLECTIONS.STUDENT_ANALYTICS, uid);

    if (!analytics) {
      analytics = {
        uid,
        studyStreak: 1,
        totalSessions: 0,
        totalTimeSpent: 0,
        subjectMastery: {},
        topicMastery: {},
        examScorePrediction: { predictedScore: 0, marginOfError: 0 },
        testHistory: [],
      };
    }

    // Update basic stats
    analytics.totalSessions += 1;
    analytics.totalTimeSpent += testTimeSpent;

    // Add to history
    analytics.testHistory.push({
      assessmentId,
      score,
      completedAt: Timestamp.now(),
    });

    // Recalculate topic and subject mastery based on this test
    const topicStats: Record<string, { correct: number; total: number; subjectId: string }> = {};

    answers.forEach(answer => {
      const q = questions.find(q => q.questionId === answer.questionId);
      if (q) {
        const topic = q.metadata.topicId;
        const subject = q.metadata.subjectId;
        
        if (!topicStats[topic]) {
          topicStats[topic] = { correct: 0, total: 0, subjectId: subject };
        }
        
        topicStats[topic].total += 1;
        if (answer.isCorrect) {
          topicStats[topic].correct += 1;
        }
      }
    });

    // Update mastery (simple moving average logic or replacement for now)
    Object.entries(topicStats).forEach(([topic, stats]) => {
      const currentTestMastery = Math.round((stats.correct / stats.total) * 100);
      
      if (analytics.topicMastery[topic] === undefined) {
        analytics.topicMastery[topic] = currentTestMastery;
      } else {
        // Blend 70% old, 30% new
        analytics.topicMastery[topic] = Math.round(analytics.topicMastery[topic] * 0.7 + currentTestMastery * 0.3);
      }

      const subject = stats.subjectId;
      if (analytics.subjectMastery[subject] === undefined) {
        analytics.subjectMastery[subject] = currentTestMastery;
      } else {
        analytics.subjectMastery[subject] = Math.round(analytics.subjectMastery[subject] * 0.7 + currentTestMastery * 0.3);
      }
    });

    await setDocument(COLLECTIONS.STUDENT_ANALYTICS, uid, analytics);
  } catch (error) {
    console.error("Failed to save test result to analytics:", error);
    throw error;
  }
}