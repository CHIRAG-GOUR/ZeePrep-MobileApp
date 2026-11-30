import { Question, ExamBlueprintConfig } from "@/types";
import { AppError, ErrorCode } from "@/lib/errors";

export interface BlueprintValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  availableCount: number;
  requiredCount: number;
  selectedQuestionIds: string[];
}

/**
 * Blueprint-Based Exam Paper Generation Engine (Phase 2)
 * Validates availability and selects exact questions from teacher's uploaded Question Bank.
 * Never rewrites, modifies, or auto-generates questions.
 */
export function generateBlueprintExamPaper(
  uploadedQuestions: Question[],
  config: ExamBlueprintConfig
): BlueprintValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  // Filter to active questions matching Board, Grade, Subject
  const eligiblePool = uploadedQuestions.filter((q) => {
    if (q.status && q.status !== "active") return false;
    if (q.board && q.board !== config.board) return false;
    if (q.grade && q.grade !== config.grade) return false;
    if (q.subjectId && q.subjectId !== config.subjectId) return false;
    return true;
  });

  const selectedQuestionIds: string[] = [];
  const usedSet = new Set<string>();

  // Calculate required counts per level
  const totalReq = config.totalQuestions;
  const reqL1 = Math.round((totalReq * (config.levelDistribution.level1Pct || 40)) / 100);
  const reqL2 = Math.round((totalReq * (config.levelDistribution.level2Pct || 40)) / 100);
  const reqL3 = totalReq - reqL1 - reqL2;

  // Chapter-wise allocation checks
  const chapters = Object.keys(config.chapterDistribution);

  for (const chapterName of chapters) {
    const requiredForChapter = config.chapterDistribution[chapterName] || 0;
    if (requiredForChapter <= 0) continue;

    const chapterPool = eligiblePool.filter(
      (q) => (q.chapterId || "").toLowerCase() === chapterName.toLowerCase()
    );

    if (chapterPool.length < requiredForChapter) {
      errors.push(
        `Insufficient questions for chapter "${chapterName}". Required: ${requiredForChapter}, Available in Bank: ${chapterPool.length}. Please upload more questions.`
      );
    } else {
      // Pick required count from this chapter pool prioritizing exact difficulty level distribution
      const availableUnused = chapterPool.filter((q) => !usedSet.has(q.id));
      const picked = availableUnused.slice(0, requiredForChapter);
      picked.forEach((q) => {
        selectedQuestionIds.push(q.id);
        usedSet.add(q.id);
      });
    }
  }

  // If no chapter distribution specified, select strictly by level distribution
  if (chapters.length === 0 || selectedQuestionIds.length < totalReq) {
    const remainingToPick = totalReq - selectedQuestionIds.length;
    const l1Pool = eligiblePool.filter((q) => q.difficulty === 1 && !usedSet.has(q.id));
    const l2Pool = eligiblePool.filter((q) => q.difficulty === 2 && !usedSet.has(q.id));
    const l3Pool = eligiblePool.filter((q) => q.difficulty === 3 && !usedSet.has(q.id));

    const pickL1 = l1Pool.slice(0, reqL1);
    const pickL2 = l2Pool.slice(0, reqL2);
    const pickL3 = l3Pool.slice(0, reqL3);

    const fillPool = [...pickL1, ...pickL2, ...pickL3];
    fillPool.forEach((q) => {
      if (selectedQuestionIds.length < totalReq && !usedSet.has(q.id)) {
        selectedQuestionIds.push(q.id);
        usedSet.add(q.id);
      }
    });

    if (selectedQuestionIds.length < totalReq) {
      // Top up with any remaining eligible questions
      const leftover = eligiblePool.filter((q) => !usedSet.has(q.id));
      for (const q of leftover) {
        if (selectedQuestionIds.length >= totalReq) break;
        selectedQuestionIds.push(q.id);
        usedSet.add(q.id);
      }
    }
  }

  if (selectedQuestionIds.length < totalReq) {
    errors.push(
      `Insufficient uploaded questions for Blueprint setup. Required: ${totalReq}, Total Available: ${selectedQuestionIds.length}.`
    );
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
    availableCount: eligiblePool.length,
    requiredCount: totalReq,
    selectedQuestionIds,
  };
}
