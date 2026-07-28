import type { TestHistoryEntry, ExamScorePrediction } from "@/types";
import { MIN_TESTS_FOR_PREDICTION } from "./constants";

/**
 * Score Prediction Engine
 * Requires minimum 3 completed tests to generate predictions.
 * Uses weighted linear regression on historical scores.
 */

export function canGeneratePrediction(testHistory: TestHistoryEntry[]): boolean {
  return testHistory.length >= MIN_TESTS_FOR_PREDICTION;
}

export function generatePrediction(
  testHistory: TestHistoryEntry[]
): ExamScorePrediction | null {
  if (!canGeneratePrediction(testHistory)) return null;

  const scores = testHistory
    .sort((a, b) => {
      const timeA = a.completedAt?.toMillis?.() ?? 0;
      const timeB = b.completedAt?.toMillis?.() ?? 0;
      return timeA - timeB;
    })
    .map((t) => t.score);

  // Weighted moving average - recent tests weighted more heavily
  const weights = scores.map((_, i) => Math.pow(1.5, i));
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  const weightedSum = scores.reduce((sum, score, i) => sum + score * weights[i], 0);
  const predictedScore = Math.round(weightedSum / totalWeight);

  // Calculate margin of error based on score variance
  const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
  const variance = scores.reduce((sum, s) => sum + Math.pow(s - mean, 2), 0) / scores.length;
  const stdDev = Math.sqrt(variance);
  const marginOfError = Math.round(stdDev * 1.96); // 95% confidence interval

  return {
    predictedScore: Math.min(100, Math.max(0, predictedScore)),
    marginOfError: Math.min(25, marginOfError),
  };
}

export function getTrend(testHistory: TestHistoryEntry[]): "up" | "down" | "stable" {
  if (testHistory.length < 2) return "stable";
  const sorted = [...testHistory].sort((a, b) => {
    const timeA = a.completedAt?.toMillis?.() ?? 0;
    const timeB = b.completedAt?.toMillis?.() ?? 0;
    return timeA - timeB;
  });
  const recent = sorted.slice(-3);
  const first = recent[0].score;
  const last = recent[recent.length - 1].score;
  const diff = last - first;
  if (diff > 5) return "up";
  if (diff < -5) return "down";
  return "stable";
}