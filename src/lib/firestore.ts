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
  writeBatch,
  DocumentData,
  QueryConstraint,
  Timestamp,
  getCountFromServer,
} from "firebase/firestore";
import { db } from "./firebase";

export const COLLECTIONS = {
  USERS: "users",
  COHORTS: "cohorts",
  SUBJECTS: "subjects",
  TOPICS: "topics",
  RESOURCES: "resources",
  QUESTIONS: "questions",
  ASSESSMENTS: "assessments",
  STUDENT_ANALYTICS: "student_analytics",
} as const;

export async function getDocument<T>(
  collectionName: string,
  docId: string
): Promise<T | null> {
  const docRef = doc(db, collectionName, docId);
  const docSnap = await getDoc(docRef);
  if (!docSnap.exists()) return null;
  return { ...docSnap.data(), id: docSnap.id } as T;
}

export async function setDocument(
  collectionName: string,
  docId: string,
  data: DocumentData
): Promise<void> {
  const docRef = doc(db, collectionName, docId);
  await setDoc(docRef, data, { merge: true });
}

export async function updateDocument(
  collectionName: string,
  docId: string,
  data: Partial<DocumentData>
): Promise<void> {
  const docRef = doc(db, collectionName, docId);
  await updateDoc(docRef, data);
}

export async function deleteDocument(
  collectionName: string,
  docId: string
): Promise<void> {
  const docRef = doc(db, collectionName, docId);
  await deleteDoc(docRef);
}

export async function queryDocuments<T>(
  collectionName: string,
  constraints: QueryConstraint[] = []
): Promise<T[]> {
  const q = query(collection(db, collectionName), ...constraints);
  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => ({ ...d.data(), id: d.id } as T));
}

export async function getCollectionCount(
  collectionName: string
): Promise<number> {
  const coll = collection(db, collectionName);
  const snapshot = await getCountFromServer(coll);
  return snapshot.data().count;
}

export async function batchWriteDocuments(
  collectionName: string,
  documents: { id: string; data: DocumentData }[]
): Promise<void> {
  const BATCH_SIZE = 500;
  for (let i = 0; i < documents.length; i += BATCH_SIZE) {
    const batch = writeBatch(db);
    const chunk = documents.slice(i, i + BATCH_SIZE);
    for (const { id, data } of chunk) {
      const docRef = doc(db, collectionName, id);
      batch.set(docRef, data, { merge: true });
    }
    await batch.commit();
  }
}

export { where, orderBy, limit, Timestamp, collection, doc, query };