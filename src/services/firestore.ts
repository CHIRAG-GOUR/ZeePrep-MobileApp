import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  setDoc,
  updateDoc,
  addDoc,
  deleteDoc,
  serverTimestamp,
  onSnapshot,
  getCountFromServer,
  getAggregateFromServer,
  average,
  type Query,
  type DocumentData,
  type QueryConstraint,
} from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { ref as storageRefFn, uploadBytes, getDownloadURL } from "firebase/storage";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { auth, db, storage, functions } from "../lib/firebase";
import { evaluateQuestionAnswer } from "../utils/answer-evaluator";
import { isSuperAdminUser, useAuthStore } from "../stores/auth-store";
import { normalizeGrade } from "../utils/grade-normalizer";
import { resolveActualTopic } from "./weak-topic-resource-engine";
import { normalizeQuestionOption } from "../utils/question-normalizer";
import { validateExamComposition } from "../utils/exam-validator";
import type {
  User,
  Exam,
  Question,
  ExamAttempt,
  Report,
  DetailedQuestionAnalysis,
  StudyResource,
  AuditLog,
  AcademicSession,
  ClassGrade,
  QuestionLevel,
  UserRole,
  TeacherReview,
  LeaderboardEntry,
  LoginAuditRecord,
} from "../types";

/** Schools are separate (firestore.rules): every list query except a superadmin's is limited to the user's school. */
function inMySchool(): QueryConstraint[] {
  const u = useAuthStore.getState().user;
  return isSuperAdminUser(u) ? [] : [where("schoolId", "==", u?.schoolId || "")];
}

// ==========================================
// 1. USER & ROLE MANAGEMENT
// ==========================================

export async function getUserProfile(uid: string): Promise<User | null> {
  try {
    const userDoc = await getDoc(doc(db, "users", uid));
    if (userDoc.exists()) {
      return { uid: userDoc.id, ...userDoc.data() } as User;
    }
    return null;
  } catch (error) {
    console.error("Error fetching user profile:", error);
    return null;
  }
}

export async function createOrUpdateUserProfile(user: Partial<User> & { uid: string }): Promise<User> {
  try {
    const ref = doc(db, "users", user.uid);
    const dataToSave = {
      ...user,
      updatedAt: new Date().toISOString(),
      createdAt: user.createdAt || new Date().toISOString(),
    };
    await setDoc(ref, dataToSave, { merge: true });
    return dataToSave as User;
  } catch (error) {
    console.error("Error creating/updating user profile:", error);
    throw error;
  }
}

async function convertUriToBase64DataUrl(uri: string): Promise<string> {
  try {
    const response = await fetch(uri);
    const blob = await response.blob();
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === "string") {
          resolve(reader.result);
        } else {
          resolve(uri);
        }
      };
      reader.onerror = () => resolve(uri);
      reader.readAsDataURL(blob);
    });
  } catch (e) {
    console.warn("Base64 conversion fallback failed, keeping raw uri:", e);
    return uri;
  }
}

/**
 * Updates a user's profile photo.
 * If given a local file uri, attempts upload to Firebase Storage,
 * and automatically falls back to Base64 Data URI directly in Firestore if Storage is unauthorized.
 */
export async function updateUserProfilePhoto(
  uid: string,
  photoUriOrUrl: string
): Promise<{ success: boolean; photoUrl?: string; error?: string }> {
  try {
    let finalUrl = photoUriOrUrl;

    // If local file URI (file://, blob:, ph://, content://), try upload or convert to base64 Data URL
    if (
      !photoUriOrUrl.startsWith("http://") &&
      !photoUriOrUrl.startsWith("https://") &&
      !photoUriOrUrl.startsWith("data:")
    ) {
      let uploadedToStorage = false;
      if (storage) {
        try {
          const storagePath = `profile_photos/${uid}/${Date.now()}_avatar.jpg`;
          const storageRef = storageRefFn(storage, storagePath);
          const response = await fetch(photoUriOrUrl);
          const blob = await response.blob();
          await uploadBytes(storageRef, blob);
          finalUrl = await getDownloadURL(storageRef);
          uploadedToStorage = true;
        } catch (storageErr) {
          console.warn("[ZeePrep] Firebase Storage write unauthorized, falling back to direct Base64 Data URL:", storageErr);
        }
      }

      if (!uploadedToStorage) {
        finalUrl = await convertUriToBase64DataUrl(photoUriOrUrl);
      }
    }

    const userRef = doc(db, "users", uid);
    await updateDoc(userRef, {
      avatarUrl: finalUrl,
      photoURL: finalUrl,
      updatedAt: new Date().toISOString(),
    });

    return { success: true, photoUrl: finalUrl };
  } catch (error: any) {
    console.error("Error updating user profile photo:", error);
    return { success: false, error: error?.message || "Failed to update profile photo." };
  }
}

/**
 * Removes a user's profile photo and resets avatar to initials.
 */
export async function removeUserProfilePhoto(
  uid: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const userRef = doc(db, "users", uid);
    await updateDoc(userRef, {
      avatarUrl: "",
      photoURL: "",
      updatedAt: new Date().toISOString(),
    });
    return { success: true };
  } catch (error: any) {
    console.error("Error removing user profile photo:", error);
    return { success: false, error: error?.message || "Failed to remove profile photo." };
  }
}

/**
 * Resolves a Login ID to the sign-in email via the resolveLoginId Cloud Function.
 * Returns a minimal stub (email only); the full profile is read after sign-in.
 */
export async function getUserByLoginId(loginId: string): Promise<User | null> {
  const email = await resolveLoginIdToEmail(loginId);
  return email ? ({ uid: "", email, name: "", role: "student", status: "active" } as User) : null;
}

export async function resolveLoginIdToEmail(loginId: string): Promise<string | null> {
  const clean = String(loginId || "").trim();
  if (!clean) return null;
  try {
    const call = httpsCallable<{ loginId: string }, { email: string }>(functions, "resolveLoginId");
    const { data } = await call({ loginId: clean });
    return data?.email || null;
  } catch (err: any) {
    const code = String(err?.code || "");
    if (code.includes("not-found") || code.includes("invalid-argument")) return null;
    throw err;
  }
}

/** Schools a user can join or be moved to (public list, managed by superadmins). */
export async function getSchools(): Promise<{ id: string; name: string }[]> {
  const snap = await getDocs(collection(db, "schools"));
  return snap.docs.map((d) => ({ id: d.id, name: String(d.get("name") || d.id) })).sort((a, b) => a.name.localeCompare(b.name));
}

export async function getAllUsers(roleFilter?: UserRole): Promise<User[]> {
  try {
    // Ordered by email, which every account has (ordering by createdAt silently dropped
    // provisioned accounts that have no createdAt). Bounded: the website pages through the rest.
    const byRole = roleFilter ? [where("role", "==", roleFilter)] : [];
    const snapshot = await getDocs(query(collection(db, "users"), ...byRole, ...inMySchool(), orderBy("email"), limit(200)));
    const users: User[] = snapshot.docs.map((d) => ({ uid: d.id, ...d.data() } as User));
    const time = (v: unknown) => new Date((v as any)?.toDate?.() ?? (v as any) ?? 0).getTime() || 0;
    return users.sort((a, b) => time(b.createdAt) - time(a.createdAt));
  } catch (error) {
    return [];
  }
}

/** Teachers and self-registered students of the viewer's school waiting for approval. */
export async function getPendingApprovals(): Promise<User[]> {
  try {
    const q = query(
      collection(db, "users"),
      where("status", "==", "pending"),
      ...inMySchool()
    );
    const snapshot = await getDocs(q);
    const teachers: User[] = [];
    snapshot.forEach((d) => {
      teachers.push({ uid: d.id, ...d.data() } as User);
    });
    return teachers;
  } catch (error) {
    return [];
  }
}

export async function updateUserAccountStatus(
  targetUid: string,
  status: "active" | "disabled" | "rejected",
  approvalStatus?: "approved" | "rejected",
  performedBy?: User
): Promise<boolean> {
  try {
    await updateDoc(doc(db, "users", targetUid), {
      status,
      approvalStatus: approvalStatus || (status === "active" ? "approved" : "rejected"),
      updatedAt: new Date().toISOString(),
    });

    if (performedBy) {
      await logAuditEvent({
        action: `USER_STATUS_${status.toUpperCase()}`,
        performedBy: performedBy.uid,
        performedByName: performedBy.name,
        targetUser: targetUid,
        details: `Account status updated to ${status}`,
        timestamp: new Date().toISOString(),
      });
    }

    return true;
  } catch (error) {
    console.error("Error updating user account status:", error);
    return false;
  }
}

// ==========================================
// 2. ACADEMIC HIERARCHY MANAGEMENT
// ==========================================

const DEFAULT_CLASS_GRADES: ClassGrade[] = [
  {
    id: "grade_9",
    gradeNumber: "9",
    name: "Grade 9",
    board: "CBSE",
    sections: ["A", "B"],
  },
  {
    id: "grade_10",
    gradeNumber: "10",
    name: "Grade 10",
    board: "CBSE",
    sections: ["A", "B", "C"],
  },
  {
    id: "grade_11",
    gradeNumber: "11",
    name: "Grade 11",
    board: "CBSE",
    sections: ["A", "B"],
    streams: ["Science", "Commerce", "Arts"],
  },
  {
    id: "grade_12",
    gradeNumber: "12",
    name: "Grade 12",
    board: "CBSE",
    sections: ["A", "B"],
    streams: ["Science", "Commerce", "Arts"],
  },
];

export async function getAcademicSessions(): Promise<AcademicSession[]> {
  try {
    const snapshot = await getDocs(collection(db, "academicSessions"));
    const list: AcademicSession[] = [];
    snapshot.forEach((d) => list.push({ id: d.id, ...d.data() } as AcademicSession));
    return list.length > 0 ? list : [{ id: "2026-2027", name: "2026-2027", isCurrent: true }];
  } catch (error) {
    return [{ id: "2026-2027", name: "2026-2027", isCurrent: true }];
  }
}

export async function getClassGrades(): Promise<ClassGrade[]> {
  try {
    const snapshot = await getDocs(collection(db, "classes"));
    const list: ClassGrade[] = [];
    snapshot.forEach((d) => list.push({ id: d.id, ...d.data() } as ClassGrade));
    return list.length > 0 ? list : DEFAULT_CLASS_GRADES;
  } catch (error) {
    return DEFAULT_CLASS_GRADES;
  }
}

export async function saveClassGrade(gradeData: ClassGrade): Promise<boolean> {
  try {
    const ref = doc(db, "classes", gradeData.id || `grade_${gradeData.gradeNumber}`);
    await setDoc(ref, gradeData);
    return true;
  } catch (error) {
    console.error("Error saving class grade:", error);
    return false;
  }
}

// ==========================================
// 3. QUESTION BANK MANAGEMENT (LEVEL 1, 2, 3)
// ==========================================

export async function getQuestionBank(
  subject?: string,
  grade?: string,
  level?: QuestionLevel
): Promise<Question[]> {
  try {
    let q = query(collection(db, "questions"), limit(100));
    const snapshot = await getDocs(q);
    const questions: Question[] = [];

    snapshot.forEach((docSnap) => {
      const data = docSnap.data() as Question;

      if (subject && data.subject && normalizeSubject(String(data.subject)) !== normalizeSubject(String(subject))) return;
      if (grade && data.grade && normalizeGrade(String(data.grade)) !== normalizeGrade(String(grade))) return;
      if (level && data.level && data.level !== level) return;

      questions.push({ ...data, id: docSnap.id });
    });

    return questions;
  } catch (error) {
    console.error("Error fetching question bank:", error);
    return [];
  }
}

