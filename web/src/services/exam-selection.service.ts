import type { Question, TeacherExamConstraints } from "@/types";
import { queryDocuments, COLLECTIONS, inMySchool } from "@/lib/firestore";

export interface SelectionParams {
  questions: Question[];
  count: number;
  mode: "manual" | "random_balanced" | "smart";
  targetLevel?: "1" | "2" | "3" | 1 | 2 | 3;
  manualQuestionIds?: string[];
  constraints?: TeacherExamConstraints;
}

/**
 * Intelligent Question Selection Engine with Teacher-Configurable Constraints (Point 2)
 * Constraints supported:
 * - difficultyMix: e.g. { level1: 40, level2: 40, level3: 20 }
 * - chapterDistribution: e.g. { "Motion": 5, "Force": 4, "Energy": 3 }
 * - numericalsOnly: boolean
 * - avoidPreviousDays: number (e.g. 30 days)
 */
export async function selectQuestionsIntelligently({
  questions,
  count,
  mode,
  targetLevel,
  manualQuestionIds = [],
  constraints,
}: SelectionParams): Promise<string[]> {
  if (mode === "manual") {
    return manualQuestionIds;
  }

  let eligible = questions.filter((q) => (q.status || "active") === "active");

  // Filter 1: Numericals Only Constraint
  if (constraints?.numericalsOnly) {
    eligible = eligible.filter((q) => {
      const text = (q.questionText || "").toLowerCase();
      return (
        q.questionType === "integer" ||
        text.includes("calculate") ||
        text.includes("find the value") ||
        text.includes("speed of") ||
        text.includes("mass of") ||
        /\d+/.test(text)
      );
    });
  }

  // Filter 2: Avoid questions used in last N days (e.g., 30 days)
  if (constraints?.avoidPreviousDays) {
    try {
      const daysMs = constraints.avoidPreviousDays * 24 * 60 * 60 * 1000;
      const cutoffTime = Date.now() - daysMs;
      const existingExams = await queryDocuments<{ questionIds?: string[]; createdAt?: { seconds: number } }>(
        COLLECTIONS.EXAMS,
        inMySchool()
      );

      const recentUsedSet = new Set<string>();
      existingExams.forEach((e) => {
        const examTime = (e.createdAt?.seconds || 0) * 1000;
        if (examTime >= cutoffTime) {
          (e.questionIds || []).forEach((id) => recentUsedSet.add(id));
        }
      });

      const freshEligible = eligible.filter((q) => !recentUsedSet.has(q.id));
      if (freshEligible.length >= count) {
        eligible = freshEligible;
      }
    } catch {
      // fallback to full eligible pool
    }
  }

  // Filter 3: Level Isolation vs Difficulty Mix
  if (constraints?.difficultyMix) {
    const l1Count = Math.round((count * (constraints.difficultyMix.level1 || 0)) / 100);
    const l2Count = Math.round((count * (constraints.difficultyMix.level2 || 0)) / 100);
    const l3Count = count - l1Count - l2Count;

    const l1Pool = eligible.filter((q) => q.difficulty === 1);
    const l2Pool = eligible.filter((q) => q.difficulty === 2);
    const l3Pool = eligible.filter((q) => q.difficulty === 3);

    const pick1 = l1Pool.sort(() => 0.5 - Math.random()).slice(0, l1Count);
    const pick2 = l2Pool.sort(() => 0.5 - Math.random()).slice(0, l2Count);
    const pick3 = l3Pool.sort(() => 0.5 - Math.random()).slice(0, l3Count);

    const mixed = [...pick1, ...pick2, ...pick3];
    if (mixed.length === count) {
      return mixed.map((q) => q.id);
    }
  }

  // If no difficultyMix, enforce strict Target Level Isolation
  if (targetLevel) {
    const levelStr = String(targetLevel);
    eligible = eligible.filter((q) => String(q.difficulty) === levelStr);
  }

  if (eligible.length === 0) return [];
  if (eligible.length <= count) return eligible.map((q) => q.id);

  // Filter 4: Chapter Distribution Constraint
  if (constraints?.chapterDistribution && Object.keys(constraints.chapterDistribution).length > 0) {
    const selectedIds: string[] = [];
    Object.entries(constraints.chapterDistribution).forEach(([chapName, reqCount]) => {
      const chapQuestions = eligible.filter(
        (q) => (q.chapterId || "").toLowerCase().includes(chapName.toLowerCase()) || chapName === "All"
      );
      const picked = chapQuestions.sort(() => 0.5 - Math.random()).slice(0, reqCount);
      picked.forEach((p) => selectedIds.push(p.id));
    });

    if (selectedIds.length > 0) {
      // Fill remaining if needed
      if (selectedIds.length < count) {
        const remaining = eligible.filter((q) => !selectedIds.includes(q.id));
        const extra = remaining.sort(() => 0.5 - Math.random()).slice(0, count - selectedIds.length);
        extra.forEach((e) => selectedIds.push(e.id));
      }
      return selectedIds.slice(0, count);
    }
  }

  // Mode: Random Balanced
  if (mode === "random_balanced") {
    const chapterMap: Record<string, Question[]> = {};
    eligible.forEach((q) => {
      const chap = q.chapterId || "General";
      if (!chapterMap[chap]) chapterMap[chap] = [];
      chapterMap[chap].push(q);
    });

    const chapters = Object.keys(chapterMap);
    const selected: Question[] = [];
    let index = 0;

    while (selected.length < count && selected.length < eligible.length) {
      const currentChap = chapters[index % chapters.length];
      const availableInChap = chapterMap[currentChap].filter((q) => !selected.some((s) => s.id === q.id));
      if (availableInChap.length > 0) {
        const randomPick = availableInChap[Math.floor(Math.random() * availableInChap.length)];
        selected.push(randomPick);
      }
      index++;
    }

    return selected.map((q) => q.id);
  }

  // Mode: Smart Selection
  if (mode === "smart") {
    try {
      const existingExams = await queryDocuments<{ questionIds?: string[] }>(COLLECTIONS.EXAMS, inMySchool());
      const usageCounts: Record<string, number> = {};
      eligible.forEach((q) => (usageCounts[q.id] = q.usageCount || 0));

      existingExams.forEach((e) => {
        (e.questionIds || []).forEach((id) => {
          if (usageCounts[id] !== undefined) usageCounts[id]++;
        });
      });

      const scoredQuestions = eligible.map((q) => {
        const usage = usageCounts[q.id] || 0;
        const quality = q.qualityScore || (q.conceptsCovered?.length ? 8 : 6);
        const priorityScore = usage * 10 - quality * 2 + Math.random() * 2;
        return { question: q, priorityScore };
      });

      scoredQuestions.sort((a, b) => a.priorityScore - b.priorityScore);

      const candidatePool = scoredQuestions.map((sq) => sq.question);
      const chapterMap: Record<string, Question[]> = {};
      candidatePool.forEach((q) => {
        const chap = q.chapterId || "General";
        if (!chapterMap[chap]) chapterMap[chap] = [];
        chapterMap[chap].push(q);
      });

      const chapters = Object.keys(chapterMap);
      const selected: Question[] = [];
      let index = 0;

      while (selected.length < count && selected.length < candidatePool.length) {
        const currentChap = chapters[index % chapters.length];
        const availableInChap = chapterMap[currentChap].filter((q) => !selected.some((s) => s.id === q.id));
        if (availableInChap.length > 0) {
          selected.push(availableInChap[0]);
        }
        index++;
      }

      return selected.map((q) => q.id);
    } catch {
      const shuffled = [...eligible].sort(() => 0.5 - Math.random());
      return shuffled.slice(0, count).map((q) => q.id);
    }
  }

  // Default Fallback
  const shuffled = [...eligible].sort(() => 0.5 - Math.random());
  return shuffled.slice(0, count).map((q) => q.id);
}
