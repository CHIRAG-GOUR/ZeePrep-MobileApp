export const ROUTES = {
  HOME: "/",
  LOGIN: "/login",
  STUDENT: {
    DASHBOARD: "/student",
    TEST: "/student/test",
    TEST_SESSION: (id: string) => `/student/test/${id}`,
    RESULTS: (id: string) => `/student/results/${id}`,
    RESOURCES: "/student/resources",
    AI_TUTOR: "/student/ai-tutor",
  },
  TEACHER: {
    DASHBOARD: "/teacher",
    ROSTER: "/teacher/roster",
    CONTENT: "/teacher/content",
    ASSESSMENTS: "/teacher/assessments",
    CREATE_ASSESSMENT: "/teacher/assessments/create",
  },
  ADMIN: {
    DASHBOARD: "/admin",
    UPLOAD: "/admin/upload",
    REPORTS: "/admin/reports",
    HIERARCHY: "/admin/hierarchy",
  },
} as const;

export const ROLE_ROUTES: Record<string, string> = {
  student: ROUTES.STUDENT.DASHBOARD,
  teacher: ROUTES.TEACHER.DASHBOARD,
  admin: ROUTES.ADMIN.DASHBOARD,
};

export const GRADES = ["6", "7", "8", "9", "10", "11", "12"] as const;
export const SECTIONS = ["A", "B", "C", "D"] as const;
export const QUESTION_SECTIONS = ["A", "B", "C"] as const;

export const DIFFICULTY_RANGE = { min: -3, max: 3 } as const;
export const DEFAULT_THETA = 0;
export const MIN_TESTS_FOR_PREDICTION = 3;
export const DEFAULT_MAX_QUESTIONS = 30;

export const SUBJECT_COLORS: Record<string, string> = {
  Mathematics: "#6366f1",
  Physics: "#f59e0b",
  Chemistry: "#10b981",
  Biology: "#ec4899",
  English: "#3b82f6",
  "Social Studies": "#8b5cf6",
  Hindi: "#ef4444",
  Computer: "#06b6d4",
};

export const getSubjectColor = (name: string): string => {
  return SUBJECT_COLORS[name] || "#6366f1";
};