import { setDocument, getDocument, queryDocuments, deleteDocument, COLLECTIONS, where, orderBy } from "@/lib/firestore";
import { Timestamp } from "firebase/firestore";
import type { QuestionBankVersion, Question } from "@/types";

export interface CreateVersionInput {
  uploaderId: string;
  uploaderName?: string;
  fileName?: string;
  academicSession?: string;
  board?: string;
  grade?: string;
  section?: string;
  subjectId?: string;
  level?: 1 | 2 | 3;
  questionIds: string[];
}

/**
 * Creates a new Question Bank Version document on bulk question upload.
 * Never overwrites previous versions. Auto-increments version numbers.
 */
export async function createQuestionBankVersion(input: CreateVersionInput): Promise<QuestionBankVersion> {
  const existingVersions = await queryDocuments<QuestionBankVersion>(COLLECTIONS.QUESTION_BANK_VERSIONS, []);
  const nextVersionNumber = existingVersions.length + 1;

  const dateStr = new Date().toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  const versionName = `Version ${nextVersionNumber} – ${dateStr}`;
  const versionId = `qb_v${nextVersionNumber}_${Date.now()}`;

  const newVersion: QuestionBankVersion = {
    id: versionId,
    versionNumber: nextVersionNumber,
    versionName,
    fileName: input.fileName || `Upload_${dateStr}.xlsx`,
    uploadedAt: Timestamp.now(),
    uploadedBy: input.uploaderId,
    uploaderName: input.uploaderName || "Teacher Administrator",
    academicSession: input.academicSession || "2026-2027",
    board: input.board || "CBSE",
    grade: input.grade || "6",
    section: input.section || "Section A",
    subjectId: input.subjectId || "Science",
    level: input.level || 1,
    questionIds: input.questionIds,
    questionCount: input.questionIds.length,
    status: "active",
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
  };

  await setDocument(COLLECTIONS.QUESTION_BANK_VERSIONS, versionId, newVersion);
  return newVersion;
}

/**
 * Fetch all Question Bank Versions sorted by uploadedAt descending.
 */
export async function getQuestionBankVersions(subjectId?: string, grade?: string): Promise<QuestionBankVersion[]> {
  try {
    const all = await queryDocuments<QuestionBankVersion>(COLLECTIONS.QUESTION_BANK_VERSIONS, []);
    let filtered = all;

    if (subjectId) {
      filtered = filtered.filter((v) => !v.subjectId || v.subjectId.toLowerCase() === subjectId.toLowerCase() || subjectId === "all");
    }
    if (grade) {
      filtered = filtered.filter((v) => !v.grade || v.grade === grade || grade === "all");
    }

    // Sort descending by upload time / versionNumber
    return filtered.sort((a, b) => (b.versionNumber || 0) - (a.versionNumber || 0));
  } catch (err) {
    console.error("[QuestionVersionService] Error fetching versions:", err);
    return [];
  }
}

/**
 * Update version metadata (name, academicSession, etc.).
 */
export async function updateQuestionBankVersion(versionId: string, updates: Partial<QuestionBankVersion>): Promise<void> {
  const existing = await getDocument<QuestionBankVersion>(COLLECTIONS.QUESTION_BANK_VERSIONS, versionId);
  if (!existing) return;

  await setDocument(COLLECTIONS.QUESTION_BANK_VERSIONS, versionId, {
    ...existing,
    ...updates,
    updatedAt: Timestamp.now(),
  });
}

/**
 * Archive or restore a version.
 */
export async function archiveQuestionBankVersion(versionId: string, archive: boolean): Promise<void> {
  await updateQuestionBankVersion(versionId, { status: archive ? "archived" : "active" });
}

/**
 * Delete a version document.
 */
export async function deleteQuestionBankVersion(versionId: string): Promise<void> {
  await deleteDocument(COLLECTIONS.QUESTION_BANK_VERSIONS, versionId);
}

/**
 * Deduplicate questions if the same question exists in multiple selected versions.
 * Selects the question instance from the newest version by default.
 */
export function deduplicateQuestionsByVersion(
  allQuestions: Question[],
  selectedVersions: QuestionBankVersion[]
): Question[] {
  // Sort versions descending by versionNumber
  const sortedVersions = [...selectedVersions].sort((a, b) => (b.versionNumber || 0) - (a.versionNumber || 0));

  const validQuestionIds = new Set<string>();
  sortedVersions.forEach((v) => (v.questionIds || []).forEach((id) => validQuestionIds.add(id)));

  // Filter pool to only questions in selected versions
  const pool = allQuestions.filter((q) => validQuestionIds.has(q.id));

  // Content similarity deduplication (normalize question text)
  const seenTexts = new Set<string>();
  const deduplicated: Question[] = [];

  pool.forEach((q) => {
    const normalizedText = (q.questionText || "").trim().toLowerCase().replace(/\s+/g, " ");
    if (!seenTexts.has(normalizedText)) {
      seenTexts.add(normalizedText);
      deduplicated.push(q);
    }
  });

  return deduplicated;
}
