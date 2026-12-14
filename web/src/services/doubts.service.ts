import { setDocument, queryDocuments, COLLECTIONS, where, updateDocument, Timestamp, inMySchool, mySchoolId } from "@/lib/firestore";
import type { DoubtItem, DoubtReply, UserRole } from "@/types";

export const SEED_DOUBTS: DoubtItem[] = [];

export async function createDoubt(data: {
  title: string;
  description: string;
  subjectName: string;
  grade: string;
  studentId: string;
  studentName: string;
}): Promise<string> {
  const doubtId = `doubt-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const now = Timestamp.now();

  const newDoubt: DoubtItem = {
    id: doubtId,
    title: data.title,
    description: data.description,
    subjectName: data.subjectName || "General",
    grade: String(data.grade),
    studentId: data.studentId,
    studentName: data.studentName,
    status: "open",
    schoolId: mySchoolId(),
    replies: [],
    createdAt: now,
    updatedAt: now,
  };

  try {
    await setDocument(COLLECTIONS.DOUBTS, doubtId, newDoubt);
  } catch (e) {
    console.error("Error setting doubt in firestore", e);
  }

  try {
    const local = JSON.parse(localStorage.getItem("zee_custom_doubts") || "[]");
    local.unshift(newDoubt);
    localStorage.setItem("zee_custom_doubts", JSON.stringify(local));
  } catch (e) {
    console.error("Local doubt storage error", e);
  }

  return doubtId;
}

export async function getDoubts(grade?: string): Promise<DoubtItem[]> {
  try {
    const constraints = [...(grade && grade !== "all" ? [where("grade", "==", String(grade))] : []), ...inMySchool()];
    const firestoreDocs = await queryDocuments<DoubtItem>(COLLECTIONS.DOUBTS, constraints);

    let local: DoubtItem[] = [];
    try {
      const stored = JSON.parse(localStorage.getItem("zee_custom_doubts") || "[]");
      local = grade && grade !== "all" ? stored.filter((d: DoubtItem) => String(d.grade) === String(grade)) : stored;
    } catch (e) {
      console.error("Local doubts read error", e);
    }

    const seedFiltered = grade && grade !== "all" ? SEED_DOUBTS.filter((d) => String(d.grade) === String(grade)) : SEED_DOUBTS;

    const map = new Map<string, DoubtItem>();
    [...local, ...firestoreDocs, ...seedFiltered].forEach((item) => {
      if (!map.has(item.id)) map.set(item.id, item);
    });

    return Array.from(map.values());
  } catch (e) {
    console.error("getDoubts error", e);
    return SEED_DOUBTS;
  }
}

export async function addReplyToDoubt(
  doubtId: string,
  reply: { authorId: string; authorName: string; authorRole: UserRole; message: string }
): Promise<void> {
  const newReply: DoubtReply = {
    id: `rep-${Date.now()}`,
    ...reply,
    createdAt: Timestamp.now(),
  };

  const allDoubts = await getDoubts();
  const target = allDoubts.find((d) => d.id === doubtId);
  if (!target) return;

  const updatedReplies = [...target.replies, newReply];
  const updatedStatus = reply.authorRole === "teacher" || reply.authorRole === "admin" ? "answered" : target.status;

  const updates = {
    replies: updatedReplies,
    status: updatedStatus as "open" | "answered" | "closed",
    updatedAt: Timestamp.now(),
  };

  try {
    await updateDocument(COLLECTIONS.DOUBTS, doubtId, updates);
  } catch (e) {
    console.error("Error updating doubt in firestore", e);
  }

  try {
    const local: DoubtItem[] = JSON.parse(localStorage.getItem("zee_custom_doubts") || "[]");
    const updatedLocal = local.map((d) => (d.id === doubtId ? { ...d, ...updates } : d));
    localStorage.setItem("zee_custom_doubts", JSON.stringify(updatedLocal));
  } catch (e) {
    console.error("Error updating local doubts", e);
  }
}
