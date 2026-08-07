import {
  setDocument,
  queryDocuments,
  deleteDocument,
  COLLECTIONS,
  where,
  orderBy,
  updateDocument,
  Timestamp,
  getDocument,
} from "@/lib/firestore";
import type { StudyResource, StudentResourceViewLog, StudyResourceType } from "@/types";

// No seed resources — all resources come from Firebase Storage + Firestore
export const SEED_RESOURCES: StudyResource[] = [];

export interface StudentResourceFilterOptions {
  grade: string;
  board?: string;
  section?: string;
  stream?: string; // Science | Commerce | Arts
  subjectName?: string;
}

/**
 * Upload a new study resource (Teacher action)
 * fileUrl MUST be a Firebase Storage HTTPS download URL — never blob://, idb://, or base64.
 */
export async function uploadStudyResource(data: {
  title: string;
  description?: string;
  subjectName?: string;
  grade: string;
  board?: string;
  section?: string;
  stream?: string;
  resourceType: StudyResourceType;
  fileUrl: string; // Firebase Storage HTTPS download URL
  storagePath: string; // Firebase Storage path
  fileName: string;
  fileSize?: number;
  mimeType?: string;
  videoUrl?: string;
  uploadedBy: string;
  uploaderName: string;
  institutionId?: string;
}): Promise<string> {
  const resourceId = `res-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const now = Timestamp.now();

  const newResource: StudyResource = {
    id: resourceId,
    title: data.title,
    description: data.description || "",
    subjectName: data.subjectName || "General",
    grade: String(data.grade),
    board: data.board || "All",
    section: data.section || "All",
    stream: data.stream || "All",
    status: "active",
    resourceType: data.resourceType,
    fileUrl: data.fileUrl,
    storagePath: data.storagePath,
    fileName: data.fileName,
    fileSize: data.fileSize || 0,
    mimeType: data.mimeType || "",
    videoUrl: data.videoUrl || (data.resourceType === "video" ? data.fileUrl : undefined),
    uploadedBy: data.uploadedBy,
    uploaderName: data.uploaderName || "Teacher",
    institutionId: data.institutionId || "",
    version: 1,
    createdAt: now,
    updatedAt: now,
  };

  await setDocument(COLLECTIONS.STUDY_RESOURCES, resourceId, newResource);

  // Audit log event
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
        board: data.board,
        section: data.section,
        stream: data.stream,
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
 * Fetch resources for a specific Teacher (Teacher action)
 * Teachers MUST ONLY see the resources they personally uploaded.
 */
export async function getTeacherStudyResources(teacherUid: string): Promise<StudyResource[]> {
  try {
    if (!teacherUid) return [];
    const docs = await queryDocuments<StudyResource>(COLLECTIONS.STUDY_RESOURCES, [
      where("uploadedBy", "==", teacherUid),
    ]);
    return docs;
  } catch (err) {
    console.error("getTeacherStudyResources error", err);
    return [];
  }
}

/**
 * Fetch resources for an Institution (Admin action)
 */
export async function getAdminStudyResources(institutionId?: string): Promise<StudyResource[]> {
  try {
    if (institutionId) {
      const docs = await queryDocuments<StudyResource>(COLLECTIONS.STUDY_RESOURCES, [
        where("institutionId", "==", institutionId),
      ]);
      return docs;
    }
    return await queryDocuments<StudyResource>(COLLECTIONS.STUDY_RESOURCES, []);
  } catch (err) {
    console.error("getAdminStudyResources error", err);
    return [];
  }
}

/**
 * Fetch resources for a Student with strict filtering:
 * Board, Class/Grade, Section, Stream (11-12), Subject, and Active status.
 * Super Admins bypass filtering to access all resources.
 */
export async function getStudentStudyResources(
  filterOpts: string | StudentResourceFilterOptions,
  isSuperAdmin: boolean = false
): Promise<StudyResource[]> {
  try {
    const targetGrade = typeof filterOpts === "string" ? filterOpts : filterOpts.grade;
    const isAllOrSuper = isSuperAdmin || targetGrade === "all";

    let docs: StudyResource[] = [];
    if (isAllOrSuper) {
      docs = await queryDocuments<StudyResource>(COLLECTIONS.STUDY_RESOURCES, []);
    } else {
      docs = await queryDocuments<StudyResource>(COLLECTIONS.STUDY_RESOURCES, [
        where("grade", "==", String(targetGrade)),
      ]);
    }

    if (isSuperAdmin) {
      return docs; // Super admin sees all including archived
    }

    // Apply strict Student Visibility rules:
    return docs.filter((res) => {
      // 1. Must be active
      if (res.status === "archived") return false;

      if (typeof filterOpts === "object") {
        // 2. Board matching (if specified on resource and student)
        if (filterOpts.board && res.board && res.board !== "All" && res.board !== filterOpts.board) {
          return false;
        }

        // 3. Section matching (if specified on resource and student)
        if (filterOpts.section && res.section && res.section !== "All" && res.section !== filterOpts.section) {
          return false;
        }

        // 4. Stream matching for Grade 11-12 (if specified on resource and student)
        if (["11", "12"].includes(String(targetGrade)) && filterOpts.stream && res.stream && res.stream !== "All" && res.stream !== filterOpts.stream) {
          return false;
        }

        // 5. Subject matching (if specified)
        if (filterOpts.subjectName && filterOpts.subjectName !== "all" && res.subjectName && res.subjectName !== "General" && res.subjectName !== filterOpts.subjectName) {
          return false;
        }
      }

      return true;
    });
  } catch (err) {
    console.error("getStudentStudyResources error", err);
    return [];
  }
}

/**
 * Fetch all resources (Super Admin action)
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
 * Delete a resource (Teacher / Admin action)
 * Verification: Only owner teacher, admin, or super admin can delete.
 */
export async function deleteStudyResource(resourceId: string, requestingUserUid?: string, requestingUserRole?: string): Promise<void> {
  try {
    if (requestingUserUid && requestingUserRole && requestingUserRole === "teacher") {
      const doc = await getDocument<StudyResource>(COLLECTIONS.STUDY_RESOURCES, resourceId);
      if (doc && doc.uploadedBy !== requestingUserUid) {
        throw new Error("Unauthorized: Teachers can only delete their own uploaded resources.");
      }
    }
    await deleteDocument(COLLECTIONS.STUDY_RESOURCES, resourceId);
  } catch (e) {
    console.error("Delete doc from firestore error", e);
    throw e;
  }
}

/**
 * Update an existing resource (Teacher action — version increment supported)
 */
export async function updateStudyResource(resourceId: string, updates: Partial<StudyResource>, requestingUserUid?: string, requestingUserRole?: string): Promise<void> {
  try {
    if (requestingUserUid && requestingUserRole && requestingUserRole === "teacher") {
      const doc = await getDocument<StudyResource>(COLLECTIONS.STUDY_RESOURCES, resourceId);
      if (doc && doc.uploadedBy !== requestingUserUid) {
        throw new Error("Unauthorized: Teachers can only edit their own uploaded resources.");
      }
    }

    const currentDoc = await getDocument<StudyResource>(COLLECTIONS.STUDY_RESOURCES, resourceId);
    const newVersion = (currentDoc?.version || 1) + 1;

    const payload = {
      ...updates,
      version: newVersion,
      updatedAt: Timestamp.now(),
    };

    await updateDocument(COLLECTIONS.STUDY_RESOURCES, resourceId, payload);
  } catch (e) {
    console.error("Update doc in firestore error", e);
    throw e;
  }
}

/**
 * Archive or Restore a resource
 */
export async function toggleResourceArchiveStatus(resourceId: string, currentStatus?: "active" | "archived"): Promise<void> {
  const newStatus = currentStatus === "archived" ? "active" : "archived";
  await updateDocument(COLLECTIONS.STUDY_RESOURCES, resourceId, {
    status: newStatus,
    updatedAt: Timestamp.now(),
  });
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

  // Save to localStorage for instant UI responsiveness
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

  try {
    const key = `student_study_time_${studentUid}`;
    resourceStudySecs = Number(localStorage.getItem(key) || "0");
  } catch (e) {
    console.error("Error reading student local study time", e);
  }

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
