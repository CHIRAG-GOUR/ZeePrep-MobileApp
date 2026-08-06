import { Question, StudyResource, ChapterSyllabusCoverage } from "@/types";

/**
 * Calculates Chapter-wise Syllabus Coverage Metrics (Phase 2)
 */
export function calculateSyllabusCoverage(
  subjectId: string,
  grade: string,
  chapters: Array<{ id: string; name: string }>,
  questions: Question[],
  resources: StudyResource[]
): ChapterSyllabusCoverage[] {
  const subjectQuestions = questions.filter(
    (q) => (q.subjectId || "").toLowerCase() === subjectId.toLowerCase()
  );

  const subjectResources = resources.filter(
    (r) => (r.subjectId || "").toLowerCase() === subjectId.toLowerCase()
  );

  return chapters.map((ch) => {
    const chQuestions = subjectQuestions.filter(
      (q) => (q.chapterId || "").toLowerCase() === ch.name.toLowerCase() || q.chapterId === ch.id
    );

    const l1Count = chQuestions.filter((q) => q.difficulty === 1).length;
    const l2Count = chQuestions.filter((q) => q.difficulty === 2).length;
    const l3Count = chQuestions.filter((q) => q.difficulty === 3).length;

    const resCount = subjectResources.filter(
      (r) => (r.description || "").toLowerCase().includes(ch.name.toLowerCase()) || r.title.toLowerCase().includes(ch.name.toLowerCase())
    ).length;

    const totalQ = chQuestions.length;
    let status: "insufficient" | "moderate" | "comprehensive" = "insufficient";
    if (totalQ >= 25) status = "comprehensive";
    else if (totalQ >= 10) status = "moderate";

    const coveragePct = Math.min(100, Math.round((totalQ / 30) * 100));

    return {
      chapterId: ch.id,
      chapterName: ch.name,
      subjectId,
      grade,
      totalQuestions: totalQ,
      level1Count: l1Count,
      level2Count: l2Count,
      level3Count: l3Count,
      resourceCount: resCount,
      examUsageCount: chQuestions.reduce((acc, curr) => acc + (curr.usageCount || 0), 0),
      coveragePct,
      status,
    };
  });
}