export async function addQuestionToBank(question: Partial<Question>, teacher?: User | null): Promise<Question | null> {
  try {
    const qDocRef = doc(collection(db, "questions"));
    const newQuestion: Question = {
      id: qDocRef.id,
      text: question.text || "",
      type: question.type || "mcq",
      level: question.level || "level1",
      options: question.options || [],
      correctAnswer: question.correctAnswer || "",
      explanation: question.explanation || "",
      difficulty: question.difficulty || "medium",
      subject: question.subject || teacher?.subject || "General",
      grade: question.grade || teacher?.grade || "10",
      chapter: question.chapter || "",
      topic: question.topic || "",
      marks: question.marks || 1,
      negativeMarks: question.negativeMarks || 0,
      createdBy: teacher?.uid || question.createdBy || "teacher",
      isTeacherAuthority: true, // TEACHER AUTHORITY RULE: Teachers' questions are preserved as uploaded
      version: 1,
      createdAt: new Date().toISOString(),
    };

    await setDoc(qDocRef, newQuestion);
    return newQuestion;
  } catch (error) {
    console.error("Error adding question to bank:", error);
    return null;
  }
}

// ==========================================
// 4. EXAM MANAGEMENT & CREATION (MANUAL & BLUEPRINT)
// ==========================================

export async function getStudentExams(user: User | null): Promise<Exam[]> {
  if (!user) return [];
  try {
    let snapshot;
    try {
      const q = query(
        collection(db, "exams"),
        where("status", "==", "published"),
        ...inMySchool()
      );
      snapshot = await getDocs(q);
    } catch (queryErr) {
      console.warn("Primary student exams query failed, falling back to full collection query:", queryErr);
      snapshot = await getDocs(query(collection(db, "exams"), ...inMySchool()));
    }

    const exams: Exam[] = [];
    const studentGradeNormalized = user.grade ? normalizeGrade(String(user.grade)) : "";

    snapshot.forEach((docSnap) => {
      const data = docSnap.data() as Exam;
      const status = (data.status || "").toLowerCase();

      // Ensure status is published (unless admin/teacher)
      if (status !== "published" && status !== "active") return;
      if ((data as any).isArchived) return;

      // Strict grade matching:
      // If student has a grade (e.g. 11), exam must have a matching grade.
      // Ungraded or mismatch test exams are hidden from student view and kept for superadmin.
      if (studentGradeNormalized) {
        if (!data.grade) return;
        if (normalizeGrade(String(data.grade)) !== studentGradeNormalized) return;
      }
      if (user.section && data.section && String(data.section).trim().toUpperCase() !== String(user.section).trim().toUpperCase()) return;
      if (user.stream && data.stream && String(data.stream).trim().toLowerCase() !== String(user.stream).trim().toLowerCase()) return;

      exams.push({ ...data, id: docSnap.id });
    });

    // Client-side sort by createdAt descending
    exams.sort((a, b) => {
      const dateA = new Date(a.createdAt || 0).getTime();
      const dateB = new Date(b.createdAt || 0).getTime();
      return dateB - dateA;
    });

    return exams;
  } catch (error) {
    console.error("Error fetching student exams:", error);
    return [];
  }
}

export async function getTeacherExams(teacher: User): Promise<Exam[]> {
  try {
    const snapshot = await getDocs(query(collection(db, "exams"), ...inMySchool()));
    const exams: Exam[] = [];

    snapshot.forEach((docSnap) => {
      const data = docSnap.data() as any;
      const examObj: Exam = { ...data, id: docSnap.id };

      // Superadmin / Admin see all exams
      if (teacher.role === "superadmin" || teacher.role === "admin") {
        exams.push(examObj);
        return;
      }

      // Teacher matching: match by createdBy, teacherId, authorId, teacherUid, or teacher subject/grade
      const isCreator =
        data.createdBy === teacher.uid ||
        data.teacherId === teacher.uid ||
        data.authorId === teacher.uid ||
        data.teacherUid === teacher.uid;

      const isSubjectMatch =
        teacher.subject &&
        data.subject &&
        String(data.subject).trim().toLowerCase() === String(teacher.subject).trim().toLowerCase();

      if (isCreator || isSubjectMatch || !data.createdBy) {
        exams.push(examObj);
      }
    });

    // Sort by createdAt descending
    exams.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());

    return exams;
  } catch (error) {
    console.error("Error fetching teacher exams:", error);
    return [];
  }
}

export async function createExam(examData: Partial<Exam>, creator?: User | null): Promise<Exam | null> {
  try {
    const examDocRef = doc(collection(db, "exams"));
    const newExam: Exam = {
      id: examDocRef.id,
      title: examData.title || "Untitled Examination",
      description: examData.description || "",
      subject: examData.subject || creator?.subject || "General",
      grade: examData.grade || creator?.grade || "10",
      section: examData.section || "",
      stream: examData.stream || "",
      academicSession: examData.academicSession || "2026-2027",
      durationMinutes: examData.durationMinutes || 30,
      totalMarks: examData.totalMarks || 50,
      passingMarks: examData.passingMarks || 20,
      passingPercentage: examData.passingPercentage || 40,
      negativeMarkingEnabled: examData.negativeMarkingEnabled || false,
      maxAttempts: examData.maxAttempts || 1,
      examType: examData.examType || "class_test",
      instructions: examData.instructions || ["Read all questions carefully.", "Attempt all mandatory sections."],
      questionIds: examData.questionIds || [],
      status: examData.status || "published",
      createdBy: creator?.uid || examData.createdBy || "teacher",
      schoolId: examData.schoolId || creator?.schoolId || useAuthStore.getState().user?.schoolId || "",
      createdByName: creator?.name || examData.createdByName || "Faculty Member",
      createdAt: new Date().toISOString(),
    };

    // Integrity gate: every question must match the exam's grade + subject
    // (normalized). Corrupted / cross-subject exams are refused, not stored.
    if (newExam.questionIds && newExam.questionIds.length > 0) {
      const examQuestions: Question[] = [];
      for (const qId of newExam.questionIds) {
        try {
          const qDoc = await getDoc(doc(db, "questions", qId));
          if (qDoc.exists()) examQuestions.push({ id: qDoc.id, ...(qDoc.data() as any) } as Question);
        } catch (e) {}
      }
      if (examQuestions.length > 0) {
        const validation = validateExamComposition(newExam, examQuestions);
        if (!validation.valid) {
          console.error("[ZeePrep] Exam creation blocked — question/exam mismatch:", validation.errors);
          return null;
        }
      }
    }

    await setDoc(examDocRef, newExam);
    return newExam;
  } catch (error) {
    console.error("Error creating exam:", error);
    return null;
  }
}

// Local Exam Draft Storage (Cross-Platform SecureStore / LocalStorage Resilience)
async function setDraftItem(key: string, value: string): Promise<void> {
  if (Platform.OS === "web") {
    try { localStorage.setItem(key, value); } catch (e) {}
  } else {
    await SecureStore.setItemAsync(key, value);
  }
}

async function getDraftItem(key: string): Promise<string | null> {
  if (Platform.OS === "web") {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  } else {
    return await SecureStore.getItemAsync(key);
  }
}

async function deleteDraftItem(key: string): Promise<void> {
  if (Platform.OS === "web") {
    try { localStorage.removeItem(key); } catch (e) {}
  } else {
    await SecureStore.deleteItemAsync(key);
  }
}

export async function saveExamDraftLocally(
  examId: string,
  studentId: string,
  draftData: {
    answers: Record<string, string | number>;
    markedForReview: string[];
    revisitedQuestions: string[];
    timeSpentPerQuestion: Record<string, number>;
    remainingSeconds: number;
  }
): Promise<void> {
  try {
    const key = `zeeprep_exam_draft_${examId}_${studentId}`;
    await setDraftItem(key, JSON.stringify(draftData));
  } catch (err) {
    console.error("Error saving local draft:", err);
  }
}

