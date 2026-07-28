"use client";

import { useMemo } from "react";
import { canGeneratePrediction, generatePrediction, getTrend } from "@/lib/prediction-engine";
import type { TestHistoryEntry, ExamScorePrediction } from "@/types";

export function useScorePrediction(testHistory: TestHistoryEntry[]) {
  const canPredict = useMemo(() => canGeneratePrediction(testHistory), [testHistory]);
  const prediction = useMemo(() => generatePrediction(testHistory), [testHistory]);
  const trend = useMemo(() => getTrend(testHistory), [testHistory]);
  const testsRemaining = Math.max(0, 3 - testHistory.length);

  return { canPredict, prediction, trend, testsRemaining };
}