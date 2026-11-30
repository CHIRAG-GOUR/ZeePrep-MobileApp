"use client";

import { useMemo } from "react";
import { canGeneratePrediction, generatePrediction, getTrend } from "@/lib/prediction-engine";
import type { ExamAttempt } from "@/types";
import { AI_CONFIG } from "@/lib/constants";

export function useScorePrediction(attempts: ExamAttempt[] = []) {
  const canPredict = useMemo(() => canGeneratePrediction(attempts), [attempts]);
  const prediction = useMemo(() => generatePrediction(attempts), [attempts]);
  const trend = useMemo(() => getTrend(attempts), [attempts]);
  const testsRemaining = Math.max(0, AI_CONFIG.MIN_EXAMS_FOR_PREDICTION - attempts.length);

  return { canPredict, prediction, trend, testsRemaining };
}