export async function getExamDraftLocally(examId: string, studentId: string) {
  try {
    const key = `zeeprep_exam_draft_${examId}_${studentId}`;
    const raw = await getDraftItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch (err) {
    console.error("Error retrieving local draft:", err);
    return null;
  }
}

export async function clearExamDraftLocally(examId: string, studentId: string): Promise<void> {
  try {
    const key = `zeeprep_exam_draft_${examId}_${studentId}`;
    await deleteDraftItem(key);
  } catch (err) {
    console.error("Error clearing local draft:", err);
  }
}

// Submit Exam Attempt & Generate Scorecard Report
export async function getStudentExamAttempts(examId: string, studentUid: string): Promise<ExamAttempt[]> {
  try {
    if (!examId || !studentUid) return [];

    const attemptsMap = new Map<string, ExamAttempt>();
    const qAttempts = query(
      collection(db, "examAttempts"),
      where("examId", "==", examId),
      where("studentId", "==", studentUid)
    );
    const snap = await getDocs(qAttempts);
    snap.forEach((docSnap) => {
      const data = { id: docSnap.id, ...docSnap.data() } as ExamAttempt;
      if (data.status === "submitted" || data.status === "processed") {
        attemptsMap.set(data.id, data);
      }
    });

    const list = Array.from(attemptsMap.values());
    list.sort((a, b) => (a.attemptNumber || 1) - (b.attemptNumber || 1));
    return list;
  } catch (err) {
    console.error("Error fetching student exam attempts:", err);
    return [];
  }
}

import {
  safeNumber,
  safeInteger,
  safePercentage,
  safeDuration,
} from "../utils/number-utils";

/** Delegates to the authoritative evaluator so every screen scores identically. */
export function checkIsAnswerCorrect(studentAns: any, q: Question): boolean {
  return evaluateQuestionAnswer(studentAns, q).isCorrect;
}


// In-memory report cache for instant, fail-safe lookup
const localReportCache = new Map<string, Report>();
const PERSISTENT_REPORTS_INDEX_KEY = "zeeprep_persistent_reports_index_v2";

/**
 * Reports are no longer written to device storage: SecureStore is not meant for large
 * documents, and earlier versions cached every student's report on teacher devices.
 * Kept as a no-op for API compatibility.
 */
export async function persistReportToDisk(_report: Report): Promise<void> {
  return;
}

let legacyDiskPurged = false;
/** Deletes report copies that earlier app versions stored on the device. */
export async function purgeLegacyReportDiskCache(): Promise<void> {
  if (legacyDiskPurged) return;
  legacyDiskPurged = true;
  try {
    const rawIndex = Platform.OS === "web"
      ? localStorage.getItem(PERSISTENT_REPORTS_INDEX_KEY)
      : await SecureStore.getItemAsync(PERSISTENT_REPORTS_INDEX_KEY);
    const index: string[] = rawIndex ? JSON.parse(rawIndex) : [];
    for (const repId of index) {
      const key = `zp_rep_${repId}`.replace(/[^A-Za-z0-9._-]/g, "_");
      try {
        if (Platform.OS === "web") localStorage.removeItem(`zp_rep_${repId}`);
        else await SecureStore.deleteItemAsync(key);
      } catch {}
    }
    if (Platform.OS === "web") localStorage.removeItem(PERSISTENT_REPORTS_INDEX_KEY);
    else await SecureStore.deleteItemAsync(PERSISTENT_REPORTS_INDEX_KEY);
  } catch {}
}

/** @deprecated Reports are read from Firestore. Purges legacy device copies and returns []. */
export async function loadPersistentReportsFromDisk(): Promise<Report[]> {
  await purgeLegacyReportDiskCache();
  return [];
}

/** In-memory cache used only as an offline fallback; Firestore is always read first. */
export function cacheReportLocally(report: Report) {
  if (report && report.id) {
    localReportCache.set(report.id, report);
    if (report.examId && report.studentId) {
      localReportCache.set(`${report.studentId}_${report.examId}`, report);
    }
  }
}

import { matchWeakTopicsWithZeePrepResources } from "./weak-topic-resource-engine";

/**
 * Adds weak-topic study recommendations to a student's own report (derived data only;
 * scores are computed by the submitExamAttempt Cloud Function and cannot be changed here).
 */
export async function ensureWeakTopicInsights(report: Report, viewer: User | null): Promise<Report> {
  if (!viewer || viewer.uid !== report.studentId) return report;
  if (Array.isArray(report.weakTopicInsights) && report.weakTopicInsights.length > 0) return report;
  if (!Array.isArray(report.detailedAnalysis) || report.detailedAnalysis.length === 0) return report;
  try {
    const availableResources = await getStudyResources(viewer, report.subject);
    const weakTopicInsights = await matchWeakTopicsWithZeePrepResources(report, availableResources);
    const weakTopics = weakTopicInsights.map((w: any) => w.topic);
    const enriched = { ...report, weakTopicInsights, weakTopics };
    updateDoc(doc(db, "reports", report.id), {
      weakTopicInsights: JSON.parse(JSON.stringify(weakTopicInsights)),
      weakTopics,
      updatedAt: new Date().toISOString(),
    }).catch((e) => console.warn("[ZeePrep] Could not store study recommendations:", e));
    return enriched;
  } catch (err) {
    console.warn("[ZeePrep] Weak-topic enrichment skipped:", err);
    return report;
  }
}

function mapDocumentToReport(docSnap: any): Report {
  const d = typeof docSnap.data === "function" ? docSnap.data() : docSnap;
  const id = docSnap.id || d.id || d.attemptId || `rep_${Math.random()}`;

  const detailedAnalysis: DetailedQuestionAnalysis[] | undefined = Array.isArray(d.detailedAnalysis)
    ? d.detailedAnalysis.map((q: any, idx: number) => ({
        questionId: String(q.questionId || idx),
        questionNumber: safeInteger(q.questionNumber, idx + 1),
        questionText: String(q.questionText || q.text || q.question || `Question ${idx + 1}`),
        correctAnswer: String(q.correctAnswer ?? ""),
        studentAnswer: String(q.studentAnswer ?? ""),
        isCorrect: Boolean(q.isCorrect),
        isUnanswered: Boolean(q.isUnanswered),
        marks: safeNumber(q.marks, 1),
        awardedMarks: safeNumber(q.awardedMarks, q.isCorrect ? safeNumber(q.marks, 1) : 0),
        negativeMarks: safeNumber(q.negativeMarks, 0),
        explanation: q.explanation ? String(q.explanation) : undefined,
        level: q.level,
        timeSpentSeconds: safeInteger(q.timeSpentSeconds ?? (q.timeSpentMs ? Math.round(q.timeSpentMs / 1000) : 0), 0),
        chapter: String(q.chapter || ""),
        topic: String(q.topic || "General"),
      }))
    : undefined;

  const rawTotalQ =
    d.totalQuestions ||
    (detailedAnalysis && detailedAnalysis.length > 0 ? detailedAnalysis.length : 0) ||
    (Array.isArray(d.questions) ? d.questions.length : 0) ||
    (Array.isArray(d.answers) ? d.answers.length : 0) ||
    (d.answers && typeof d.answers === "object" && !Array.isArray(d.answers) ? Object.keys(d.answers).length : 0);
  const totalQuestions = safeInteger(rawTotalQ, 0);

  let rawTotalMarks = d.totalMarks || d.totalScore;
  if (!rawTotalMarks || Number(rawTotalMarks) <= 0) {
    if (detailedAnalysis && detailedAnalysis.length > 0) {
      rawTotalMarks = detailedAnalysis.reduce((acc, q) => acc + (q.marks || 1), 0);
    } else {
      rawTotalMarks = totalQuestions > 0 ? totalQuestions : 100;
    }
  }
  const totalMarks = Math.max(1, safeNumber(rawTotalMarks, 100));

  const obtainedMarks = Math.max(0, safeNumber(d.obtainedMarks ?? d.score, 0));
  const percentage = safePercentage(obtainedMarks, totalMarks);
  const passed = d.passed !== undefined ? Boolean(d.passed) : d.passStatus === "Pass" || obtainedMarks >= totalMarks * 0.33;

  const correctAnswers = safeInteger(d.correctAnswers ?? d.correctCount ?? d.correct, 0);
  const incorrectAnswers = safeInteger(d.incorrectAnswers ?? d.incorrectCount ?? d.incorrect, 0);
  const unattempted = safeInteger(
    d.unattempted ?? d.skippedCount ?? d.skipped,
    Math.max(0, totalQuestions - (correctAnswers + incorrectAnswers))
  );

  const timeSpentSeconds = safeInteger(
    d.timeSpentSeconds ?? (d.totalTimeMs ? Math.round(d.totalTimeMs / 1000) : 0) ?? d.totalTimeSpent,
    0
  );
  const accuracy = safeInteger(
    d.accuracy,
    safePercentage(correctAnswers, Math.max(1, correctAnswers + incorrectAnswers))
  );

  let mostTimeSpentQuestion = d.mostTimeSpentQuestion;
  if (!mostTimeSpentQuestion && detailedAnalysis && detailedAnalysis.length > 0) {
    let maxT = -1;
    detailedAnalysis.forEach((qItem) => {
      if (qItem.timeSpentSeconds > maxT) {
        maxT = qItem.timeSpentSeconds;
        mostTimeSpentQuestion = {
          questionId: qItem.questionId,
          questionNumber: qItem.questionNumber || 1,
          questionText: qItem.questionText,
          topic: qItem.topic || "General",
          timeSpentSeconds: qItem.timeSpentSeconds,
        };
      }
    });
  }

  const mostTimeSpentTopic =
    d.mostTimeSpentTopic ||
    mostTimeSpentQuestion?.topic ||
    d.subject ||
    "General";

  const weakTopicInsights = Array.isArray(d.weakTopicInsights)
    ? d.weakTopicInsights
    : Array.isArray(d.weakTopicsData)
    ? d.weakTopicsData
    : [];

  const weakTopics = Array.isArray(d.weakTopics)
    ? d.weakTopics
    : weakTopicInsights.map((w: any) => w.topic || String(w));

  return {
    id,
    examId: d.examId || d.testId || "",
    examTitle: d.examTitle || d.title || d.testTitle || "Assessment Report",
    subject: d.subject || d.examSubject || "",
    schoolId: d.schoolId || "",
    schoolName: d.schoolName || "",
    teacherId: d.teacherId || "",
    studentId: d.studentId || d.userId || d.uid || "",
    studentName: d.studentName || d.userName || "Student",
    studentEmail: d.studentEmail || d.email || "",
    attemptNumber: safeInteger(d.attemptNumber, 1),
    maxAttempts: d.maxAttempts || 1,
    board: d.board || "",
    grade: d.grade || "",
    section: d.section || "",
    stream: d.stream || "",
    totalMarks,
    obtainedMarks,
    percentage,
    passed,
    totalQuestions,
    correctAnswers,
    incorrectAnswers,
    unattempted,
    timeSpentSeconds,
    accuracy,
    detailedAnalysis,
    mostTimeSpentQuestion,
    mostTimeSpentTopic,
    weakTopicInsights,
    weakTopics,
    strongTopics: Array.isArray(d.strongTopics) ? d.strongTopics : [],
    aiInsight: d.aiInsight,
    teacherRemarks: d.teacherRemarks || d.overallRemarks || d.teacherNotes || "",
    teacherReview: d.teacherReview,
    disqualified: Boolean(d.disqualified),
    disqualificationReason: d.disqualificationReason || "",
    negativeMarksApplied: safeNumber(d.negativeMarksApplied, 0),
    negativeMarkingEnabled: Boolean(d.negativeMarkingEnabled),
    attemptedQuestions: safeInteger(d.attemptedQuestions, correctAnswers + incorrectAnswers),
    submittedAt: d.submittedAt || d.createdAt || "",
    createdAt: d.createdAt || d.submittedAt || d.startedAt || new Date().toISOString(),
  };
}

/**
 * Loads one report. Reports share their attempt's id. Firestore is authoritative; the
 * in-memory cache is used only when the network is unavailable.
 */
export async function getStudentReport(idOrExamId: string, studentId?: string): Promise<Report | null> {
  if (!idOrExamId) return null;
  const id = String(idOrExamId).trim();
  let networkFailed = false;

  const tryGet = async (collectionName: string, docId: string) => {
    try {
      const snap = await getDoc(doc(db, collectionName, docId));
      return snap.exists() ? snap : null;
    } catch (e: any) {
      // A missing document is reported as permission-denied by rules that inspect it.
      if (String(e?.code || "").includes("unavailable")) networkFailed = true;
      return null;
    }
  };

  const reportSnap = await tryGet("reports", id);
  if (reportSnap) {
    const rep = mapDocumentToReport(reportSnap);
    cacheReportLocally(rep);
    return rep;
  }

  // Legacy clients stored scores on the attempt document as well.
  const attemptSnap = await tryGet("examAttempts", id);
  if (attemptSnap) {
    const status = attemptSnap.get("status");
    if (status === "submitted" || status === "processed") {
      const rep = mapDocumentToReport(attemptSnap);
      cacheReportLocally(rep);
      return rep;
    }
  }

  // An exam id: return the student's most recent report for it.
  if (studentId) {
    try {
      const snap = await getDocs(
        query(collection(db, "reports"), where("studentId", "==", studentId), where("examId", "==", id), limit(20))
      );
      const reports = snap.docs.map(mapDocumentToReport);
      reports.sort((a, b) => (b.attemptNumber || 1) - (a.attemptNumber || 1));
      if (reports[0]) {
        cacheReportLocally(reports[0]);
        return reports[0];
      }
    } catch (e: any) {
      if (String(e?.code || "").includes("unavailable")) networkFailed = true;
    }
  }

  if (networkFailed) {
    return localReportCache.get(id) || (studentId ? localReportCache.get(`${studentId}_${id}`) : undefined) || null;
  }
  return null;
}

function isAdminViewer(user: User | null | undefined): boolean {
  if (!user) return false;
  return user.role === "admin" || isSuperAdminUser(user);
}

/** Grade values a teacher is authorised for (must match Firestore rules exactly). */
function teacherGradeKeys(teacher: User): string[] {
  const anyT = teacher as any;
  const values = [
    teacher.grade,
    ...(Array.isArray(teacher.classIds) ? teacher.classIds : []),
    ...(Array.isArray(anyT.assignedGrades) ? anyT.assignedGrades : []),
  ]
    .filter((g) => g !== undefined && g !== null && String(g).trim() !== "")
    .map((g) => String(g));
  return Array.from(new Set(values)).slice(0, 10);
}

async function collectReports(queries: Query<DocumentData>[]): Promise<Report[]> {
  const settled = await Promise.allSettled(queries.map((q) => getDocs(q)));
  const map = new Map<string, Report>();
  settled.forEach((res) => {
    if (res.status === "fulfilled") {
      res.value.forEach((d) => map.set(d.id, mapDocumentToReport(d)));
    } else {
      console.warn("[ZeePrep] Report query failed:", res.reason?.code || res.reason);
    }
  });
  if (queries.length > 0 && settled.every((r) => r.status === "rejected")) {
    throw (settled[0] as PromiseRejectedResult).reason;
  }
  return Array.from(map.values()).sort(
    (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
  );
}

function reportTime(value: any): number {
  if (!value) return 0;
  if (typeof value?.toMillis === "function") return value.toMillis();
  const t = new Date(value).getTime();
  return Number.isFinite(t) ? t : 0;
}

/**
 * Reports a teacher is authorised to see: exams they own, plus their assigned grades.
 * Admins see the most recent reports across the platform. Each query is bounded.
 */
export async function getTeacherReports(teacher: User, options: { pageSize?: number } = {}): Promise<Report[]> {
  if (!teacher) return [];
  const pageSize = Math.min(Math.max(options.pageSize ?? 300, 1), 1000);
  const reportsRef = collection(db, "reports");
  const queries: Query<DocumentData>[] = [];

  if (isAdminViewer(teacher)) {
    queries.push(query(reportsRef, ...inMySchool(), orderBy("createdAt", "desc"), limit(pageSize)));
  } else {
    queries.push(query(reportsRef, where("teacherId", "==", teacher.uid), orderBy("createdAt", "desc"), limit(pageSize)));
    for (const grade of teacherGradeKeys(teacher)) {
      queries.push(query(reportsRef, where("grade", "==", grade), ...inMySchool(), orderBy("createdAt", "desc"), limit(pageSize)));
    }
  }

  try {
    let list = await collectReports(queries);
    if (!isAdminViewer(teacher) && teacher.section) {
      const section = String(teacher.section).trim().toLowerCase();
      list = list.filter((rep) => rep.teacherId === teacher.uid || !rep.section || String(rep.section).trim().toLowerCase() === section);
    }
    list.forEach(cacheReportLocally);
    list.sort((a, b) => reportTime(b.createdAt) - reportTime(a.createdAt));
    return list;
  } catch (error) {
    console.error("[ZeePrep] Error fetching teacher reports:", error, { teacherId: teacher?.uid });
    throw error;
  }
}

export async function updateTeacherRemarksOnReport(reportId: string, remarks: string): Promise<boolean> {
  try {
    await updateDoc(doc(db, "reports", reportId), {
      teacherRemarks: remarks,
      updatedAt: new Date().toISOString(),
    });
    return true;
  } catch (error) {
    console.error("[ZeePrep] Error updating teacher remarks:", error);
    return false;
  }
}

export async function getStudentReportsList(studentId: string): Promise<Report[]> {
  if (!studentId) return [];
  const reportsMap = new Map<string, Report>();
  const [reportsRes, attemptsRes] = await Promise.allSettled([
    getDocs(query(collection(db, "reports"), where("studentId", "==", studentId), limit(500))),
    getDocs(query(collection(db, "examAttempts"), where("studentId", "==", studentId), limit(500))),
  ]);

  if (reportsRes.status === "fulfilled") {
    reportsRes.value.forEach((docSnap) => reportsMap.set(docSnap.id, mapDocumentToReport(docSnap)));
  } else {
    console.warn("[ZeePrep] Notice querying reports for student:", reportsRes.reason);
  }
  // Legacy attempts that never got a separate report document.
  if (attemptsRes.status === "fulfilled") {
    attemptsRes.value.forEach((docSnap) => {
      const status = docSnap.get("status");
      if ((status === "submitted" || status === "processed") && !reportsMap.has(docSnap.id)) {
        reportsMap.set(docSnap.id, mapDocumentToReport(docSnap));
      }
    });
  }

  if (reportsRes.status === "rejected" && attemptsRes.status === "rejected") {
    // Offline: fall back to reports cached in this session.
    return Array.from(localReportCache.values()).filter((r) => r.studentId === studentId);
  }

  const list = Array.from(reportsMap.values());
  list.forEach(cacheReportLocally);
  list.sort((a, b) => reportTime(b.createdAt) - reportTime(a.createdAt));
  return list;
}

// ==========================================
// 5. STUDY RESOURCES
// ==========================================

/** Study material visible to this user (server applies the visibility rule), optionally one subject. */
export async function getStudyResources(user: User | null, subject?: string): Promise<StudyResource[]> {
  const { getResourcesForUser } = await import("./resource.service");
  const list = await getResourcesForUser(user);
  return list
    .filter((r) => r.status !== "archived")
    .filter((r) => !subject || subject === "All" || normalizeSubject(r.subject) === normalizeSubject(subject))
    .map((r) => ({ ...r, type: r.format } as unknown as StudyResource));
}

export async function addStudyResource(resourceData: Partial<StudyResource>, uploader?: User | null): Promise<StudyResource | null> {
  try {
    const resDocRef = doc(collection(db, "study_resources"));
    const newResource: StudyResource = {
      id: resDocRef.id,
      title: resourceData.title || "Untitled Material",
      description: resourceData.description || "",
      type: resourceData.type || "pdf",
      url: resourceData.url || "",
      storagePath: resourceData.storagePath || "",
      subject: resourceData.subject || uploader?.subject || "General",
      board: resourceData.board || uploader?.board || "CBSE",
      grade: resourceData.grade || uploader?.grade || "10",
      section: resourceData.section || "All",
      stream: resourceData.stream || "",
      status: "active",
      fileName: resourceData.fileName || "",
      fileSize: resourceData.fileSize || 0,
      mimeType: resourceData.mimeType || "",
      uploadedBy: uploader?.uid || resourceData.uploadedBy || "teacher",
      uploadedByName: uploader?.name || "Faculty Member",
      schoolId: resourceData.schoolId || (uploader as any)?.schoolId || "",
      schoolName: resourceData.schoolName || (uploader as any)?.schoolName || "",
      topic: resourceData.topic || "",
      chapter: resourceData.chapter || "",
      downloadCount: 0,
      createdAt: new Date().toISOString(),
    };

    await setDoc(resDocRef, newResource);
    return newResource;
  } catch (error) {
    console.error("[ZeePrep] Error adding study resource:", error);
    return null;
  }
}

export async function requestStudyResourceFromTeacher(
  student: User | null,
  topic: string,
  subject?: string,
  examTitle?: string,
  reportId?: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const notifRef = doc(collection(db, "notifications"));
    const newNotification = {
      id: notifRef.id,
      title: `Resource Request: ${topic}`,
      message: `${student?.name || "Student"} (${student?.grade ? `Class ${student.grade}` : "Class 10"}) is requesting study material/practice problems for "${topic}" in ${subject || "Exam"}.`,
      type: "resource_uploaded",
      recipientId: "all_teachers",
      recipientRole: "teacher",
      studentId: student?.uid || "",
      studentName: student?.name || "Student",
      studentEmail: student?.email || "",
      grade: student?.grade || "10",
      section: student?.section || "A",
      schoolId: student?.schoolId || "",
      subject: subject || "General",
      topic: topic,
      examTitle: examTitle || "",
      reportId: reportId || "",
      read: false,
      createdAt: new Date().toISOString(),
    };
    await setDoc(notifRef, newNotification);
    return { success: true };
  } catch (err: any) {
    console.error("[ZeePrep] Error requesting study resource:", err);
    return { success: false, error: err?.message || "Failed to notify teacher" };
  }
}

export interface TeacherResourceNotification {
  id: string;
  title: string;
  message: string;
  type: string;
  recipientId?: string;
  recipientRole?: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  grade: string;
  section: string;
  subject: string;
  topic: string;
  examTitle?: string;
  reportId?: string;
  read: boolean;
  createdAt: string;
}

export async function getTeacherNotifications(
  teacherSubject?: string,
  teacherGrade?: string
): Promise<TeacherResourceNotification[]> {
  try {
    const notifsRef = collection(db, "notifications");
    const q = query(notifsRef, ...inMySchool(), orderBy("createdAt", "desc"), limit(50));
    const snap = await getDocs(q);
    const results: TeacherResourceNotification[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data() as any;
      if (data.recipientRole === "teacher" || !data.recipientRole) {
        if (teacherSubject && data.subject && data.subject !== "General") {
          const s1 = String(teacherSubject).toLowerCase().trim();
          const s2 = String(data.subject).toLowerCase().trim();
          if (!s1.includes(s2) && !s2.includes(s1)) {
            return;
          }
        }
        results.push({ id: docSnap.id, ...data });
      }
    });
    return results;
  } catch (err: any) {
    console.error("[ZeePrep] Error fetching teacher notifications:", err);
    return [];
  }
}

