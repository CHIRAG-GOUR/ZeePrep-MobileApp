import { setDocument, queryDocuments, deleteDocument, COLLECTIONS, where, orderBy, updateDocument, Timestamp, getDocument, inMySchool, mySchoolId } from "@/lib/firestore";
import { httpsCallable } from "firebase/functions";
import { functions } from "@/lib/firebase";
import type { StudyResource, StudentResourceViewLog, StudyResourceType } from "@/types";

// No seed resources — all resources come from Firebase Storage + Firestore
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
    videoUrl: data.videoUrl || (data.resourceType === "video" ? data.fileUrl : ""),
    uploadedBy: data.uploadedBy,
    uploaderName: data.uploaderName || "Teacher",
    institutionId: data.institutionId || "",
    schoolId: mySchoolId(),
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
      ...inMySchool(),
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
        ...inMySchool(),
      ]);
      return docs;
    }
    return await queryDocuments<StudyResource>(COLLECTIONS.STUDY_RESOURCES, inMySchool());
  } catch (err) {
    console.error("getAdminStudyResources error", err);
    return [];
  }
}

interface ServerResource {
  id: string; title: string; description: string; url: string; type: string; mimeType: string;
  fileName: string; fileSize: number; subject: string; grade: string; section: string; board: string;
  stream: string; status: string; uploadedByName: string; createdAt: string; updatedAt: string;
  storagePath?: string; uploadedBy?: string;
}

const RESOURCE_TYPES: StudyResourceType[] = ["pdf", "excel", "word", "image", "video", "audio", "text"];

function resourceTypeOf(r: ServerResource): StudyResourceType {
  const t = String(r.type || "").toLowerCase();
  if ((RESOURCE_TYPES as string[]).includes(t)) return t as StudyResourceType;
  const hint = `${r.mimeType} ${r.fileName} ${r.url}`.toLowerCase();
  if (/pdf/.test(hint)) return "pdf";
  if (/video|\.mp4|\.mov|\.webm|youtube\.com|youtu\.be/.test(hint)) return "video";
  if (/audio|\.mp3|\.m4a|\.wav/.test(hint)) return "audio";
  if (/image|\.png|\.jpe?g|\.webp|\.gif/.test(hint)) return "image";
  if (/sheet|excel|\.xlsx?|\.csv/.test(hint)) return "excel";
  if (/word|\.docx?/.test(hint)) return "word";
  return "other";
}

const toTimestamp = (iso: string) => Timestamp.fromDate(iso ? new Date(iso) : new Date(0));

/**
 * Study material for the signed-in user. The server (getMyStudyResources) applies the one
 * visibility rule shared with the mobile app: class, section, board, stream, school, archived.
 * Students cannot read study_resources directly.
 */
export async function getMyStudyResources(): Promise<StudyResource[]> {
  const call = httpsCallable<unknown, { resources: ServerResource[] }>(functions, "getMyStudyResources", { timeout: 30000 });
  const { data } = await call({});
  return (data.resources || []).map((r) => {
    const resourceType = resourceTypeOf(r);
    return {
      id: r.id,
      title: r.title,
      description: r.description,
      subjectName: r.subject,
      grade: r.grade,
      board: r.board,
      section: r.section,
      stream: r.stream,
      status: r.status === "archived" ? "archived" : "active",
      resourceType,
      type: r.type,
      fileUrl: r.url,
      storagePath: r.storagePath,
      fileName: r.fileName,
      fileSize: r.fileSize,
      mimeType: r.mimeType,
      videoUrl: resourceType === "video" ? r.url : "",
      uploadedBy: r.uploadedBy || "",
      uploaderName: r.uploadedByName,
      createdAt: toTimestamp(r.createdAt),
      updatedAt: toTimestamp(r.updatedAt || r.createdAt),
    };
  });
}

/**
 * Fetch all resources (Super Admin action)
 */
export async function getAllStudyResources(): Promise<StudyResource[]> {
  try {
    const firestoreDocs = await queryDocuments<StudyResource>(COLLECTIONS.STUDY_RESOURCES, inMySchool());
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
    // Starts with the uid, not the time: time-ordered ids pile writes onto one index range.
    const logId = `${studentUid}_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const logDoc: StudentResourceViewLog = {
      id: logId,
      studentId: studentUid,
      resourceId,
      resourceTitle,
      grade,
      schoolId: mySchoolId(),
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
