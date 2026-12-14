import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  writeBatch,
  DocumentData,
  QueryConstraint,
  Timestamp,
  getCountFromServer,
  DocumentSnapshot,
  QueryDocumentSnapshot,
  onSnapshot,
  QuerySnapshot,
  FirestoreError,
} from "firebase/firestore";
import { db } from "./firebase";
import { safeAsync, logError } from "./errors";
import { useAuthStore } from "@/stores/auth-store";

/**
 * Schools are separate (firestore.rules): list queries that are not pinned to one student or
 * teacher must carry this. Superadmins see every school. Rules are not filters, so a query
 * without it is rejected for everyone else.
 */
export function inMySchool(): QueryConstraint[] {
  const u = useAuthStore.getState().user;
  return u?.role === "superadmin" ? [] : [where("schoolId", "==", u?.schoolId || "")];
}

/** The school new exams, material and invitations are filed under. */
export function mySchoolId(): string {
  return useAuthStore.getState().user?.schoolId || "";
}

// ─── Collection Names ────────────────────────────────────────────────
// Single source of truth for all Firestore collection names.

export const COLLECTIONS = {
  USERS: "users",
  PRESENCE: "presence",
  SUBJECTS: "subjects",
  CHAPTERS: "chapters",
  TOPICS: "topics",
  QUESTIONS: "questions",
  QUESTION_BANKS: "questionBanks",
  QUESTION_UPLOADS: "questionUploads",
  CLASSES: "classes",
  EXAMS: "exams",
  EXAM_ASSIGNMENTS: "examAssignments",
  EXAM_ATTEMPTS: "examAttempts",
  ANSWERS: "answers",
  TELEMETRY: "telemetry",
  REPORTS: "reports",
  PREDICTIONS: "predictions",
  NOTIFICATIONS: "notifications",
  SETTINGS: "settings",
  AUDIT_LOGS: "auditLogs",
  STUDY_RESOURCES: "study_resources",
  STUDY_TIME_LOGS: "study_time_logs",
  DOUBTS: "doubts",
  QUESTION_BANK_VERSIONS: "questionBankVersions",
  LEARNING_PATHS: "learningPaths",
  ACADEMIC_SESSIONS: "academicSessions",
  OVERALL_REPORTS: "overall_reports",
  INVITATIONS: "invitations",
  SCHOOLS: "schools",
  LOGIN_IDS: "loginIds",
  LOGIN_AUDIT: "loginAudit",
} as const;

// ─── CRUD Operations with Error Handling ─────────────────────────────

/**
 * Fetch a single document by ID. Returns null if not found.
 */
export async function getDocument<T>(
  collectionName: string,
  docId: string
): Promise<T | null> {
  return safeAsync(async () => {
    const docRef = doc(db, collectionName, docId);
    const docSnap = await getDoc(docRef);
    if (!docSnap.exists()) return null;
    return { ...docSnap.data(), id: docSnap.id } as T;
  }, { action: "getDocument", collection: collectionName, docId });
}

/**
 * Create or merge a document with the given ID.
 */
function sanitizeFirestoreData<T extends DocumentData>(data: T): T {
  if (!data || typeof data !== "object") return data;
  const clean: any = Array.isArray(data) ? [] : {};
  for (const key of Object.keys(data)) {
    const value = data[key];
    if (value !== undefined) {
      if (value !== null && typeof value === "object" && !(value instanceof Timestamp)) {
        clean[key] = sanitizeFirestoreData(value);
      } else {
        clean[key] = value;
      }
    }
  }
  return clean;
}

export async function setDocument(
  collectionName: string,
  docId: string,
  data: DocumentData
): Promise<void> {
  return safeAsync(async () => {
    const docRef = doc(db, collectionName, docId);
    const cleanData = sanitizeFirestoreData({
      ...data,
      updatedAt: Timestamp.now(),
    });
    await setDoc(docRef, cleanData, { merge: true });
  }, { action: "setDocument", collection: collectionName, docId });
}

/**
 * Partially update an existing document.
 */
export async function updateDocument(
  collectionName: string,
  docId: string,
  data: Partial<DocumentData>
): Promise<void> {
  return safeAsync(async () => {
    const docRef = doc(db, collectionName, docId);
    const cleanData = sanitizeFirestoreData({
      ...data,
      updatedAt: Timestamp.now(),
    });
    await updateDoc(docRef, cleanData);
  }, { action: "updateDocument", collection: collectionName, docId });
}

/**
 * Delete a document by ID.
 */
export async function deleteDocument(
  collectionName: string,
  docId: string
): Promise<void> {
  return safeAsync(async () => {
    const docRef = doc(db, collectionName, docId);
    await deleteDoc(docRef);
  }, { action: "deleteDocument", collection: collectionName, docId });
}

/**
 * Query documents with constraints (where, orderBy, limit, etc.).
 */