export function subscribeToTeacherNotifications(
  callback: (notifications: TeacherResourceNotification[]) => void,
  teacherSubject?: string,
  teacherGrade?: string
): () => void {
  try {
    const notifsRef = collection(db, "notifications");
    const q = query(notifsRef, ...inMySchool(), orderBy("createdAt", "desc"), limit(50));
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const results: TeacherResourceNotification[] = [];
        snap.forEach((docSnap) => {
          const data = docSnap.data() as any;
          if (data.recipientRole === "teacher" || !data.recipientRole) {
            if (teacherSubject && data.subject && data.subject !== "General") {
              const s1 = String(teacherSubject).toLowerCase().trim();
              const s2 = String(data.subject).toLowerCase().trim();
              if (!s1.includes(s2) && !s2.includes(s1)) {
                return;
              }
            }
            results.push({ id: docSnap.id, ...data });
          }
        });
        callback(results);
      },
      (err) => {
        console.error("[ZeePrep] Error in notifications subscription:", err);
        callback([]);
      }
    );
    return unsubscribe;
  } catch (err) {
    console.error("[ZeePrep] Failed to setup notifications listener:", err);
    return () => {};
  }
}

export async function markNotificationAsRead(notificationId: string): Promise<boolean> {
  try {
    const notifRef = doc(db, "notifications", notificationId);
    await updateDoc(notifRef, { read: true });
    return true;
  } catch (err) {
    console.error("[ZeePrep] Failed to mark notification read:", err);
    return false;
  }
}

export async function deleteNotification(notificationId: string): Promise<boolean> {
  try {
    const notifRef = doc(db, "notifications", notificationId);
    await deleteDoc(notifRef);
    return true;
  } catch (err) {
    console.error("[ZeePrep] Failed to delete notification:", err);
    return false;
  }
}

/**
 * Admin views: the most recent reports platform-wide (bounded). Teachers are routed to
 * their authorised scope. Pass the viewer; without one the admin scope is assumed.
 */
export async function getAllStudentReports(viewer?: User | null, pageSize: number = 1000): Promise<Report[]> {
  if (viewer && !isAdminViewer(viewer)) {
    return getTeacherReports(viewer, { pageSize });
  }
  try {
    return await collectReports([
      query(collection(db, "reports"), ...inMySchool(), orderBy("createdAt", "desc"), limit(Math.min(pageSize, 2000))),
    ]);
  } catch (error) {
    console.error("[ZeePrep] Error in getAllStudentReports:", error);
    return [];
  }
}

// ==========================================
// 6. LEADERBOARDS & AUDIT LOGS
// ==========================================

/**
 * Leaderboard standings from the server-maintained `leaderboard` collection (one document
 * per student, updated atomically on each submission). Students never read other students'
 * reports or profiles to build it.
 */
