import { setDocument, getDocument, queryDocuments, COLLECTIONS, where } from "@/lib/firestore";
import { generateId } from "@/lib/utils";
import { Timestamp } from "firebase/firestore";
import type { LearningPath, LearningMilestone } from "@/types";

/**
 * Generates or updates a personalized Learning Path for a student based on diagnostic results.
 */
export async function generatePersonalizedLearningPath({
  studentId,
  weakChapters = ["Components of Food", "Electric Circuits"],
  weakTopics = ["Deficiency Diseases", "Resistors in Parallel"],
  sessionId = "2026-27",
  assignedBy,
}: {
  studentId: string;
  weakChapters?: string[];
  weakTopics?: string[];
  sessionId?: string;
  assignedBy?: string;
}): Promise<string> {
  const docId = `lp_${studentId}_${sessionId}`;

  const milestones: LearningMilestone[] = [
    {
      id: generateId(),
      title: "Core Concept Revision",
      description: `Review fundamental definitions and formulas in ${weakChapters[0] || "Core Topics"}`,
      targetScore: 70,
      chapterId: weakChapters[0] || "General",
      topicId: weakTopics[0] || "Definitions",
      unlocked: true,
      completed: false,
    },
    {
      id: generateId(),
      title: "Level 1 Foundation Drill",
      description: `Complete 10 practice questions on ${weakTopics[0] || "Fundamental Application"}`,
      targetScore: 80,
      chapterId: weakChapters[0] || "General",
      topicId: weakTopics[0] || "Application",
      unlocked: false,
      completed: false,
    },
    {
      id: generateId(),
      title: "Level 2 Application Challenge",
      description: `Solve timed multi-step numericals in ${weakChapters[1] || weakChapters[0] || "Advanced Topics"}`,
      targetScore: 85,
      chapterId: weakChapters[1] || weakChapters[0] || "General",
      topicId: weakTopics[1] || weakTopics[0] || "Numericals",
      unlocked: false,
      completed: false,
    },
    {
      id: generateId(),
      title: "Full Speed & Mastery Assessment",
      description: "Achieve 90%+ accuracy on an adaptive mock assessment",
      targetScore: 90,
      chapterId: "All",
      topicId: "Mastery",
      unlocked: false,
      completed: false,
    },
  ];

  const pathDoc: LearningPath = {
    id: docId,
    studentId,
    sessionId,
    weakChapters,
    weakTopics,
    suggestedRevisionOrder: [...weakChapters, ...weakTopics],
    milestones,
    overallProgress: 0,
    assignedBy: assignedBy || "ZeePrep AI Engine",
    updatedAt: Timestamp.now(),
  };

  await setDocument(COLLECTIONS.LEARNING_PATHS, docId, pathDoc);
  return docId;
}

/**
 * Fetches the active Learning Path for a student.
 */
export async function getStudentLearningPath(studentId: string, sessionId: string = "2026-27"): Promise<LearningPath | null> {
  try {
    const docId = `lp_${studentId}_${sessionId}`;
    const doc = await getDocument<LearningPath>(COLLECTIONS.LEARNING_PATHS, docId);
    if (doc) return doc;

    // Search query fallback
    const queryResult = await queryDocuments<LearningPath>(COLLECTIONS.LEARNING_PATHS, [
      where("studentId", "==", studentId),
    ]);
    return queryResult[0] || null;
  } catch {
    return null;
  }
}

/**
 * Updates milestone completion and automatically unlocks the next milestone.
 */
export async function completeMilestone(studentId: string, milestoneId: string): Promise<void> {
  const path = await getStudentLearningPath(studentId);
  if (!path) return;

  const updatedMilestones = path.milestones.map((m, idx, arr) => {
    if (m.id === milestoneId) {
      // Unlock next milestone if present
      if (arr[idx + 1]) {
        arr[idx + 1].unlocked = true;
      }
      return { ...m, completed: true, completedAt: Timestamp.now() };
    }
    return m;
  });

  const completedCount = updatedMilestones.filter(m => m.completed).length;
  const overallProgress = Math.round((completedCount / updatedMilestones.length) * 100);

  const updatedPath: LearningPath = {
    ...path,
    milestones: updatedMilestones,
    overallProgress,
    updatedAt: Timestamp.now(),
  };

  await setDocument(COLLECTIONS.LEARNING_PATHS, path.id, updatedPath);
}
