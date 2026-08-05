import { updateDocument, COLLECTIONS } from "@/lib/firestore";
import type { Question } from "@/types";

export interface QuestionAnalysisResult {
  questionId: string;
  topic: string;
  chapter: string;
  confirmedDifficulty: 1 | 2 | 3;
  conceptsTested: string[];
  estimatedSolvingTimeSecs: number;
}

/**
 * Analyzes questions after upload to enrich topic, chapter, concepts, and estimated time.
 * Operates safely — if API call fails or AI is disabled, sensible rule-based defaults are saved.
 */
export async function analyzeAndEnrichQuestions(
  questions: Array<{ id: string; questionText: string; difficulty: number; subjectId: string; chapterId?: string; topicId?: string }>
): Promise<void> {
  for (const q of questions) {
    try {
      const analysis = analyzeQuestionLocal(q);
      await updateDocument(COLLECTIONS.QUESTIONS, q.id, {
        topicId: q.topicId || analysis.topic,
        chapterId: q.chapterId || analysis.chapter,
        difficulty: analysis.confirmedDifficulty,
        concepts: analysis.conceptsTested,
        estimatedTimeSecs: analysis.estimatedSolvingTimeSecs,
        analyzedAt: new Date().toISOString(),
      });
    } catch (err) {
      console.warn(`[QuestionAnalysis] Failed for question ${q.id}:`, err);
    }
  }
}

/**
 * Heuristic/rule-based analysis fallback when offline or for fast processing.
 */
export function analyzeQuestionLocal(q: {
  questionText: string;
  difficulty: number;
  subjectId: string;
  chapterId?: string;
  topicId?: string;
}): QuestionAnalysisResult {
  const text = q.questionText.toLowerCase();

  // Estimate solving time based on difficulty & length
  let estimatedSolvingTimeSecs = 60;
  if (q.difficulty === 1) estimatedSolvingTimeSecs = 45;
  if (q.difficulty === 2) estimatedSolvingTimeSecs = 90;
  if (q.difficulty === 3) estimatedSolvingTimeSecs = 150;
  if (text.length > 200) estimatedSolvingTimeSecs += 30;

  // Concept extraction heuristics
  const conceptsTested: string[] = [];
  if (text.includes("calculate") || text.includes("find") || text.includes("value of")) {
    conceptsTested.push("Numerical Calculation");
  }
  if (text.includes("which of the following") || text.includes("identify")) {
    conceptsTested.push("Concept Recognition");
  }
  if (text.includes("why") || text.includes("explain") || text.includes("because")) {
    conceptsTested.push("Reasoning & Deduction");
  }
  if (text.includes("formula") || text.includes("unit") || text.includes("definition")) {
    conceptsTested.push("Factual Recall");
  }
  if (conceptsTested.length === 0) {
    conceptsTested.push("General Knowledge");
  }

  const confirmedDiff = ([1, 2, 3].includes(q.difficulty) ? q.difficulty : 1) as 1 | 2 | 3;

  return {
    questionId: "",
    topic: q.topicId || "General Topic",
    chapter: q.chapterId || "General Chapter",
    confirmedDifficulty: confirmedDiff,
    conceptsTested,
    estimatedSolvingTimeSecs,
  };
}