export async function getAggregatedLeaderboard(
  gradeFilter?: string,
  subjectFilter?: string
): Promise<LeaderboardEntry[]> {
  try {
    const ref = collection(db, "leaderboard");
    const grade = gradeFilter && gradeFilter !== "all" ? normalizeGrade(gradeFilter) : "";
    const snap = await getDocs(
      // Ordered on the server so the top of a 10k-student grade is the real top (index: grade + bestPercentage).
      grade
        ? query(ref, where("grade", "==", grade), ...inMySchool(), orderBy("bestPercentage", "desc"), limit(300))
        : query(ref, ...inMySchool(), orderBy("bestPercentage", "desc"), limit(300))
    );
    let entries: LeaderboardEntry[] = snap.docs.map((d) => {
      const e = d.data() as any;
      return {
        id: `leader_${d.id}`,
        studentId: d.id,
        studentName: e.studentName || "Student",
        avatarUrl: e.avatarUrl || "",
        grade: e.grade || "",
        section: e.section || "",
        schoolName: e.schoolName || "",
        bestPercentage: Number(e.bestPercentage) || 0,
        avgPercentage: Number(e.avgPercentage) || 0,
        accuracy: Number(e.accuracy) || 0,
        totalAssessments: Number(e.totalAssessments) || 0,
        totalMarksObtained: Number(e.totalMarksObtained) || 0,
        totalMarksPossible: Number(e.totalMarksPossible) || 0,
        latestExamTitle: e.latestExamTitle || "",
        subject: e.subject || "",
        xpPoints: Number(e.xpPoints) || 0,
        lastActiveDate: e.lastActiveDate || "",
      } as LeaderboardEntry;
    });
    if (subjectFilter && subjectFilter !== "all") {
      const sf = subjectFilter.toLowerCase();
      entries = entries.filter((e) => (e.subject || "").toLowerCase().includes(sf));
    }
    entries.sort((a, b) => b.bestPercentage - a.bestPercentage || b.totalAssessments - a.totalAssessments);
    return entries.map((e, idx) => ({ ...e, rank: idx + 1 }));
  } catch (error) {
    console.error("[ZeePrep] Error loading leaderboard:", error);
    return [];
  }
}

/** Top reports for the signed-in student's own history (kept for API compatibility). */
export async function getLeaderboardData(): Promise<Report[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  const list = await getStudentReportsList(uid);
  return list.sort((a, b) => b.percentage - a.percentage).slice(0, 20);
}

/**
 * Records user login with IP address, device platform, and timestamps
 * in both the user profile document and the loginAudit security collection.
 */
export async function recordUserLoginAudit(
  user: User,
  ipAddress: string = "Unknown IP"
): Promise<void> {
  try {
    const timestamp = new Date().toISOString();
    const platform = Platform.OS;
    const deviceStr = `${Platform.OS} ${Platform.Version || ""}`.trim();

    // 1. Update user profile document with lastLogin details
    const userRef = doc(db, "users", user.uid);
    const existingHistory = user.loginHistory || [];
    const newHistoryEntry = {
      ip: ipAddress,
      timestamp,
      platform,
      userAgent: typeof navigator !== "undefined" ? (navigator as any).userAgent : undefined,
    };
    const updatedHistory = [newHistoryEntry, ...existingHistory.slice(0, 24)];

    await updateDoc(userRef, {
      lastLoginIp: ipAddress,
      lastLoginAt: timestamp,
      lastLoginPlatform: platform,
      lastLoginDevice: deviceStr,
      loginHistory: updatedHistory,
      updatedAt: timestamp,
    });

    // 2. Add structured audit record into loginAudit collection
    await addDoc(collection(db, "loginAudit"), {
      uid: user.uid,
      name: user.name || "Unknown User",
      email: user.email || "",
      loginId: user.loginId || "",
      role: user.role || "student",
      schoolName: user.schoolName || "",
      grade: user.grade || "",
      section: user.section || "",
      ipAddress,
      platform,
      device: deviceStr,
      timestamp,
      status: "success",
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn("[ZeePrep] Notice: Login audit record exception (non-fatal):", err);
  }
}

/**
 * Retrieves login audit logs for administrative security monitoring.
 */
export async function getLoginAuditLogs(limitCount: number = 50): Promise<LoginAuditRecord[]> {
  try {
    const q = query(collection(db, "loginAudit"), orderBy("timestamp", "desc"), limit(limitCount));
    const snapshot = await getDocs(q);
    const logs: LoginAuditRecord[] = [];
    snapshot.forEach((d) => logs.push({ id: d.id, ...d.data() } as LoginAuditRecord));
    return logs;
  } catch (error) {
    console.warn("Fallback query for login audits without index:", error);
    try {
      const snap = await getDocs(collection(db, "loginAudit"));
      const list: LoginAuditRecord[] = [];
      snap.forEach((d) => list.push({ id: d.id, ...d.data() } as LoginAuditRecord));
      list.sort((a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime());
      return list.slice(0, limitCount);
    } catch (e2) {
      console.error("Error in fallback login audit query:", e2);
      return [];
    }
  }
}

export interface PlatformMetrics {
  /** False when the counts could not be loaded; values are then 0 and must not be shown as real. */
  available: boolean;
  totalUsers: number;
  studentCount: number;
  teacherCount: number;
  adminCount: number;
  totalExams: number;
  totalReports: number;
  totalResources: number;
}

/**
 * Superadmin dashboard figures, all computed with Firestore server-side aggregations.
 * A value is null when it cannot be measured from the client (it is shown as "—").
 */
export async function getPlatformInsights(): Promise<Record<string, number | null>> {
  const safe = async <T,>(fn: () => Promise<T>): Promise<T | null> => {
    try {
      return await fn();
    } catch (e) {
      console.warn("[ZeePrep] Insight unavailable:", e);
      return null;
    }
  };
  const count = (q: Query<DocumentData>) => safe(async () => (await getCountFromServer(q)).data().count);
  const reportsRef = collection(db, "reports");
  const dayAgo = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const weekAgo = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();

  const [base, totalQuestions, activeExams, passedReports, avgScore, dailyLogins, weeklyLogins, totalSchools] = await Promise.all([
    getPlatformMetrics(),
    count(collection(db, "questions")),
    count(query(collection(db, "exams"), where("status", "in", ["published", "active"]), ...inMySchool())),
    count(query(reportsRef, where("passed", "==", true), ...inMySchool())),
    safe(async () => {
      const agg = await getAggregateFromServer(query(reportsRef, ...inMySchool()), { avg: average("percentage") });
      const v = agg.data().avg;
      return v === null || v === undefined ? null : Math.round(v);
    }),
    count(query(collection(db, "loginAudit"), where("timestamp", ">=", dayAgo))),
    count(query(collection(db, "loginAudit"), where("timestamp", ">=", weekAgo))),
    count(collection(db, "schools")),
  ]);

  const ok = base.available;
  return {
    totalSchools,
    teacherCount: ok ? base.teacherCount : null,
    studentCount: ok ? base.studentCount : null,
    adminCount: ok ? base.adminCount : null,
    totalExams: ok ? base.totalExams : null,
    totalReports: ok ? base.totalReports : null,
    totalResources: ok ? base.totalResources : null,
    totalQuestions,
    activeExams,
    passPercentage: ok && passedReports !== null && base.totalReports > 0 ? Math.round((passedReports / base.totalReports) * 100) : null,
    averageScore: avgScore,
    dailyLogins,
    weeklyLogins,
    storageUsageMb: null,
    apiCallsCount: null,
  };
}

/** Real platform counts via server-side aggregation (no full collection downloads). */
export async function getPlatformMetrics(): Promise<PlatformMetrics> {
  const count = async (q: Query<DocumentData>) => (await getCountFromServer(q)).data().count;
  try {
    const usersRef = collection(db, "users");
    const [totalUsers, studentCount, teacherCount, adminCount, superCount, totalExams, totalReports, totalResources] =
      await Promise.all([
        count(query(usersRef, ...inMySchool())),
        count(query(usersRef, where("role", "==", "student"), ...inMySchool())),
        count(query(usersRef, where("role", "==", "teacher"), ...inMySchool())),
        count(query(usersRef, where("role", "==", "admin"), ...inMySchool())),
        count(query(usersRef, where("role", "==", "superadmin"), ...inMySchool())),
        count(query(collection(db, "exams"), ...inMySchool())),
        count(query(collection(db, "reports"), ...inMySchool())),
        count(query(collection(db, "study_resources"), ...inMySchool())),
      ]);
    return {
      available: true,
      totalUsers,
      studentCount,
      teacherCount,
      adminCount: adminCount + superCount,
      totalExams,
      totalReports,
      totalResources,
    };
  } catch (error) {
    console.warn("[ZeePrep] Platform metrics unavailable:", error);
    return { available: false, totalUsers: 0, studentCount: 0, teacherCount: 0, adminCount: 0, totalExams: 0, totalReports: 0, totalResources: 0 };
  }
}

export async function logAuditEvent(event: Partial<AuditLog>): Promise<void> {
  try {
    const ref = doc(collection(db, "auditLogs"));
    await setDoc(ref, {
      id: ref.id,
      action: event.action || "UNKNOWN_ACTION",
      performedBy: event.performedBy || "SYSTEM",
      performedByName: event.performedByName || "System",
      targetUser: event.targetUser || "",
      details: event.details || "",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Error logging audit event:", error);
  }
}

export async function getAuditLogs(): Promise<AuditLog[]> {
  try {
    const q = query(collection(db, "auditLogs"), orderBy("timestamp", "desc"), limit(50));
    const snapshot = await getDocs(q);
    const logs: AuditLog[] = [];
    snapshot.forEach((d) => logs.push({ id: d.id, ...d.data() } as AuditLog));
    return logs;
  } catch (error) {
    console.error("Error fetching audit logs:", error);
    return [];
  }
}



/**
 * Computes Global Report Eligibility based on the 70% completed active exams threshold.
 */
export async function getGlobalReportStatus(user: User | null) {
  if (!user) {
    return {
      isUnlocked: false,
      completedCount: 0,
      activeExamsCount: 0,
      requiredCompletedCount: 1,
      completionPercentage: 0,
    };
  }

  try {
    const allExams = await getStudentExams(user);
    const activeExamsCount = Math.max(allExams.length, 1);
    const requiredCompletedCount = Math.max(1, Math.ceil(activeExamsCount * 0.70));

    const reports = await getStudentReportsList(user.uid);
    const completedCount = reports.length;
    const completionPercentage = Math.round((completedCount / activeExamsCount) * 100);
    const isUnlocked = completedCount >= requiredCompletedCount;

    return {
      isUnlocked,
      completedCount,
      activeExamsCount,
      requiredCompletedCount,
      completionPercentage,
    };
  } catch (err) {
    console.error("Error computing global report status:", err);
    return {
      isUnlocked: false,
      completedCount: 0,
      activeExamsCount: 1,
      requiredCompletedCount: 1,
      completionPercentage: 0,
    };
  }
}

const FUNCTIONS_BASE_URL = `https://us-central1-${process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || "zeeprep01"}.cloudfunctions.net`;

/**
 * Permanently deletes a user's Auth account, profile and Login ID via the
 * deleteUserAccount Cloud Function (admin, superadmin, or the user themselves).
 */
export async function deleteUserAccountPermanently(
  targetUid: string,
  _performedBy?: User
): Promise<boolean> {
  try {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error("Not signed in");
    const res = await fetch(`${FUNCTIONS_BASE_URL}/deleteUserAccount`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ uid: targetUid }),
    });
    if (!res.ok) {
      console.error("deleteUserAccount failed:", res.status, await res.text());
      return false;
    }
    return true;
  } catch (error) {
    console.error("Error deleting user permanently:", error);
    return false;
  }
}

/**
 * Permanently saves Teacher Review Annotations (Overall remarks, edited AI insights, topic/question remarks)
 * to Firestore, device persistent disk storage, and in-memory cache without modifying authoritative exam scores.
 */
export async function saveTeacherReviewToReport(
  reportId: string,
  review: TeacherReview,
  teacherUser: User
): Promise<{ success: boolean; updatedReport?: Report; error?: string }> {
  if (!teacherUser || (teacherUser.role !== "teacher" && teacherUser.role !== "admin" && teacherUser.role !== "superadmin")) {
    return { success: false, error: "Unauthorized: Only faculty members and administrators can modify teacher reviews." };
  }

  if (!reportId) {
    return { success: false, error: "Invalid report ID." };
  }

  try {
    const updatedReview: TeacherReview = {
      ...review,
      updatedBy: teacherUser.uid,
      updatedByName: teacherUser.name || "Faculty Member",
      updatedAt: new Date().toISOString(),
    };

    const updatePayload: Record<string, any> = {
      teacherReview: updatedReview,
      teacherRemarks: updatedReview.overallRemark || "",
      updatedAt: serverTimestamp(),
    };

    // 1. Update primary report document in Firestore
    const cleanId = String(reportId).trim();
    const primaryRef = doc(db, "reports", cleanId);
    await setDoc(primaryRef, updatePayload, { merge: true });

    // 2. Also update examAttempts if doc with same ID exists
    try {
      const attemptRef = doc(db, "examAttempts", cleanId);
      const attemptSnap = await getDoc(attemptRef);
      if (attemptSnap.exists()) {
        await setDoc(attemptRef, updatePayload, { merge: true });
      }
    } catch (attemptErr) {
      console.log("[ZeePrep Firestore] Notice updating examAttempt copy:", attemptErr);
    }

    // 3. Fetch latest report and update local persistent caches
    let fullReport = await getStudentReport(cleanId, teacherUser.uid);
    if (!fullReport) {
      fullReport = localReportCache.get(cleanId) || null;
    }

    if (fullReport) {
      fullReport = {
        ...fullReport,
        teacherReview: updatedReview,
        teacherRemarks: updatedReview.overallRemark || "",
      };
      localReportCache.set(cleanId, fullReport);
      if (fullReport.id) localReportCache.set(fullReport.id, fullReport);
      if (fullReport.examId && fullReport.studentId) {
        localReportCache.set(`${fullReport.studentId}_${fullReport.examId}`, fullReport);
      }
      await persistReportToDisk(fullReport);
    }

    // 4. Log Audit Event
    try {
      await logAuditEvent({
        action: "TEACHER_REVIEW_SAVED",
        performedBy: teacherUser.uid,
        performedByName: teacherUser.name,
        targetUser: fullReport?.studentId || "",
        details: `Saved faculty review and annotations for report ${cleanId}`,
        timestamp: new Date().toISOString(),
      });
    } catch (auditErr) {
      console.log("[ZeePrep Firestore] Notice logging teacher review audit:", auditErr);
    }

    return { success: true, updatedReport: fullReport || undefined };
  } catch (err: any) {
    console.error("[ZeePrep Firestore] Error saving teacher review:", err);
    return { success: false, error: err?.message || "Failed to save teacher review to Firebase." };
  }
}


// ════════════════════════════════════════════════════════════════════════════
//  BOARD PREPARATION FORECAST — persistence, caching & orchestration
//  (Additive layer on top of the authoritative report engine. Never mutates
//   factual reports. Tolerates permission/network errors like report storage.)
// ════════════════════════════════════════════════════════════════════════════
import {
  buildSubjectAssessmentProfile,
  generateBoardForecast,
  buildDeterministicSnapshot,
  FORECAST_MODEL_VERSION,
} from "./board-forecast-engine";
import { normalizeSubject } from "./weak-topic-resource-engine";
import type {
  SubjectForecastRecord,
  SubjectAssessmentProfile,
  BoardForecastSnapshot,
  ForecastHistoryPoint,
} from "../types/forecast";

const FORECAST_COLLECTION = "subjectForecasts";
const forecastCache = new Map<string, SubjectForecastRecord>();
const forecastInflight = new Map<string, Promise<SubjectForecastRecord>>();

function forecastDocId(studentId: string, subjectKey: string): string {
  const s = (studentId || "student").replace(/[^a-zA-Z0-9_-]/g, "");
  const sub = (subjectKey || "subject").replace(/[^a-zA-Z0-9_-]/g, "_");
  return `${s}__${sub}`;
}

function stripUndefined<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj));
}

