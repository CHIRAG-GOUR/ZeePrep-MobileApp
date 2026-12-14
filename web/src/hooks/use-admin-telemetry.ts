import { useQuery } from "@tanstack/react-query";
import { average, collection, getAggregateFromServer, query, Timestamp, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { getCollectionCount, COLLECTIONS, inMySchool } from "@/lib/firestore";

/** Platform totals. Every number is a server-side count/average: no documents are downloaded,
 *  so this costs the same at 100 or 100,000 students. null = not available. */
export interface EnhancedAdminTelemetry {
  totalSchools: number | null;
  totalTeachers: number;
  totalStudents: number;
  totalAdmins: number;
  totalExams: number;
  activeExams: number;
  totalQuestions: number;
  totalSubjects: number;
  reportsGenerated: number;
  averageScore: number | null;
  passPercentage: number | null;
  totalAttempts: number;
  activeStudents: number;
  dailyLogins: number;
  weeklyLogins: number;
}

const DAY = 24 * 60 * 60 * 1000;

/** lastLoginAt is a Timestamp from the website and an ISO string from the app: count both. */
async function loginsSince(ms: number): Promise<number> {
  const since = new Date(Date.now() - ms);
  const [a, b] = await Promise.all([
    getCollectionCount(COLLECTIONS.USERS, [...inMySchool(), where("lastLoginAt", ">=", Timestamp.fromDate(since))]),
    getCollectionCount(COLLECTIONS.USERS, [...inMySchool(), where("lastLoginAt", ">=", since.toISOString())]),
  ]);
  return a + b;
}

export function useAdminTelemetry() {
  return useQuery<EnhancedAdminTelemetry>({
    queryKey: ["enhanced-admin-telemetry"],
    queryFn: async () => {
      const count = (name: string, ...c: Parameters<typeof where>[]) =>
        // Questions and subjects are shared by every school; everything else is counted per school.
        getCollectionCount(name, [...(name === COLLECTIONS.QUESTIONS || name === COLLECTIONS.SUBJECTS ? [] : inMySchool()), ...c.map((args) => where(...args))]);
      const [
        teachers, students, activeStudents, admins, superadmins, exams, activeExams, questions, subjects,
        attempts, reports, passed, scoreAgg, daily, weekly,
      ] = await Promise.all([
        count(COLLECTIONS.USERS, ["role", "==", "teacher"]),
        count(COLLECTIONS.USERS, ["role", "==", "student"]),
        count(COLLECTIONS.USERS, ["role", "==", "student"], ["status", "==", "active"]),
        count(COLLECTIONS.USERS, ["role", "==", "admin"]),
        count(COLLECTIONS.USERS, ["role", "==", "superadmin"]),
        count(COLLECTIONS.EXAMS),
        count(COLLECTIONS.EXAMS, ["status", "in", ["published", "active"]]),
        count(COLLECTIONS.QUESTIONS),
        count(COLLECTIONS.SUBJECTS),
        count(COLLECTIONS.EXAM_ATTEMPTS),
        count(COLLECTIONS.REPORTS),
        count(COLLECTIONS.REPORTS, ["passed", "==", true]),
        getAggregateFromServer(query(collection(db, COLLECTIONS.REPORTS), ...inMySchool()), { avg: average("percentage") }),
        loginsSince(DAY),
        loginsSince(7 * DAY),
      ]);
      const avg = scoreAgg.data().avg;
      return {
        totalSchools: null,
        totalTeachers: teachers,
        totalStudents: students,
        totalAdmins: admins + superadmins,
        totalExams: exams,
        activeExams,
        totalQuestions: questions,
        totalSubjects: subjects,
        reportsGenerated: reports,
        averageScore: avg == null ? null : Math.round(avg),
        passPercentage: reports > 0 ? Math.round((passed / reports) * 100) : null,
        totalAttempts: attempts,
        activeStudents,
        dailyLogins: daily,
        weeklyLogins: weekly,
      };
    },
    staleTime: 5 * 60 * 1000,
  });
}
