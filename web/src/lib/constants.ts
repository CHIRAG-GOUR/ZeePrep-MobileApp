import type { UserRole } from "@/types";
import { C as TK } from "@/lib/design-tokens";


// ─── Domain Configuration ─────────────────────────────────────────────

export const TRUSTED_TEACHER_DOMAINS = [
  "cambridgecourtgroup.com",
  "cambridgecourtgroup.org",
  "ccischool.org",
  "skillizee.io",
] as const;

export const RECOGNIZED_SCHOOL_DOMAINS = [
  "ccischool.org",
  "cambridgecourtworldschool.org",
  "cambridgecourtgroup.com",
  "cambridgecourtgroup.org",
  "skillizee.io",
] as const;

// ─── Route Map ───────────────────────────────────────────────────────

export const ROUTES = {
  HOME: "/",
  LOGIN: "/login",
  FORGOT_PASSWORD: "/forgot-password",
  UNAUTHORIZED: "/unauthorized",

  STUDENT: {
    DASHBOARD: "/student",
    EXAMS: "/student/test",
    EXAM_DETAIL: (examId: string) => `/student/test/${examId}`,
    RESULTS: "/student/results",
    RESULT_DETAIL: (attemptId: string) => `/student/results/${attemptId}`,
    ANALYTICS: "/student",
    RESOURCES: "/student/resources",
    AI_TUTOR: "/student/ai-tutor",
    PROFILE: "/student",
    NOTIFICATIONS: "/student",
    SETTINGS: "/student",
  },

  TEACHER: {
    DASHBOARD: "/teacher",
    QUESTIONS: "/teacher/questions",
    UPLOAD_QUESTIONS: "/teacher/questions",
    EXAMS: "/teacher/assessments",
    CREATE_EXAM: "/teacher/assessments/create",
    EXAM_DETAIL: (examId: string) => `/teacher/assessments/${examId}`,
    CLASSES: "/teacher/roster",
    CLASS_DETAIL: (classId: string) => `/teacher/roster/${classId}`,
    ANALYTICS: "/teacher",
    SETTINGS: "/teacher",
  },

  ADMIN: {
    DASHBOARD: "/admin",
    USERS: "/admin/users",
    USER_DETAIL: (userId: string) => `/admin/users/${userId}`,
    CLASSES: "/admin/classes",
    SUBJECTS: "/admin/subjects",
    EXAMS: "/admin/exams",
    QUESTIONS: "/admin/questions",
    REPORTS: "/admin/reports",
    AUDIT: "/admin/audit",
    SETTINGS: "/admin/settings",
  },

  SUPERADMIN: {
    ADMINS: "/superadmin/admins",
    SYSTEM: "/superadmin/system",
  },

  EXAM_PORTAL: {
    TAKE: (examId: string) => `/student/exam?id=${examId}`,
    REVIEW: (examId: string) => `/student/results/${examId}`,
  },
} as const;

export const ROLE_DASHBOARD: Record<UserRole, string> = {
  student: ROUTES.STUDENT.DASHBOARD,
  teacher: ROUTES.TEACHER.DASHBOARD,
  admin: ROUTES.ADMIN.DASHBOARD,
  superadmin: ROUTES.ADMIN.DASHBOARD, // Superadmins land on admin dashboard
};

// ─── Academic Constants ──────────────────────────────────────────────

export const GRADES = ["6", "7", "8", "9", "10", "11", "12"] as const;
export const SECTIONS = ["A", "B", "C", "D", "E"] as const;
export const DIFFICULTY_LEVELS = [
  { value: 1, label: "Level 1 — Easy", color: TK.green600 },
  { value: 2, label: "Level 2 — Medium", color: TK.amber500 },
  { value: 3, label: "Level 3 — Hard", color: "#E05C4B" },
] as const;

export const QUESTION_TYPES = [
  { value: "mcq", label: "MCQ (Single Correct)" },
  { value: "integer", label: "Integer Type" },
  { value: "multiple_correct", label: "Multiple Correct" },
  { value: "paragraph", label: "Paragraph" },
] as const;

// ─── Exam Constants ──────────────────────────────────────────────────

export const EXAM_DEFAULTS = {
  DURATION_MINUTES: 180,
  MAX_QUESTIONS: 100,
  MIN_QUESTIONS: 5,
  DEFAULT_MARKS: 4,
  DEFAULT_NEGATIVE_MARKS: 1,
  AUTO_SAVE_INTERVAL_MS: 30_000, // 30 seconds
  FAST_GUESS_THRESHOLD_MS: 5_000, // 5 seconds
  IDLE_THRESHOLD_MS: 30_000, // 30 seconds
  TIMER_WARNING_10_MIN: 10 * 60 * 1000,
  TIMER_WARNING_5_MIN: 5 * 60 * 1000,
} as const;

// ─── Upload Constants ────────────────────────────────────────────────

export const UPLOAD_LIMITS = {
  MAX_FILE_SIZE_BYTES: 10 * 1024 * 1024, // 10MB
  ALLOWED_EXTENSIONS: [".xlsx", ".xls", ".csv"],
  ALLOWED_MIME_TYPES: [
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.ms-excel",
    "text/csv",
  ],
  MAX_QUESTIONS_PER_UPLOAD: 500,
  BATCH_SIZE: 500, // Firestore batch write limit
} as const;

// ─── AI Constants ────────────────────────────────────────────────────

export const AI_CONFIG = {
  MIN_EXAMS_FOR_PREDICTION: 3,
  MAX_RETRIES: 3,
  RETRY_DELAY_MS: 2_000,
  RATE_LIMIT_WINDOW_MS: 60_000, // 1 minute
  MAX_REQUESTS_PER_WINDOW: 10,
} as const;

// ─── UI Constants ────────────────────────────────────────────────────

export const PAGINATION = {
  DEFAULT_PAGE_SIZE: 20,
  MAX_PAGE_SIZE: 100,
} as const;

export const SUBJECT_COLORS: Record<string, string> = {
  Mathematics: TK.indigo500,
  Physics: TK.amber500,
  Chemistry: TK.emerald500,
  Biology: "#ec4899",
  English: "#3b82f6",
  "Social Studies": "#8b5cf6",
  Hindi: TK.red500,
  Computer: "#06b6d4",
  Science: "#14b8a6",
};

export const getSubjectColor = (name: string): string => {
  return SUBJECT_COLORS[name] || TK.indigo500;
};

// ─── Palette Colors (JEE-Style) ──────────────────────────────────────

export const PALETTE_COLORS = {
  not_visited: "#9CA3AF",    // Gray
  answered: TK.green600,       // Green
  not_answered: "#E05C4B",   // Red/Coral
  marked_review: "#7C5CBF",  // Violet
  answered_marked: "#38A3D4", // Blue/Sky
} as const;