async function persistForecastToDisk(record: SubjectForecastRecord): Promise<void> {
  try {
    const key = `zp_fc_${record.id}`;
    const serialized = JSON.stringify(record);
    if (Platform.OS === "web") {
      try { localStorage.setItem(key, serialized); } catch (e) {}
    } else {
      await SecureStore.setItemAsync(key, serialized);
    }
  } catch (e) {
    console.warn("[ZeePrep] Notice saving forecast to disk:", e);
  }
}

async function loadForecastFromDisk(id: string): Promise<SubjectForecastRecord | null> {
  try {
    const key = `zp_fc_${id}`;
    const raw = Platform.OS === "web"
      ? localStorage.getItem(key)
      : await SecureStore.getItemAsync(key);
    if (raw) return JSON.parse(raw) as SubjectForecastRecord;
  } catch (e) {}
  return null;
}

/** Read the persisted forecast (memory → disk → Firestore), newest wins. */
export async function getSubjectForecast(
  studentId: string,
  subjectKey: string
): Promise<SubjectForecastRecord | null> {
  const id = forecastDocId(studentId, subjectKey);
  if (forecastCache.has(id)) return forecastCache.get(id)!;

  const disk = await loadForecastFromDisk(id);
  if (disk) forecastCache.set(id, disk);

  try {
    const snap = await getDoc(doc(db, FORECAST_COLLECTION, id));
    if (snap.exists()) {
      const rec = snap.data() as SubjectForecastRecord;
      const chosen =
        !disk || (rec?.latest?.assessmentCount ?? 0) >= (disk.latest?.assessmentCount ?? 0)
          ? rec
          : disk;
      forecastCache.set(id, chosen);
      return chosen;
    }
  } catch (e) {
    console.warn("[ZeePrep] Notice reading forecast doc:", e);
  }
  return forecastCache.get(id) || disk;
}

/** Persist a forecast record to memory + disk + Firestore (best-effort). */
export async function saveSubjectForecast(record: SubjectForecastRecord): Promise<void> {
  const clean = stripUndefined({ ...record, updatedAt: new Date().toISOString() });
  forecastCache.set(clean.id, clean);
  persistForecastToDisk(clean).catch(() => {});
  try {
    await setDoc(doc(db, FORECAST_COLLECTION, clean.id), clean as any, { merge: true });
  } catch (e) {
    console.warn("[ZeePrep] Notice writing forecast doc (kept locally):", e);
  }
}

/**
 * Resolve the board-preparation forecast for one subject.
 * - Reuses a cached valid forecast when inputs are unchanged (no API spend).
 * - Regenerates via Gemini only when a new/changed assessment appears.
 * - Guards duplicate concurrent generation and stale-overwrite races.
 * - Never throws: on any failure returns a deterministic snapshot.
 */
export async function getBoardForecastForSubject(
  studentId: string,
  context: { subject: string; grade?: string; board?: string },
  opts?: { forceRegenerate?: boolean; reports?: Report[] }
): Promise<{
  profile: SubjectAssessmentProfile;
  snapshot: BoardForecastSnapshot;
  record: SubjectForecastRecord | null;
}> {
  const subjectKey = normalizeSubject(context.subject);
  const rawSubject = (context.subject || "General").trim();
  const subjectDisplay = rawSubject ? rawSubject.charAt(0).toUpperCase() + rawSubject.slice(1) : "General";
  const id = forecastDocId(studentId, subjectKey);

  const reports = opts?.reports || (await getStudentReportsList(studentId));
  const profile = buildSubjectAssessmentProfile(reports, {
    subjectKey,
    subjectDisplay,
    grade: context.grade,
    board: context.board,
  });
  const latestExamId = profile.dataPoints.length
    ? profile.dataPoints[profile.dataPoints.length - 1].examId
    : "";

  const cached = await getSubjectForecast(studentId, subjectKey);

  // No usable evidence → deterministic "insufficient" snapshot, no API spend.
  if (!profile.hasEnoughData) {
    const snapshot = buildDeterministicSnapshot(profile, studentId);
    snapshot.confidence = "insufficient";
    snapshot.summaryPointers = ["Not enough assessment data yet to forecast board preparation."];
    return { profile, snapshot, record: cached || null };
  }

  const stale =
    !!opts?.forceRegenerate ||
    !cached ||
    cached.latest?.latestExamId !== latestExamId ||
    (cached.latest?.assessmentCount ?? -1) !== profile.assessmentCount ||
    !String(cached.latest?.modelVersion || "").startsWith(FORECAST_MODEL_VERSION);

  if (!stale && cached) {
    return { profile, snapshot: cached.latest, record: cached };
  }

  // Share a single in-flight generation across concurrent callers (race guard).
  if (forecastInflight.has(id)) {
    try {
      const rec = await forecastInflight.get(id)!;
      return { profile, snapshot: rec.latest, record: rec };
    } catch {
      /* fall through to fresh attempt */
    }
  }

  const genPromise = (async (): Promise<SubjectForecastRecord> => {
    const snapshot = await generateBoardForecast(profile, studentId);

    // Stale-overwrite guard: never replace a newer forecast with fewer assessments.
    if (cached && (cached.latest?.assessmentCount ?? 0) > snapshot.assessmentCount) {
      return cached;
    }

    const history: ForecastHistoryPoint[] = Array.isArray(cached?.history) ? [...cached!.history] : [];
    const latestActual = profile.dataPoints.length
      ? profile.dataPoints[profile.dataPoints.length - 1].percentage
      : snapshot.predictedPercentage;
    const lastLogged = history.length > 0 ? history[history.length - 1] : null;

    if (latestExamId && (!lastLogged || lastLogged.examId !== latestExamId)) {
      history.push({
        date: snapshot.generatedAt,
        predictedPercentage: snapshot.predictedPercentage,
        actualPercentage: latestActual,
        confidence: snapshot.confidence,
        examId: latestExamId,
        assessmentCount: snapshot.assessmentCount,
      });
      if (history.length > 60) history.splice(0, history.length - 60);
    } else if (lastLogged) {
      history[history.length - 1] = {
        ...lastLogged,
        date: snapshot.generatedAt,
        predictedPercentage: snapshot.predictedPercentage,
        actualPercentage: latestActual,
        confidence: snapshot.confidence,
        assessmentCount: snapshot.assessmentCount,
      };
    }

    const record: SubjectForecastRecord = {
      id,
      studentId,
      subjectKey,
      subjectDisplay,
      grade: context.grade,
      latest: snapshot,
      history,
      updatedAt: new Date().toISOString(),
    };
    await saveSubjectForecast(record);
    return record;
  })();

  forecastInflight.set(id, genPromise);
  try {
    const record = await genPromise;
    return { profile, snapshot: record.latest, record };
  } catch (e) {
    console.warn("[ZeePrep] Forecast generation failed; using deterministic snapshot:", e);
    const snapshot = buildDeterministicSnapshot(profile, studentId);
    return { profile, snapshot, record: cached || null };
  } finally {
    forecastInflight.delete(id);
  }
}

