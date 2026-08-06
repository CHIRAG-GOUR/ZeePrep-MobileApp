import { AdaptiveRevisionPlanItem, StudyResource, Question } from "@/types";
import { Timestamp } from "firebase/firestore";

export interface WrongAnswerInsight {
  questionId: string;
  questionText: string;
  studentAnswer: string;
  correctAnswer: string;
  explanation: string;
  reasonForMistake: string;
  likelyMisconception: string;
  relatedConcept: string;
  recommendedResourceTitle: string;
}

/**
 * Adaptive Revision Plan Generator (Phase 2)
 */
export function generateAdaptiveRevisionPlan(
  studentId: string,
  examId: string,
  subjectId: string,
  incorrectQuestions: Question[],
  availableResources: StudyResource[]
): AdaptiveRevisionPlanItem {
  const weakChapterMap: Record<string, number> = {};
  const weakTopicMap: Record<string, number> = {};

  incorrectQuestions.forEach((q) => {
    const ch = q.chapterId || "General Chapter";
    const top = q.topicId || "General Topic";
    weakChapterMap[ch] = (weakChapterMap[ch] || 0) + 1;
    weakTopicMap[top] = (weakTopicMap[top] || 0) + 1;
  });

  const weakChapters = Object.entries(weakChapterMap).map(([ch, count]) => ({
    chapterName: ch,
    accuracyPct: Math.max(10, 100 - count * 20),
    priority: (count >= 3 ? "high" : count === 2 ? "medium" : "low") as "high" | "medium" | "low",
  }));

  const weakTopics = Object.entries(weakTopicMap).map(([top, count]) => ({
    topicName: top,
    accuracyPct: Math.max(15, 100 - count * 25),
    priority: (count >= 2 ? "high" : "medium") as "high" | "medium" | "low",
  }));

  const recommendedResources = availableResources
    .filter((r) => r.subjectId === subjectId || !r.subjectId)
    .slice(0, 3)
    .map((r) => ({
      id: r.id,
      title: r.title,
      resourceType: r.resourceType,
      fileUrl: r.fileUrl,
    }));

  const estimatedDurationMins = Math.max(30, incorrectQuestions.length * 15);
  const suggestedOrder = weakChapters.map((w) => `Revise Chapter: ${w.chapterName}`);

  return {
    id: `rev_${studentId}_${examId}`,
    studentId,
    examId,
    subjectId,
    weakChapters,
    weakTopics,
    recommendedResources,
    estimatedDurationMins,
    suggestedOrder,
    createdAt: Timestamp.now(),
  };
}

/**
 * Intelligent Wrong Answer Misconception Diagnosis Engine (Phase 2)
 */
export function analyzeWrongAnswers(
  incorrectQuestions: Array<{
    question: Question;
    selectedAnswer: string;
  }>
): WrongAnswerInsight[] {
  return incorrectQuestions.map(({ question, selectedAnswer }) => {
    const text = question.questionText.toLowerCase();
    let reasonForMistake = "Conceptual Misunderstanding";
    let likelyMisconception = "Confused fundamental formula or definition.";

    if (text.includes("calculate") || text.includes("find")) {
      reasonForMistake = "Numerical Calculation Error";
      likelyMisconception = "Substituted incorrect values or misapplied units.";
    } else if (text.includes("which of the following")) {
      reasonForMistake = "Partial Knowledge / Distractor Attraction";
      likelyMisconception = "Selected plausible-sounding option without evaluating edge cases.";
    }

    const concept = question.conceptsCovered?.[0] || question.topicId || "Core Concept";

    return {
      questionId: question.id,
      questionText: question.questionText,
      studentAnswer: selectedAnswer || "Unattempted",
      correctAnswer: Array.isArray(question.correctAnswer) ? question.correctAnswer.join(", ") : String(question.correctAnswer),
      explanation: question.explanation || "Refer to standard solution.",
      reasonForMistake,
      likelyMisconception,
      relatedConcept: concept,
      recommendedResourceTitle: `${concept} Formula & Practice Notes`,
    };
  });
}
