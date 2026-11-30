import { QuestionQualityMetrics } from "@/types";

export interface StudentAnswerLog {
  studentId: string;
  questionId: string;
  selectedAnswer: string;
  isCorrect: boolean;
  timeSpentSecs: number;
  totalStudentScorePct: number; // For upper/lower 27% discrimination calculation
}

/**
 * Question Quality Analytics & Item Analysis Engine (Phase 2)
 * Computes Difficulty Index (p-value), Discrimination Index (d-value), and Teacher Insights.
 */
export function calculateQuestionQualityMetrics(
  questionId: string,
  answerLogs: StudentAnswerLog[]
): QuestionQualityMetrics {
  const qLogs = answerLogs.filter((l) => l.questionId === questionId);
  const totalAttempts = qLogs.length;

  if (totalAttempts === 0) {
    return {
      questionId,
      totalAttempts: 0,
      correctCount: 0,
      incorrectCount: 0,
      skipCount: 0,
      reviewCount: 0,
      correctPct: 0,
      attemptRatePct: 0,
      avgSolvingTimeSecs: 0,
      difficultyIndexP: 0.5,
      discriminationIndexD: 0.0,
      mostSelectedWrongOption: "None",
      teacherInsight: "Insufficient student attempt data to generate question metrics.",
    };
  }

  const correctCount = qLogs.filter((l) => l.isCorrect).length;
  const incorrectCount = totalAttempts - correctCount;
  const correctPct = Math.round((correctCount / totalAttempts) * 100);

  const totalTimeSecs = qLogs.reduce((acc, curr) => acc + (curr.timeSpentSecs || 0), 0);
  const avgSolvingTimeSecs = Math.round(totalTimeSecs / totalAttempts);

  // Difficulty Index p = Correct / Total
  const difficultyIndexP = Number((correctCount / totalAttempts).toFixed(2));

  // Discrimination Index d = (Upper Group Correct % - Lower Group Correct %)
  const sorted = [...qLogs].sort((a, b) => b.totalStudentScorePct - a.totalStudentScorePct);
  const top27Count = Math.max(1, Math.floor(totalAttempts * 0.27));
  const bottom27Count = Math.max(1, Math.floor(totalAttempts * 0.27));

  const upperGroup = sorted.slice(0, top27Count);
  const lowerGroup = sorted.slice(-bottom27Count);

  const upperCorrect = upperGroup.filter((l) => l.isCorrect).length / upperGroup.length;
  const lowerCorrect = lowerGroup.filter((l) => l.isCorrect).length / lowerGroup.length;
  const discriminationIndexD = Number((upperCorrect - lowerCorrect).toFixed(2));

  // Frequency of wrong option selections
  const wrongOptionsMap: Record<string, number> = {};
  qLogs.filter((l) => !l.isCorrect).forEach((l) => {
    const opt = l.selectedAnswer || "Skipped";
    wrongOptionsMap[opt] = (wrongOptionsMap[opt] || 0) + 1;
  });

  let mostSelectedWrongOption = "None";
  let maxWrongCount = 0;
  Object.entries(wrongOptionsMap).forEach(([opt, count]) => {
    if (count > maxWrongCount) {
      maxWrongCount = count;
      mostSelectedWrongOption = opt;
    }
  });

  // Actionable Teacher Insights Generation
  let teacherInsight = "Question difficulty and discrimination are well-balanced.";
  if (difficultyIndexP > 0.85) {
    teacherInsight = "⚡ Question appears too easy. Consider increasing complexity for Level 2/3 exams.";
  } else if (difficultyIndexP < 0.25) {
    teacherInsight = "⚠️ High difficulty / low accuracy. Concept may require classroom revision.";
  } else if (discriminationIndexD < 0.15 && totalAttempts >= 10) {
    teacherInsight = "🔍 Low discrimination index. Check question text for potential ambiguity or misleading options.";
  }

  return {
    questionId,
    totalAttempts,
    correctCount,
    incorrectCount,
    skipCount: qLogs.filter((l) => !l.selectedAnswer).length,
    reviewCount: 0,
    correctPct,
    attemptRatePct: 100,
    avgSolvingTimeSecs,
    difficultyIndexP,
    discriminationIndexD,
    mostSelectedWrongOption,
    teacherInsight,
  };
}