// ==========================================
// 8. HOME DASHBOARD ENGINES (STUDENT & TEACHER)
// ==========================================

export interface StudentHomeWeakTopic {
  topic: string;
  subject: string;
  accuracy: number;
  totalQuestions: number;
  wrongCount: number;
  recommendedResource?: StudyResource;
  suggestionText: string;
}

export interface StudentHomeResourceRecommendation {
  resource: StudyResource;
  reason: string;
  isWeakTopicMatch: boolean;
}

export interface MultiLevelExamSeries {
  seriesId: string;
  title: string;
  subject: string;
  grade: string;
  totalLevels: number;
  unlockedLevel: number;
  levels: {
    examId: string;
    levelNumber: number;
    levelKey: string;
    levelTitle: string;
    durationMinutes: number;
    questionCount: number;
    isCompleted: boolean;
    isLocked: boolean;
    prerequisiteTitle?: string;
    lastScorePercentage?: number;
    lastReportId?: string;
  }[];
}

export interface StudentHomeDashboardData {
  student: User;
  overallPerformance: number;
  recentTrend: "improving" | "stable" | "declining" | "neutral";
  latestAssessment?: {
    id: string;
    title: string;
    subject: string;
    percentage: number;
    accuracy: number;
    date: string;
  };
  totalCompletedReports: number;
  activeExamsCount: number;
  multiLevelExamSeries?: MultiLevelExamSeries[];
  weakTopics: StudentHomeWeakTopic[];
  recommendedResources: StudentHomeResourceRecommendation[];
  recentAssessments: {
    id: string;
    title: string;
    subject: string;
    percentage: number;
    accuracy: number;
    trend: "up" | "stable" | "down";
    date: string;
  }[];
  preparationTrend: {
    scores: number[];
    summaryText: string;
    isAvailable: boolean;
  };
  boardForecast?: {
    subject: string;
    predictedPercentage: number;
    rangeMin: number;
    rangeMax: number;
    confidence: "High" | "Medium" | "Developing";
  };
  nextStep: {
    title: string;
    description: string;
    actionType: "resource" | "exam" | "practice";
    actionLabel: string;
    targetId?: string;
    targetUrl?: string;
  };
}

function buildMultiLevelSeriesList(activeExams: Exam[], reports: Report[]): MultiLevelExamSeries[] {
  const seriesMap = new Map<string, Exam[]>();
  activeExams.forEach((ex) => {
    const sId = ex.seriesId || (ex.levelNumber ? `${ex.subject}_${ex.grade}_series` : "");
    if (sId) {
      const list = seriesMap.get(sId) || [];
      list.push(ex);
      seriesMap.set(sId, list);
    }
  });

  const seriesList: MultiLevelExamSeries[] = [];

  seriesMap.forEach((examsInSeries, seriesId) => {
    examsInSeries.sort((a, b) => (a.levelNumber || 1) - (b.levelNumber || 1));
    let unlockedMaxLevel = 1;

    const levels = examsInSeries.map((ex, idx) => {
      const lvlNum = ex.levelNumber || (idx + 1);
      const rep = reports.find((r) => r.examId === ex.id);
      const isCompleted = !!rep;
      
      let isLocked = false;
      let prerequisiteTitle: string | undefined;

      if (lvlNum > 1) {
        const prevExam = examsInSeries.find((p) => (p.levelNumber || 0) === lvlNum - 1) || examsInSeries[idx - 1];
        const prevCompleted = prevExam && reports.some((r) => r.examId === prevExam.id);
        if (!prevCompleted) {
          isLocked = true;
          prerequisiteTitle = prevExam?.title || `Level ${lvlNum - 1}`;
        }
      }

      if (!isLocked) {
        unlockedMaxLevel = Math.max(unlockedMaxLevel, lvlNum);
      }

      const qCount = ex.questionIds ? ex.questionIds.length : (ex.questions ? ex.questions.length : 25);

      return {
        examId: ex.id,
        levelNumber: lvlNum,
        levelKey: ex.level || `level${lvlNum}`,
        levelTitle: ex.title,
        durationMinutes: ex.durationMinutes || 60,
        questionCount: qCount,
        isCompleted,
        isLocked,
        prerequisiteTitle,
        lastScorePercentage: rep ? Number(rep.percentage) : undefined,
        lastReportId: rep?.id,
      };
    });

    const firstExam = examsInSeries[0];
    seriesList.push({
      seriesId,
      title: `${firstExam.subject} — Progressive 3-Level Assessment`,
      subject: firstExam.subject,
      grade: firstExam.grade,
      totalLevels: levels.length,
      unlockedLevel: unlockedMaxLevel,
      levels,
    });
  });

  return seriesList;
}