export async function queryDocuments<T>(
  collectionName: string,
  constraints: QueryConstraint[] = []
): Promise<T[]> {
  return safeAsync(async () => {
    const q = query(collection(db, collectionName), ...constraints);
    const snapshot = await getDocs(q);
    return snapshot.docs.map((d: QueryDocumentSnapshot<DocumentData>) => ({ ...d.data(), id: d.id } as T));
  }, { action: "queryDocuments", collection: collectionName });
}

/**
 * Get the count of documents in a collection (without reading them).
 * Uses Firestore aggregation query — much cheaper than reading all docs.
 */
export async function getCollectionCount(
  collectionName: string,
  constraints: QueryConstraint[] = []
): Promise<number> {
  return safeAsync(async () => {
    const q = constraints.length > 0
      ? query(collection(db, collectionName), ...constraints)
      : collection(db, collectionName);
    const snapshot = await getCountFromServer(q);
    return snapshot.data().count;
  }, { action: "getCollectionCount", collection: collectionName });
}

/**
 * Paginated query with cursor-based pagination.
 * Returns documents and the last document snapshot for next page.
 */
export async function queryDocumentsPaginated<T>(
  collectionName: string,
  constraints: QueryConstraint[],
  pageSize: number,
  lastDoc?: DocumentSnapshot
): Promise<{ data: T[]; lastDoc: DocumentSnapshot | null; hasMore: boolean }> {
  return safeAsync(async () => {
    const paginatedConstraints = [...constraints, limit(pageSize + 1)];
    if (lastDoc) {
      paginatedConstraints.push(startAfter(lastDoc));
    }

    const q = query(collection(db, collectionName), ...paginatedConstraints);
    const snapshot = await getDocs(q);

    const hasMore = snapshot.docs.length > pageSize;
    const docs = hasMore ? snapshot.docs.slice(0, pageSize) : snapshot.docs;

    return {
      data: docs.map((d: QueryDocumentSnapshot<DocumentData>) => ({ ...d.data(), id: d.id } as T)),
      lastDoc: docs.length > 0 ? docs[docs.length - 1] : null,
      hasMore,
    };
  }, { action: "queryDocumentsPaginated", collection: collectionName });
}

/**
 * Batch write up to 500 documents at a time.
 * Automatically chunks if more than 500 documents are provided.
 */
export async function batchWriteDocuments(
  collectionName: string,
  documents: { id: string; data: DocumentData }[]
): Promise<void> {
  const BATCH_SIZE = 500;

  return safeAsync(async () => {
    for (let i = 0; i < documents.length; i += BATCH_SIZE) {
      const batch = writeBatch(db);
      const chunk = documents.slice(i, i + BATCH_SIZE);

      for (const { id, data } of chunk) {
        const docRef = doc(db, collectionName, id);
        batch.set(docRef, {
          ...data,
          updatedAt: Timestamp.now(),
        }, { merge: true });
      }

      await batch.commit();
    }
  }, { action: "batchWriteDocuments", collection: collectionName, count: documents.length });
}

/**
 * Batch delete multiple documents.
 */
export async function batchDeleteDocuments(
  collectionName: string,
  docIds: string[]
): Promise<void> {
  const BATCH_SIZE = 500;

  return safeAsync(async () => {
    for (let i = 0; i < docIds.length; i += BATCH_SIZE) {
      const batch = writeBatch(db);
      const chunk = docIds.slice(i, i + BATCH_SIZE);

      for (const id of chunk) {
        const docRef = doc(db, collectionName, id);
        batch.delete(docRef);
      }

      await batch.commit();
    }
  }, { action: "batchDeleteDocuments", collection: collectionName, count: docIds.length });
}

/**
 * Subscribe to real-time document updates.
 * Returns an unsubscribe function.
 */
export function subscribeToDocument<T>(
  collectionName: string,
  docId: string,
  callback: (data: T | null) => void
): () => void {
  const docRef = doc(db, collectionName, docId);
  return onSnapshot(
    docRef,
    (snapshot: DocumentSnapshot<DocumentData>) => {
      if (snapshot.exists()) {
        callback({ ...snapshot.data(), id: snapshot.id } as T);
      } else {
        callback(null);
      }
    },
    (error: FirestoreError) => {
      logError(error, `subscribeToDocument:${collectionName}:${docId}`);
      callback(null);
    }
  );
}

/**
 * Subscribe to real-time collection query updates.
 * Returns an unsubscribe function.
 */
export function subscribeToQuery<T>(
  collectionName: string,
  constraints: QueryConstraint[],
  callback: (data: T[]) => void
): () => void {
  const q = query(collection(db, collectionName), ...constraints);
  return onSnapshot(
    q,
    (snapshot: QuerySnapshot<DocumentData>) => {
      const data = snapshot.docs.map((d: QueryDocumentSnapshot<DocumentData>) => ({ ...d.data(), id: d.id } as T));
      callback(data);
    },
    (error: FirestoreError) => {
      logError(error, `subscribeToQuery:${collectionName}`);
      callback([]);
    }
  );
}

// Re-export query helpers for convenience
export { where, orderBy, limit, startAfter, Timestamp, collection, doc, query };