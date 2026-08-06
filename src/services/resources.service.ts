import {
  setDocument,
  queryDocuments,
  deleteDocument,
  COLLECTIONS,
  where,
  orderBy,
  updateDocument,
  Timestamp,
} from "@/lib/firestore";
import type { StudyResource, StudentResourceViewLog, StudyResourceType } from "@/types";

// No seed resources — all resources come from Firestore via Firebase Storage
export const SEED_RESOURCES: StudyResource[] = [];

/**
 * Upload a new study resource (Teacher action)
 * fileUrl MUST be a Firebase Storage HTTPS download URL — never blob://, idb://, or base64.
 */
export async function uploadStudyResource(data: {
  title: string;
  description?: string;
  subjectName?: string;
  grade: string;
  resourceType: StudyResourceType;
  fileUrl: string; // Firebase Storage HTTPS download URL
  storagePath: string; // Firebase Storage path
  fileName: string;
  fileSize?: number;
  mimeType?: string;
  videoUrl?: string;
  uploadedBy: string;
  uploaderName: string;
}): Promise<string> {
  const resourceId = `res-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const now = Timestamp.now();

  const newResource: StudyResource = {
    id: resourceId,
    title: data.title,
    description: data.description || "",
    subjectName: data.subjectName || "General",
    grade: String(data.grade),
    resourceType: data.resourceType,
    fileUrl: data.fileUrl,
    storagePath: data.storagePath,
    fileName: data.fileName,
    fileSize: data.fileSize || 0,
    mimeType: data.mimeType || "",
    videoUrl: data.videoUrl || (data.resourceType === "video" ? data.fileUrl : undefined),
    uploadedBy: data.uploadedBy,
    uploaderName: data.uploaderName || "Teacher",
    createdAt: now,
    updatedAt: now,
  };

  await setDocument(COLLECTIONS.STUDY_RESOURCES, resourceId, newResource);

  // Background audit log event
  try {
    const { logAuditEvent } = await import("@/services/audit-log.service");
    logAuditEvent({
      userId: data.uploadedBy,
      userName: data.uploaderName,
      userRole: "teacher",
      action: "resource_upload",
      target: `Study Resource: ${data.title}`,
      metadata: {
        resourceId,
        subject: data.subjectName,
        grade: data.grade,
        resourceType: data.resourceType,
        storagePath: data.storagePath,
      },
    });
  } catch (err) {
    console.warn("[ResourcesService] Audit log notice:", err);
  }

  return resourceId;
}

/**
 * Fetch resources for a specific Grade (Student action)
 * Super Admins bypass grade filtering to access all resources.
 */
export async function getStudentStudyResources(grade: string, isSuperAdmin: boolean = false): Promise<StudyResource[]> {
  try {
    const targetGrade = String(grade);
    const isAllOrSuper = isSuperAdmin || targetGrade === "all";

    const queryConstraints = isAllOrSuper ? [] : [where("grade", "==", targetGrade)];
    const firestoreDocs = await queryDocuments<StudyResource>(COLLECTIONS.STUDY_RESOURCES, queryConstraints);

    return firestoreDocs;
  } catch (err) {
    console.error("getStudentStudyResources error", err);
    return [];
  }
}

/**
 * Fetch all resources (Teacher / Admin action)
 */
export async function getAllStudyResources(): Promise<StudyResource[]> {
  try {
    const firestoreDocs = await queryDocuments<StudyResource>(COLLECTIONS.STUDY_RESOURCES, []);
    return firestoreDocs;
  } catch (err) {
    console.error("getAllStudyResources error", err);
    return [];
  }
}

/**
 * Delete a resource (Teacher action)
 */
export async function deleteStudyResource(resourceId: string): Promise<void> {
  try {
    await deleteDocument(COLLECTIONS.STUDY_RESOURCES, resourceId);
  } catch (e) {
    console.error("Delete doc from firestore error", e);
  }
}

/**
 * Update an existing resource (Teacher action)
 */
export async function updateStudyResource(resourceId: string, updates: Partial<StudyResource>): Promise<void> {
  const payload = {
    ...updates,
    updatedAt: Timestamp.now(),
  };

  try {
    await updateDocument(COLLECTIONS.STUDY_RESOURCES, resourceId, payload);
  } catch (e) {
    console.error("Update doc in firestore error", e);
  }
}

/**
 * Log student active study time (in seconds) for a resource
 */
export async function logStudentStudyTime(
  studentUid: string,
  resourceId: string,
  resourceTitle: string,
  grade: string,
  secondsSpent: number
): Promise<void> {
  if (!studentUid || secondsSpent <= 0) return;

  // Save to localStorage for instant real-time update
  try {
    const key = `student_study_time_${studentUid}`;
    const currentTotalSecs = Number(localStorage.getItem(key) || "0");
    const newTotalSecs = currentTotalSecs + secondsSpent;
    localStorage.setItem(key, String(newTotalSecs));
  } catch (e) {
    console.error("Local study time update error", e);
  }

  // Save to Firestore logs
  try {
    const logId = `log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const logDoc: StudentResourceViewLog = {
      id: logId,
      studentId: studentUid,
      resourceId,
      resourceTitle,
      grade,
      timeSpentSeconds: secondsSpent,
      lastViewedAt: Timestamp.now(),
    };
    await setDocument(COLLECTIONS.STUDY_TIME_LOGS, logId, logDoc);
  } catch (e) {
    console.error("Firestore study time log error", e);
  }
}

/**
 * Get total study seconds for a student (Exam time + Resource viewing time)
 */
export async function getStudentTotalStudySeconds(studentUid: string): Promise<number> {
  let resourceStudySecs = 0;

  // Local storage quick read
  try {
    const key = `student_study_time_${studentUid}`;
    resourceStudySecs = Number(localStorage.getItem(key) || "0");
  } catch (e) {
    console.error("Error reading student local study time", e);
  }

  // Firestore attempt read
  let examSecs = 0;
  try {
    if (studentUid) {
      const attempts = await queryDocuments<{ totalTimeMs?: number }>(COLLECTIONS.EXAM_ATTEMPTS, [
        where("studentId", "==", studentUid),
      ]);
      examSecs = attempts.reduce((acc, a) => acc + Math.round((a.totalTimeMs || 0) / 1000), 0);
    }
  } catch (e) {
    console.error("Error calculating exam study seconds", e);
  }

  return examSecs + resourceStudySecs;
}