export async function getStudentHomeDashboardData(user: User): Promise<StudentHomeDashboardData> {
  const defaultEmpty: StudentHomeDashboardData = {
    student: user,
    overallPerformance: 0,
    recentTrend: "neutral",
    totalCompletedReports: 0,
    activeExamsCount: 0,
    multiLevelExamSeries: [],
    weakTopics: [],
    recommendedResources: [],
    recentAssessments: [],
    preparationTrend: {
      scores: [],
      summaryText: "Your preparation trend will appear here as you complete more assessments.",
      isAvailable: false,
    },
    nextStep: {
      title: "Start Your First Assessment",
      description: "Complete a diagnostic assessment to discover your strengths and focus areas.",
      actionType: "exam",
      actionLabel: "Browse Available Exams",
    },
  };

  if (!user || !user.uid) return defaultEmpty;

  try {
    const [reports, exams, resources] = await Promise.all([
      getStudentReportsList(user.uid),
      getStudentExams(user),
      getStudyResources(user),
    ]);

    const activeExams = exams.filter((e) => e.status === "published" || e.status === "active");
    const multiLevelExamSeries = buildMultiLevelSeriesList(activeExams, reports);

    if (reports.length === 0) {
      return {
        ...defaultEmpty,
        activeExamsCount: activeExams.length,
        multiLevelExamSeries,
        nextStep: {
          title: "Start Level 1 Assessment",
          description: activeExams.length > 0
            ? `Class ${user.grade || "11"} Mathematics 3-Level Series is ready. Start Level 1 to unlock progressive mastery!`
            : "Complete a diagnostic assessment to build your preparation profile.",
          actionType: "exam",
          actionLabel: "Take Level 1 Assessment",
        },
      };
    }

    // Sort reports chronologically
    const chronologicalReports = [...reports].sort(
      (a, b) => new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime()
    );
    const newestReportsFirst = [...reports].sort(
      (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
    );

    // 1. Overall Performance %
    const totalPercentageSum = reports.reduce(
      (sum, r) => sum + (typeof r.percentage === "number" ? r.percentage : Number(r.percentage) || 0),
      0
    );
    const overallPerformance = Math.round(totalPercentageSum / reports.length);

    // 2. Recent Trend calculation
    let recentTrend: "improving" | "stable" | "declining" | "neutral" = "neutral";
    if (chronologicalReports.length >= 2) {
      const recentPcts = chronologicalReports.slice(-3).map((r) => Number(r.percentage) || 0);
      const first = recentPcts[0];
      const last = recentPcts[recentPcts.length - 1];
      if (last - first >= 4) recentTrend = "improving";
      else if (first - last >= 4) recentTrend = "declining";
      else recentTrend = "stable";
    }

    // 3. Latest Assessment
    const latestRep = newestReportsFirst[0];
    const latestAssessment = latestRep
      ? {
          id: latestRep.id,
          title: latestRep.examTitle || "Assessment",
          subject: latestRep.subject || "General",
          percentage: Number(latestRep.percentage) || 0,
          accuracy: Number(latestRep.accuracy) || Number(latestRep.percentage) || 0,
          date: latestRep.createdAt || new Date().toISOString(),
        }
      : undefined;

    // 4. Weak Topics Extraction & Deduplication
    const topicStatsMap = new Map<string, {
      topic: string;
      subject: string;
      totalQuestions: number;
      correctCount: number;
      wrongCount: number;
    }>();

    reports.forEach((rep) => {
      // From detailed question analysis
      if (Array.isArray(rep.detailedAnalysis)) {
        rep.detailedAnalysis.forEach((qa: any) => {
          const tName = resolveActualTopic(
            qa.topic,
            qa.chapter,
            rep.subject,
            qa.questionText,
            rep.examTitle
          );
          if (!tName) return;
          const key = `${rep.subject || "General"}_${tName}`.toLowerCase();
          const existing = topicStatsMap.get(key) || {
            topic: tName,
            subject: rep.subject || "General",
            totalQuestions: 0,
            correctCount: 0,
            wrongCount: 0,
          };
          existing.totalQuestions += 1;
          if (qa.isCorrect) existing.correctCount += 1;
          else existing.wrongCount += 1;
          topicStatsMap.set(key, existing);
        });
      }

      // Also parse weakTopicInsights if available
      if (Array.isArray((rep as any).weakTopicInsights)) {
        (rep as any).weakTopicInsights.forEach((wt: any) => {
          const rawName = (wt.topic || "").trim();
          if (!rawName) return;
          const tName = resolveActualTopic(
            rawName,
            null,
            rep.subject,
            null,
            rep.examTitle
          );
          const key = `${rep.subject || "General"}_${tName}`.toLowerCase();
          const existing = topicStatsMap.get(key) || {
            topic: tName,
            subject: rep.subject || "General",
            totalQuestions: wt.totalQuestions || 2,
            correctCount: wt.correctCount || 0,
            wrongCount: wt.wrongCount || (wt.totalQuestions || 2) - (wt.correctCount || 0),
          };
          topicStatsMap.set(key, existing);
        });
      }
    });

    const weakTopicsList: StudentHomeWeakTopic[] = [];
    topicStatsMap.forEach((val) => {
      const acc = val.totalQuestions > 0 ? Math.round((val.correctCount / val.totalQuestions) * 100) : 100;
      if (acc < 70 && val.wrongCount > 0) {
        // Find matching resource in available study_resources
        const match = resources.find((res) => {
          const resTopic = (res.topic || res.title || "").toLowerCase();
          const targetTopic = val.topic.toLowerCase();
          const resSub = (res.subject || "").toLowerCase();
          const targetSub = val.subject.toLowerCase();
          return (
            (resSub.includes(targetSub) || targetSub.includes(resSub)) &&
            (resTopic.includes(targetTopic) || targetTopic.includes(resTopic))
          );
        });

        const isTopicSameAsSubject = val.topic.trim().toLowerCase() === val.subject.trim().toLowerCase();
        const displayTopic = isTopicSameAsSubject ? "Core & Foundational Concepts" : val.topic;
        const displaySuggestion = match
          ? `Recommended study material available for ${displayTopic}.`
          : isTopicSameAsSubject
          ? `Review foundational ${val.subject} principles before your next assessment.`
          : `Review ${displayTopic} concepts before your next ${val.subject} assessment.`;

        weakTopicsList.push({
          topic: displayTopic,
          subject: val.subject,
          accuracy: acc,
          totalQuestions: val.totalQuestions,
          wrongCount: val.wrongCount,
          recommendedResource: match,
          suggestionText: displaySuggestion,
        });
      }
    });

    // Sort weak topics lowest accuracy first
    weakTopicsList.sort((a, b) => a.accuracy - b.accuracy);

    // 5. Recommended Resources
    const recommendedResources: StudentHomeResourceRecommendation[] = [];
    const usedResIds = new Set<string>();

    // Priority 1: Match weak topics
    weakTopicsList.forEach((wt) => {
      if (wt.recommendedResource && !usedResIds.has(wt.recommendedResource.id)) {
        recommendedResources.push({
          resource: wt.recommendedResource,
          reason: `Targeted revision for weak topic: ${wt.topic}`,
          isWeakTopicMatch: true,
        });
        usedResIds.add(wt.recommendedResource.id);
      }
    });

    // Priority 2: General grade & subject revision materials
    resources.forEach((res) => {
      if (recommendedResources.length < 4 && !usedResIds.has(res.id)) {
        const gradeText = res.grade || user.grade || "10";
        const subjectText = res.subject && res.subject !== "undefined" ? ` • ${res.subject}` : "";
        recommendedResources.push({
          resource: res,
          reason: `Curriculum revision for Grade ${gradeText}${subjectText}`,
          isWeakTopicMatch: false,
        });
        usedResIds.add(res.id);
      }
    });

    // 6. Recent Assessments (up to 4)
    const recentAssessments = newestReportsFirst.slice(0, 4).map((rep, idx, arr) => {
      const currPct = Number(rep.percentage) || 0;
      let trend: "up" | "stable" | "down" = "stable";
      const prev = arr[idx + 1];
      if (prev) {
        const prevPct = Number(prev.percentage) || 0;
        if (currPct - prevPct >= 3) trend = "up";
        else if (prevPct - currPct >= 3) trend = "down";
      }
      return {
        id: rep.id,
        title: rep.examTitle || "Diagnostic Test",
        subject: rep.subject || "General",
        percentage: currPct,
        accuracy: Number(rep.accuracy) || currPct,
        trend,
        date: rep.createdAt || "",
      };
    });

    // 7. Preparation Trend
    const scores = chronologicalReports.map((r) => Number(r.percentage) || 0);
    let summaryText = "Your preparation trend will appear here as you complete more assessments.";
    let isAvailable = scores.length >= 2;
    if (isAvailable) {
      if (recentTrend === "improving") {
        summaryText = "You're improving across recent assessments.";
      } else if (recentTrend === "declining") {
        summaryText = "Focus on your recommended topics to reverse the trend.";
      } else {
        summaryText = "Your assessment performance is maintaining a steady consistency.";
      }
    }

    // 8. Board Prediction Forecast
    let boardForecast: StudentHomeDashboardData["boardForecast"] = undefined;
    if (chronologicalReports.length >= 2) {
      const topSubject = latestRep?.subject || "Mathematics";
      const subjectReports = chronologicalReports.filter(
        (r) => (r.subject || "").toLowerCase() === topSubject.toLowerCase()
      );
      const targetPool = subjectReports.length >= 2 ? subjectReports : chronologicalReports;
      const targetPcts = targetPool.map((r) => Number(r.percentage) || 0);
      const avg = targetPcts.reduce((a, b) => a + b, 0) / targetPcts.length;
      const lastScore = targetPcts[targetPcts.length - 1];
      const predicted = Math.round(Math.min(99, Math.max(30, avg * 0.4 + lastScore * 0.6 + 2)));

      boardForecast = {
        subject: topSubject,
        predictedPercentage: predicted,
        rangeMin: Math.max(20, predicted - 4),
        rangeMax: Math.min(100, predicted + 5),
        confidence: targetPool.length >= 4 ? "High" : "Medium",
      };
    }

    // 9. Single Actionable Next Step
    let nextStep: StudentHomeDashboardData["nextStep"];
    if (weakTopicsList.length > 0) {
      const worst = weakTopicsList[0];
      if (worst.recommendedResource) {
        nextStep = {
          title: `Revise ${worst.topic}`,
          description: `You scored ${worst.accuracy}% on ${worst.topic} in ${worst.subject}. Recommended study guide is ready.`,
          actionType: "resource",
          actionLabel: "Open Study Material",
          targetId: worst.recommendedResource.id,
          targetUrl: worst.recommendedResource.url,
        };
      } else {
        nextStep = {
          title: `Practice ${worst.topic}`,
          description: `Focus on ${worst.topic} (${worst.accuracy}% accuracy) before your next ${worst.subject} assessment.`,
          actionType: "practice",
          actionLabel: "Start Next Assessment",
        };
      }
    } else if (activeExams.length > 0) {
      nextStep = {
        title: "Take Next Assessment",
        description: `Ready to test your readiness? ${activeExams[0].title} is available for Grade ${user.grade || "10"}.`,
        actionType: "exam",
        actionLabel: "Take Assessment",
        targetId: activeExams[0].id,
      };
    } else {
      nextStep = {
        title: "Explore Study Materials",
        description: "Review comprehensive curriculum study notes and video lectures to boost mastery.",
        actionType: "resource",
        actionLabel: "Open Library",
      };
    }

    return {
      student: user,
      overallPerformance,
      recentTrend,
      latestAssessment,
      totalCompletedReports: reports.length,
      activeExamsCount: activeExams.length,
      multiLevelExamSeries,
      weakTopics: weakTopicsList.slice(0, 5),
      recommendedResources: recommendedResources.slice(0, 4),
      recentAssessments,
      preparationTrend: {
        scores: scores.slice(-6),
        summaryText,
        isAvailable,
      },
      boardForecast,
      nextStep,
    };
  } catch (error) {
    console.error("[ZeePrep] Error in getStudentHomeDashboardData:", error);
    return defaultEmpty;
  }
}

export interface TeacherHomeDashboardData {
  teacher: User;
  overview: {
    activeExamsCount: number;
    submissionsPendingCount: number;
    reportsAvailableCount: number;
    questionsCount: number;
    assignedStudentsCount: number;
  };
  activeExams: {
    id: string;
    title: string;
    grade: string;
    section?: string;
    subject: string;
    durationMinutes: number;
    totalQuestions: number;
    submissionsCount: number;
    assignedStudentsCount: number;
    status: string;
  }[];
  submissionsNeedingAttention: {
    id: string;
    studentName: string;
    studentAvatar?: string;
    grade: string;
    section?: string;
    examTitle: string;
    subject: string;
    percentage: number;
    submittedAt: string;
    needsRemarks: boolean;
  }[];
  classPerformanceSnapshot: {
    grade: string;
    subject: string;
    averageAccuracy: number;
    trendText: string;
    decliningStudentsCount: number;
    topPerformerName?: string;
    topPerformerScore?: number;
  };
}

export async function getTeacherHomeDashboardData(teacher: User): Promise<TeacherHomeDashboardData> {
  const defaultTeacherData: TeacherHomeDashboardData = {
    teacher,
    overview: {
      activeExamsCount: 0,
      submissionsPendingCount: 0,
      reportsAvailableCount: 0,
      questionsCount: 0,
      assignedStudentsCount: 0,
    },
    activeExams: [],
    submissionsNeedingAttention: [],
    classPerformanceSnapshot: {
      grade: teacher.grade ? `Grade ${teacher.grade}` : "Grade 10",
      subject: teacher.subject || "General Science",
      averageAccuracy: 0,
      trendText: "No assessment data submitted yet.",
      decliningStudentsCount: 0,
    },
  };

  if (!teacher || !teacher.uid) return defaultTeacherData;

  try {
    const [exams, reports, questions] = await Promise.all([
      getTeacherExams(teacher),
      getTeacherReports(teacher),
      getQuestionBank(teacher.subject),
    ]);

    const activeExamsList = exams.filter(
      (e) => e.status === "published" || e.status === "active"
    );

    // Map submissions per exam
    const submissionsPerExam = new Map<string, number>();
    reports.forEach((rep) => {
      if (rep.examId) {
        submissionsPerExam.set(rep.examId, (submissionsPerExam.get(rep.examId) || 0) + 1);
      }
    });

    const activeExamsEnriched = activeExamsList.slice(0, 5).map((e) => ({
      id: e.id,
      title: e.title,
      grade: e.grade || teacher.grade || "10",
      section: e.section || teacher.section || "All",
      subject: e.subject || teacher.subject || "General",
      durationMinutes: e.durationMinutes || 30,
      totalQuestions: e.questionIds?.length || 15,
      submissionsCount: submissionsPerExam.get(e.id) || 0,
      assignedStudentsCount: 35, // standard class cohort
      status: e.status,
    }));

    // Submissions needing remarks or review
    const needingAttention = reports
      .filter((r) => !r.teacherRemarks || r.percentage < 60)
      .slice(0, 5)
      .map((r) => ({
        id: r.id,
        studentName: r.studentName || "Student Competitor",
        studentAvatar: (r as any).avatarUrl || "",
        grade: r.grade || teacher.grade || "10",
        section: r.section || "A",
        examTitle: r.examTitle || "Assessment",
        subject: r.subject || teacher.subject || "General",
        percentage: Number(r.percentage) || 0,
        submittedAt: r.createdAt || new Date().toISOString(),
        needsRemarks: !r.teacherRemarks,
      }));

    // Class Performance Snapshot
    let avgAccuracy = 0;
    let trendText = "Consistent diagnostic performance";
    let decliningCount = 0;
    let topPerformerName: string | undefined = undefined;
    let topPerformerScore: number | undefined = undefined;

    if (reports.length > 0) {
      const sum = reports.reduce((s, r) => s + (Number(r.percentage) || 0), 0);
      avgAccuracy = Math.round(sum / reports.length);
      decliningCount = reports.filter((r) => (Number(r.percentage) || 0) < 60).length;

      // Find top performer
      const sortedByScore = [...reports].sort(
        (a, b) => (Number(b.percentage) || 0) - (Number(a.percentage) || 0)
      );
      if (sortedByScore.length > 0) {
        topPerformerName = sortedByScore[0].studentName;
        topPerformerScore = Number(sortedByScore[0].percentage) || 0;
      }

      if (reports.length >= 4) {
        const half = Math.floor(reports.length / 2);
        const older = reports.slice(0, half);
        const newer = reports.slice(half);
        const oldAvg = older.reduce((s, r) => s + (Number(r.percentage) || 0), 0) / older.length;
        const newAvg = newer.reduce((s, r) => s + (Number(r.percentage) || 0), 0) / newer.length;
        const diff = Math.round(newAvg - oldAvg);
        if (diff > 0) trendText = `↑ ${diff}% improvement across recent attempts`;
        else if (diff < 0) trendText = `↓ ${Math.abs(diff)}% dip across recent attempts`;
      }
    }

    return {
      teacher,
      overview: {
        activeExamsCount: activeExamsList.length,
        submissionsPendingCount: needingAttention.length,
        reportsAvailableCount: reports.length,
        questionsCount: questions.length,
        assignedStudentsCount: Math.max(35, reports.length),
      },
      activeExams: activeExamsEnriched,
      submissionsNeedingAttention: needingAttention,
      classPerformanceSnapshot: {
        grade: teacher.grade ? `Grade ${teacher.grade}` : "Grade 10",
        subject: teacher.subject || "General Science",
        averageAccuracy: avgAccuracy,
        trendText,
        decliningStudentsCount: decliningCount,
        topPerformerName,
        topPerformerScore,
      },
    };
  } catch (err) {
    console.error("[ZeePrep] Error in getTeacherHomeDashboardData:", err);
    return defaultTeacherData;
  }
}
