import type { ExamAttempt } from "@/types";
import { AI_CONFIG } from "./constants";

/**
 * Score Prediction Engine
 * Requires minimum 3 completed tests to generate predictions.
 * Uses weighted linear regression on historical scores.
 */

export interface ScorePrediction {
  predictedScore: number;
  marginOfError: number;
}

export function canGeneratePrediction(attempts: ExamAttempt[]): boolean {
  return attempts.length >= AI_CONFIG.MIN_EXAMS_FOR_PREDICTION;
}

export function generatePrediction(
  attempts: ExamAttempt[]
): ScorePrediction | null {
  if (!canGeneratePrediction(attempts)) return null;

  const scores = attempts
    .sort((a, b) => {
      const timeA = a.startedAt?.toMillis?.() ?? 0;
      const timeB = b.startedAt?.toMillis?.() ?? 0;
      return timeA - timeB;
    })
    .map((t) => t.accuracy || (t.totalMarks > 0 ? (t.score / t.totalMarks) * 100 : 0));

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

export function getTrend(attempts: ExamAttempt[]): "up" | "down" | "stable" {
  if (attempts.length < 2) return "stable";
  const sorted = [...attempts].sort((a, b) => {
    const timeA = a.startedAt?.toMillis?.() ?? 0;
    const timeB = b.startedAt?.toMillis?.() ?? 0;
    return timeA - timeB;
  });
  const recent = sorted.slice(-3);
  const first = recent[0].accuracy || (recent[0].totalMarks > 0 ? (recent[0].score / recent[0].totalMarks) * 100 : 0);
  const last = recent[recent.length - 1].accuracy || (recent[recent.length - 1].totalMarks > 0 ? (recent[recent.length - 1].score / recent[recent.length - 1].totalMarks) * 100 : 0);
  const diff = last - first;
  if (diff > 5) return "up";
  if (diff < -5) return "down";
  return "stable";
}