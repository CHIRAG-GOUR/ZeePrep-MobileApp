import { Question, QuestionExposureInfo } from "@/types";

export interface DuplicateExamCheckResult {
  hasOverlap: boolean;
  overlapPct: number;
  existingExamTitle: string;
  warningMessage?: string;
}

/**
 * Question Exposure Protection & Duplicate Exam Detection Service (Phase 2.5)
 */
export function getQuestionExposureInfo(
  questionId: string,
  allExams: Array<{ title: string; questionIds?: string[]; studentCount?: number }>
): QuestionExposureInfo {
  const usedInExams: string[] = [];
  let totalStudentsExposed = 0;

  allExams.forEach((exam) => {
    if ((exam.questionIds || []).includes(questionId)) {
      usedInExams.push(exam.title);
      totalStudentsExposed += exam.studentCount || 25;
    }
  });

  return {
    questionId,
    usedInExams,
    totalStudentsExposed,
    isOverExposed: usedInExams.length >= 3 || totalStudentsExposed >= 100,
  };
}

export function filterUnexposedQuestions(
  questions: Question[],
  allExams: Array<{ questionIds?: string[] }>
): Question[] {
  const usedQuestionSet = new Set<string>();
  allExams.forEach((exam) => {
    (exam.questionIds || []).forEach((qId) => usedQuestionSet.add(qId));
  });

  return questions.filter((q) => !usedQuestionSet.has(q.id));
}

export function checkDuplicateExamOverlap(
  selectedQuestionIds: string[],
  existingExams: Array<{ title: string; questionIds?: string[] }>
): DuplicateExamCheckResult {
  if (selectedQuestionIds.length === 0) {
    return { hasOverlap: false, overlapPct: 0, existingExamTitle: "" };
  }

  const selectedSet = new Set(selectedQuestionIds);

  for (const exam of existingExams) {
    const examQIds = exam.questionIds || [];
    if (examQIds.length === 0) continue;

    const commonCount = examQIds.filter((id) => selectedSet.has(id)).length;
    const overlapPct = Math.round((commonCount / selectedQuestionIds.length) * 100);

    if (overlapPct >= 75) {
      return {
        hasOverlap: true,
        overlapPct,
        existingExamTitle: exam.title,
        warningMessage: `⚠️ Warning: This assessment shares ${overlapPct}% questions with "${exam.title}".`,
      };
    }
  }

  return { hasOverlap: false, overlapPct: 0, existingExamTitle: "" };
}

export function suggestDifficultyRecalibration(
  question: Question,
  attemptsCount: number,
  correctPct: number,
  avgTimeSecs: number
): { shouldSuggest: boolean; suggestedLevel: 1 | 2 | 3; message: string } | null {
  if (attemptsCount < 30) return null;

  if (question.difficulty === 2 && correctPct >= 92 && avgTimeSecs <= 25) {
    return {
      shouldSuggest: true,
      suggestedLevel: 1,
      message: `💡 Statistical Suggestion: Question accuracy is ${correctPct}% (${avgTimeSecs}s avg). It performs like Level 1. Review difficulty?`,
    };
  }

  if (question.difficulty === 1 && correctPct <= 35) {
    return {
      shouldSuggest: true,
      suggestedLevel: 2,
      message: `💡 Statistical Suggestion: Question accuracy is ${correctPct}%. It performs like Level 2. Review difficulty?`,
    };
  }

  return null;
}
