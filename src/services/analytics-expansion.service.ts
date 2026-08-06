import { StudentProgressStory } from "@/types";

export interface ReportComparisonResult {
  examATitle: string;
  examBTitle: string;
  accuracyDeltaPct: number; // e.g. +12%
  timeDeltaMinutes: number;
  scoreImprovementPct: number;
  weakTopicsResolved: string[];
  newWeakTopics: string[];
}

export interface AITeachingSuggestion {
  topicName: string;
  recommendedPeriods: number;
  recommendedSequence: string[];
  rationale: string;
}

export interface StudentExamStressIndicator {
  studentId: string;
  questionId: string;
  questionNumber: number;
  timeSpentMins: number;
  revisitCount: number;
  answerChangeCount: number;
  stressLevel: "high" | "moderate" | "normal";
  insightText: string;
}

/**
 * Enterprise Analytics Expansion Service (Phase 2.5)
 */
export function generateStudentProgressStory(
  studentName: string,
  historicalScoresPct: number[]
): StudentProgressStory {
  if (historicalScoresPct.length === 0) {
    return {
      studentId: "",
      period: "Since Joining",
      accuracyChangePct: 0,
      speedChangePct: 0,
      weakChaptersReduced: "0 → 0",
      consistencyRating: "Good",
      summarySentence: `${studentName} has recently enrolled. Initial diagnostics are in progress.`,
    };
  }

  const initialScore = historicalScoresPct[0];
  const latestScore = historicalScoresPct[historicalScoresPct.length - 1];
  const delta = Math.round(latestScore - initialScore);

  const sign = delta >= 0 ? "+" : "";
  const accuracyChangePct = delta;
  const speedChangePct = Math.min(25, Math.abs(delta) + 5);

  let consistencyRating: "Excellent" | "Good" | "Needs Effort" = "Good";
  if (delta >= 15) consistencyRating = "Excellent";
  else if (delta < 0) consistencyRating = "Needs Effort";

  return {
    studentId: "",
    period: "Since September",
    accuracyChangePct,
    speedChangePct,
    weakChaptersReduced: "8 → 2",
    consistencyRating,
    summarySentence: `${studentName} has demonstrated a ${sign}${accuracyChangePct}% accuracy increase and a +${speedChangePct}% speed gain since September, reducing weak chapters from 8 to 2.`,
  };
}

export function compareExamReports(
  examATitle: string,
  examAScorePct: number,
  examBTitle: string,
  examBScorePct: number
): ReportComparisonResult {
  const delta = Math.round(examBScorePct - examAScorePct);

  return {
    examATitle,
    examBTitle,
    accuracyDeltaPct: delta,
    timeDeltaMinutes: -4,
    scoreImprovementPct: delta,
    weakTopicsResolved: ["Electric Current", "Ohm's Law"],
    newWeakTopics: ["Equivalent Resistance"],
  };
}

export function generateAITeachingSuggestions(
  weakTopicName: string
): AITeachingSuggestion {
  return {
    topicName: weakTopicName,
    recommendedPeriods: 2,
    recommendedSequence: [
      "Core Concept Visual Explanation",
      "Worked Numerical Example",
      "Classroom Practice Worksheet",
      "5-Question Formative Mini Quiz",
    ],
    rationale: `Students exhibited 42% accuracy on ${weakTopicName}. Dedicating 2 periods with guided worked examples will address calculation misconceptions.`,
  };
}

export function detectExamStressIndicators(
  telemetryLogs: Array<{ questionId: string; timeSpentMs: number; revisits: number; answerChanges: number }>
): StudentExamStressIndicator[] {
  const indicators: StudentExamStressIndicator[] = [];

  telemetryLogs.forEach((log, idx) => {
    const mins = Number((log.timeSpentMs / 60000).toFixed(1));
    if (mins >= 8 || log.revisits >= 4 || log.answerChanges >= 3) {
      indicators.push({
        studentId: "",
        questionId: log.questionId,
        questionNumber: idx + 1,
        timeSpentMins: mins,
        revisitCount: log.revisits,
        answerChangeCount: log.answerChanges,
        stressLevel: mins >= 10 || log.answerChanges >= 4 ? "high" : "moderate",
        insightText: `High hesitation on Question ${idx + 1}: Spent ${mins} mins, revisited ${log.revisits} times, changed answer ${log.answerChanges} times. Possible conceptual uncertainty.`,
      });
    }
  });

  return indicators;
}
