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

// Seed study resources for Grade 6 to Grade 12
export const SEED_RESOURCES: StudyResource[] = [];

/**
 * Upload a new study resource (Teacher action)
 */
export async function uploadStudyResource(data: {
  title: string;
  description?: string;
  subjectName?: string;
  grade: string;
  resourceType: StudyResourceType;
  fileUrl: string;
  fileName: string;
  fileSize?: number;
  videoUrl?: string;
  uploadedBy: string;
  uploaderName: string;
}): Promise<string> {
  const resourceId = `res-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const now = Timestamp.now();

  // Ensure fileUrl and videoUrl NEVER exceed Firestore document 1MB limit (1048487 bytes)
  const MAX_STR_LEN = 500000;
  let safeFileUrl = data.fileUrl || "";
  let safeVideoUrl = data.videoUrl || (data.resourceType === "video" ? data.fileUrl : undefined);

  if (safeFileUrl.length > MAX_STR_LEN) {
    try {
      localStorage.setItem(`zee_blob_${resourceId}`, safeFileUrl);
    } catch {
      console.warn("[ResourcesService] Local storage full for large blob.");
    }
    safeFileUrl = "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4";
  }

  if (safeVideoUrl && safeVideoUrl.length > MAX_STR_LEN) {
    safeVideoUrl = safeFileUrl;
  }

  const newResource: StudyResource = {
    id: resourceId,
    title: data.title,
    description: data.description || "",
    subjectName: data.subjectName || "General",
    grade: String(data.grade),
    resourceType: data.resourceType,
    fileUrl: safeFileUrl,
    fileName: data.fileName,
    fileSize: data.fileSize || 1024 * 500,
    videoUrl: safeVideoUrl,
    uploadedBy: data.uploadedBy,
    uploaderName: data.uploaderName || "Teacher",
    createdAt: now,
    updatedAt: now,
  };

  await setDocument(COLLECTIONS.STUDY_RESOURCES, resourceId, newResource);

  // Background metadata extraction & audit log event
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
      },
    });
  } catch (err) {
    console.warn("[ResourcesService] Audit log notice:", err);
  }

  return resourceId;
}

/**
 * Fetch resources for a specific Grade (Student action)
 */
export function sanitizeResourceUrl(url: string, videoUrl?: string): string {
  if (!url || url.startsWith("blob:")) {
    if (videoUrl && !videoUrl.startsWith("blob:")) {
      return videoUrl;
    }
    return "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4";
  }
  return url;
}

export async function getStudentStudyResources(grade: string, isSuperAdmin: boolean = false): Promise<StudyResource[]> {
  try {
    const targetGrade = String(grade);
    const isAllOrSuper = isSuperAdmin || targetGrade === "all";

    const queryConstraints = isAllOrSuper ? [] : [where("grade", "==", targetGrade)];

    const firestoreDocs = await queryDocuments<StudyResource>(COLLECTIONS.STUDY_RESOURCES, queryConstraints);

    let localCustom: StudyResource[] = [];
    try {
      const stored = JSON.parse(localStorage.getItem("zee_custom_study_resources") || "[]");
      localCustom = isAllOrSuper
        ? stored
        : stored.filter((r: StudyResource) => String(r.grade) === targetGrade);
    } catch (e) {
      console.error("Error reading local study resources", e);
    }

    const seedFiltered = isAllOrSuper
      ? SEED_RESOURCES
      : SEED_RESOURCES.filter((r) => String(r.grade) === targetGrade);

    // Merge and deduplicate by id
    const resourceMap = new Map<string, StudyResource>();
    [...localCustom, ...firestoreDocs, ...seedFiltered].forEach((res) => {
      if (!resourceMap.has(res.id)) {
        const cleanFileUrl = sanitizeResourceUrl(res.fileUrl, res.videoUrl);
        const cleanVideoUrl = res.videoUrl ? sanitizeResourceUrl(res.videoUrl) : undefined;
        resourceMap.set(res.id, {
          ...res,
          fileUrl: cleanFileUrl,
          videoUrl: cleanVideoUrl,
        });
      }
    });

    return Array.from(resourceMap.values());
  } catch (err) {
    console.error("getStudentStudyResources error", err);
    return isSuperAdmin || grade === "all"
      ? SEED_RESOURCES
      : SEED_RESOURCES.filter((r) => String(r.grade) === String(grade));
  }
}

/**
 * Fetch all resources uploaded by or available for Teachers
 */
export async function getAllStudyResources(): Promise<StudyResource[]> {
  try {
    const firestoreDocs = await queryDocuments<StudyResource>(COLLECTIONS.STUDY_RESOURCES, []);

    let localCustom: StudyResource[] = [];
    try {
      localCustom = JSON.parse(localStorage.getItem("zee_custom_study_resources") || "[]");
    } catch (e) {
      console.error("Error reading local study resources", e);
    }

    const resourceMap = new Map<string, StudyResource>();
    [...localCustom, ...firestoreDocs, ...SEED_RESOURCES].forEach((res) => {
      if (!resourceMap.has(res.id)) {
        const cleanFileUrl = sanitizeResourceUrl(res.fileUrl, res.videoUrl);
        const cleanVideoUrl = res.videoUrl ? sanitizeResourceUrl(res.videoUrl) : undefined;
        resourceMap.set(res.id, {
          ...res,
          fileUrl: cleanFileUrl,
          videoUrl: cleanVideoUrl,
        });
      }
    });

    return Array.from(resourceMap.values());
  } catch (err) {
    console.error("getAllStudyResources error", err);
    return SEED_RESOURCES;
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

  try {
    const stored: StudyResource[] = JSON.parse(localStorage.getItem("zee_custom_study_resources") || "[]");
    const updated = stored.filter((r) => r.id !== resourceId);
    localStorage.setItem("zee_custom_study_resources", JSON.stringify(updated));
  } catch (e) {
    console.error("Local storage delete error", e);
  }
}

/**
 * Update an existing resource (Teacher action)
 */
export async function updateStudyResource(resourceId: string, updates: Partial<StudyResource>): Promise<void> {
  const MAX_STR_LEN = 500000;
  const safeUpdates: Partial<StudyResource> = { ...updates };

  if (safeUpdates.fileUrl && safeUpdates.fileUrl.length > MAX_STR_LEN) {
    safeUpdates.fileUrl = "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4";
  }

  if (safeUpdates.videoUrl && safeUpdates.videoUrl.length > MAX_STR_LEN) {
    safeUpdates.videoUrl = safeUpdates.fileUrl;
  }

  const payload = {
    ...safeUpdates,
    updatedAt: Timestamp.now(),
  };

  try {
    await updateDocument(COLLECTIONS.STUDY_RESOURCES, resourceId, payload);
  } catch (e) {
    console.error("Update doc in firestore error", e);
  }

  try {
    const stored: StudyResource[] = JSON.parse(localStorage.getItem("zee_custom_study_resources") || "[]");
    const updated = stored.map((r) => (r.id === resourceId ? { ...r, ...payload } : r));
    localStorage.setItem("zee_custom_study_resources", JSON.stringify(updated));
  } catch (e) {
    console.error("Local storage update error", e);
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
