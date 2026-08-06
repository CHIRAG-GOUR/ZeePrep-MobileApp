import { Question, StudyResource, CurriculumGapItem } from "@/types";

/**
 * Curriculum Gap & Resource Coverage Service (Phase 2.5)
 */
export function detectCurriculumGaps(
  subjectId: string,
  chapters: Array<{ id: string; name: string }>,
  questions: Question[],
  resources: StudyResource[]
): CurriculumGapItem[] {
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

    const hasLevel3 = chQuestions.some((q) => q.difficulty === 3);

    const chResources = subjectResources.filter(
      (r) =>
        (r.description || "").toLowerCase().includes(ch.name.toLowerCase()) ||
        r.title.toLowerCase().includes(ch.name.toLowerCase())
    );

    const hasVideo = chResources.some((r) => r.resourceType === "video");
    const hasWorksheet = chResources.some((r) => r.resourceType === "excel" || r.resourceType === "word");
    const hasPracticePaper = chResources.some((r) => r.resourceType === "pdf");

    const missingItems: string[] = [];
    if (!hasLevel3) missingItems.push("No Level 3 (HOTS) Questions");
    if (!hasVideo) missingItems.push("No Video Concept Explainer");
    if (!hasWorksheet) missingItems.push("No Practice Worksheet");
    if (!hasPracticePaper) missingItems.push("No Reference PDF / Notes");

    let gapSeverity: "critical" | "warning" | "good" = "good";
    if (missingItems.length >= 3) gapSeverity = "critical";
    else if (missingItems.length >= 1) gapSeverity = "warning";

    return {
      chapterId: ch.id,
      chapterName: ch.name,
      subjectId,
      hasLevel3Questions: hasLevel3,
      hasWorksheet,
      hasVideo,
      hasPracticePaper,
      missingItems,
      gapSeverity,
    };
  });
}
