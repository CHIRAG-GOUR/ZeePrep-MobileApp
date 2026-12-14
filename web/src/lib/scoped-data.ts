/**
 * Role-scoped reads of student records (exam attempts and reports).
 *
 * Firestore rules (canonical copy in the mobile repository) only allow:
 *   - students:  their own records            -> where("studentId", "==", uid)
 *   - teachers:  exams they own or their grades -> where("teacherId", "==", uid) / where("grade", "==", g)
 *   - admins:    their school (superadmins: everything) -> inMySchool()
 * Rules are not filters, so every query here carries the constraint the rule checks.
 */
import { collection, getDocs, limit, orderBy, query, where, type QueryConstraint } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { inMySchool } from "@/lib/firestore";
import type { User } from "@/types";

const PAGE = 500;

type Viewer = Pick<User, "uid" | "role"> & {
  email?: string;
  grade?: string;
  classIds?: string[];
  assignedGrades?: string[];
};

export function isAdminViewer(user: Viewer | null | undefined): boolean {
  return !!user && (user.role === "admin" || user.role === "superadmin");
}

/** Grade values a teacher may query; must match users/{uid}.grade, classIds, assignedGrades exactly. */
export function teacherGradeKeys(user: Viewer): string[] {
  const values = [user.grade, ...(user.classIds || []), ...(user.assignedGrades || [])]
    .filter((g): g is string => typeof g === "string" && g.trim() !== "");
  return Array.from(new Set(values)).slice(0, 10);
}

async function runScoped<T>(collectionName: string, constraintSets: QueryConstraint[][]): Promise<T[]> {
  const settled = await Promise.allSettled(
    constraintSets.map((c) => getDocs(query(collection(db, collectionName), ...c, limit(PAGE))))
  );
  const byId = new Map<string, T>();
  settled.forEach((res) => {
    if (res.status === "fulfilled") {
      res.value.forEach((d) => byId.set(d.id, { id: d.id, ...d.data() } as T));
    } else {
      console.warn(`[scoped-data] ${collectionName} query failed:`, res.reason);
    }
  });
  if (constraintSets.length > 0 && settled.every((r) => r.status === "rejected")) {
    throw (settled[0] as PromiseRejectedResult).reason;
  }
  return Array.from(byId.values());
}

function constraintsFor(user: Viewer): QueryConstraint[][] {
  if (isAdminViewer(user)) return [inMySchool()];
  if (user.role === "teacher") {
    return [[where("teacherId", "==", user.uid)], ...teacherGradeKeys(user).map((g) => [where("grade", "==", g), ...inMySchool()])];
  }
  return [[where("studentId", "==", user.uid)]];
}

/** Exam attempts the viewer is allowed to see (bounded per query). */
export async function fetchScopedAttempts<T = Record<string, unknown>>(user: Viewer | null | undefined): Promise<T[]> {
  if (!user?.uid) return [];
  return runScoped<T>("examAttempts", constraintsFor(user));
}

/** Reports the viewer is allowed to see (bounded per query). */
export async function fetchScopedReports<T = Record<string, unknown>>(user: Viewer | null | undefined): Promise<T[]> {
  if (!user?.uid) return [];
  return runScoped<T>("reports", constraintsFor(user));
}

/** Student profiles a teacher or admin may list. */
export async function fetchStudentProfiles<T = User>(): Promise<T[]> {
  return runScoped<T>("users", [[where("role", "==", "student"), ...inMySchool()]]);
}

/** Leaderboard standings maintained by the server on every submission. */
export async function fetchLeaderboard<T = Record<string, unknown>>(grade?: string): Promise<T[]> {
  // Ordered on the server so the top of a large grade is the real top (index: grade + bestPercentage).
  const best = orderBy("bestPercentage", "desc");
  return runScoped<T>("leaderboard", [grade ? [where("grade", "==", grade), ...inMySchool(), best] : [...inMySchool(), best]]);
}
