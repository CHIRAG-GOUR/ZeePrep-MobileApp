import { Timestamp } from "firebase/firestore";

// ─── User Roles ──────────────────────────────────────────────────────
export type UserRole = "student" | "teacher" | "admin" | "superadmin";
export type UserStatus = "active" | "inactive" | "blocked";

// ─── Resource & Content Types ────────────────────────────────────────
export type ResourceType = "pdf" | "video_link" | "text";
export type QuestionType = "mcq" | "integer" | "multiple_correct" | "paragraph";
export type DifficultyLevel = 1 | 2 | 3; // Level 1=Easy, 2=Medium, 3=Hard

// ─── Exam Types ──────────────────────────────────────────────────────
export type ExamStatus = "draft" | "published" | "scheduled" | "active" | "completed" | "archived";
export type AttemptStatus = "in_progress" | "submitted" | "auto_submitted" | "abandoned";

// ─── Question Palette States (JEE-Style) ─────────────────────────────
export type QuestionPaletteState =
  | "not_visited"
  | "answered"
  | "not_answered"
  | "marked_review"
  | "answered_marked";

// ═════════════════════════════════════════════════════════════════════
// USER
// ═════════════════════════════════════════════════════════════════════

export interface User {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  profileImageUrl?: string;
  avatarUrl?: string;
  phone?: string;
  classIds: string[];
  grade?: string;
  stream?: string;
  schoolName?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  lastLoginAt?: Timestamp;
  createdBy?: string; // UID of admin/superadmin who created this user
}

export interface UserProfile extends User {
  // Student-specific
  studyStreak?: number;
  totalXP?: number;
  level?: number;
  badges?: string[];

  // Teacher-specific
  subjectIds?: string[];
}

// ═════════════════════════════════════════════════════════════════════
// ACADEMIC STRUCTURE
// ═════════════════════════════════════════════════════════════════════

export interface Subject {
  id: string;
  name: string;
  code: string;
  grade: string;
  description?: string;
  status: "active" | "inactive";
  createdAt: Timestamp;
}

export interface Chapter {
  id: string;
  subjectId: string;
  name: string;
  order: number;
  topicCount: number;
  createdAt: Timestamp;
}

export interface Topic {
  id: string;
  chapterId: string;
  subjectId: string;
  name: string;
  order: number;
  createdAt: Timestamp;
}

export interface ClassGroup {
  id: string;
  name: string;
  grade: string;
  section: string;
  teacherIds: string[];
  studentIds: string[];
  subjectIds: string[];
  createdAt: Timestamp;
}

// ═════════════════════════════════════════════════════════════════════
// QUESTION BANK
// ═════════════════════════════════════════════════════════════════════

export interface QuestionOption {
  id: string; // e.g., "A", "B", "C", "D"
  text: string;
}

export interface Question {
  id: string;
  subjectId: string;
  chapterId: string;
  topicId: string;
  difficulty: DifficultyLevel;
  questionType: QuestionType;
  questionText: string;
  options: QuestionOption[];
  correctAnswer: string | string[]; // Option ID(s) for MCQ, value for integer
  explanation: string;
  marks: number;
  negativeMarks: number;
  imageUrl?: string;
  status: "active" | "inactive" | "flagged";
  createdBy: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface QuestionBank {
  id: string;
  name: string;
  subjectId: string;
  teacherId: string;
  questionIds: string[];
  questionCount: number;
  createdAt: Timestamp;
}

// ─── Excel Upload ────────────────────────────────────────────────────

export interface ExcelQuestionRow {
  questionText: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctAnswer: string;
  explanation: string;
  subject: string;
  chapter: string;
  topic: string;
  difficulty: DifficultyLevel;
  marks: number;
  negativeMarks: number;
  questionType: QuestionType;
  imageUrl?: string;
}

export interface UploadValidationError {
  row: number;
  column: string;
  message: string;
  severity: "error" | "warning";
}

export interface UploadValidationResult {
  valid: ExcelQuestionRow[];
  errors: UploadValidationError[];
  warnings: UploadValidationError[];
  totalRows: number;
  validCount: number;
  errorCount: number;
  warningCount: number;
}

export interface QuestionUpload {
  id: string;
  teacherId: string;
  fileName: string;
  fileSize: number;
  totalQuestions: number;
  validCount: number;
  errorCount: number;
  warningCount: number;
  status: "processing" | "completed" | "failed";
  uploadedAt: Timestamp;
}

// ═════════════════════════════════════════════════════════════════════
// EXAM SYSTEM
// ═════════════════════════════════════════════════════════════════════

export interface Exam {
  id: string;
  title: string;
  description: string;
  instructions: string;
  subjectIds: string[];
  questionIds: string[];
  classIds?: string[];
  duration: number; // in minutes
  totalMarks: number;
  negativeMarking: boolean;
  negativeMarkValue: number;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  difficultyMix: {
    level1: number; // percentage or count
    level2: number;
    level3: number;
  };
  status: ExamStatus;
  createdBy: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ExamAssignment {
  id: string;
  examId: string;
  classIds: string[];
  studentIds: string[];
  scheduledDate: Timestamp;
  startTime: Timestamp;
  endTime: Timestamp;
  password?: string;
  status: "scheduled" | "active" | "completed" | "cancelled";
  createdBy: string;
  createdAt: Timestamp;
}

export interface ExamAttempt {
  id: string;
  examId: string;
  assignmentId: string;
  studentId: string;
  startedAt: Timestamp;
  submittedAt?: Timestamp;
  totalTimeMs: number;
  status: AttemptStatus;
  score: number;
  totalMarks: number;
  correctCount: number;
  incorrectCount: number;
  skippedCount: number;
  accuracy: number; // percentage
  answers: AnswerRecord[];
}

export interface AnswerRecord {
  questionId: string;
  selectedAnswer: string | string[] | null;
  isCorrect: boolean;
  marksAwarded: number;
  timeSpentMs: number;
  paletteState: QuestionPaletteState;
}

// ═════════════════════════════════════════════════════════════════════
// TELEMETRY (Deep Behavioral Tracking)
// ═════════════════════════════════════════════════════════════════════

export interface QuestionTelemetry {
  attemptId: string;
  questionId: string;
  timeSpentMs: number;
  visitCount: number;
  answerChanges: number;
  skipCount: number;
  finalAnswer: string | string[] | null;
  openTimestamps: number[]; // Unix ms timestamps
  closeTimestamps: number[];
  avgThinkingTimeMs: number;
  longestPauseMs: number;
  isFastGuess: boolean; // answered in < 5 seconds
  isCorrect: boolean;
  idleTimeMs: number; // no activity for >30s
  mouseClicks: number;
  navigationPattern: string; // e.g., "next,next,jump:15,prev"
}

export interface ExamTelemetrySummary {
  attemptId: string;
  totalDurationMs: number;
  totalQuestionsAttempted: number;
  totalSkipped: number;
  totalMarkedForReview: number;
  overallAccuracy: number;
  avgTimePerQuestionMs: number;
  totalIdleTimeMs: number;
  fastGuessCount: number;
  navigationStyle: "linear" | "jumping" | "mixed";
  questionTelemetry: QuestionTelemetry[];
}

// ═════════════════════════════════════════════════════════════════════
// REPORTS & ANALYTICS
// ═════════════════════════════════════════════════════════════════════

export interface ChapterAnalysis {
  chapterId: string;
  chapterName: string;
  totalQuestions: number;
  correct: number;
  incorrect: number;
  skipped: number;
  accuracy: number;
  avgTimeMs: number;
  topics: TopicAnalysis[];
}

export interface TopicAnalysis {
  topicId: string;
  topicName: string;
  totalQuestions: number;
  correct: number;
  incorrect: number;
  accuracy: number;
  avgTimeMs: number;
}

export interface DifficultyAnalysis {
  level: DifficultyLevel;
  totalQuestions: number;
  correct: number;
  incorrect: number;
  skipped: number;
  accuracy: number;
  avgTimeMs: number;
}

export interface SubjectReport {
  id: string;
  studentId: string;
  attemptId: string;
  examId: string;
  subjectId: string;
  subjectName: string;
  totalQuestions: number;
  correct: number;
  incorrect: number;
  skipped: number;
  accuracy: number;
  score: number;
  totalMarks: number;
  avgTimePerQuestionMs: number;
  avgTimeCorrectMs: number;
  avgTimeIncorrectMs: number;
  chapters: ChapterAnalysis[];
  difficultyBreakdown: DifficultyAnalysis[];
  strongChapters: string[];
  weakChapters: string[];
  generatedAt: Timestamp;
}

export interface GlobalReport {
  id: string;
  studentId: string;
  subjectReports: SubjectReport[];
  overallAccuracy: number;
  overallAvgTimeMs: number;
  strongSubjects: string[];
  weakSubjects: string[];
  historicalTrend: TrendDataPoint[];
  generatedAt: Timestamp;
}

export interface TrendDataPoint {
  date: string; // ISO date string
  accuracy: number;
  score: number;
  examTitle: string;
}

// ═════════════════════════════════════════════════════════════════════
// AI PREDICTIONS (Gemini Output)
// ═════════════════════════════════════════════════════════════════════

export interface AIPrediction {
  id: string;
  studentId: string;
  predictedScore: number;
  predictedRank?: string; // range like "5000-7000"
  confidenceLevel: number; // 0-100 percentage
  strengths: PredictionInsight[];
  weaknesses: PredictionInsight[];
  riskAreas: PredictionInsight[];
  studyPlan: StudyPlanItem[];
  learningStyle: string;
  timeManagementAnalysis: string;
  accuracyAnalysis: string;
  behaviorPattern: string;
  performanceSummary: string;
  improvementSuggestions: string[];
  basedOnExamCount: number;
  generatedAt: Timestamp;
}

export interface PredictionInsight {
  area: string; // e.g., "Algebra - Quadratic Equations"
  detail: string;
  dataPoints: string; // evidence from actual telemetry
}

export interface StudyPlanItem {
  priority: number; // 1 = highest
  subject: string;
  chapter: string;
  topic: string;
  reason: string;
  suggestedTimeHours: number;
}

// ═════════════════════════════════════════════════════════════════════
// NOTIFICATIONS
// ═════════════════════════════════════════════════════════════════════

export type NotificationType =
  | "exam_assigned"
  | "exam_reminder"
  | "exam_completed"
  | "report_ready"
  | "password_reset"
  | "announcement"
  | "achievement";

export interface Notification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  read: boolean;
  actionUrl?: string;
  createdAt: Timestamp;
}

// ═════════════════════════════════════════════════════════════════════
// AUDIT LOG
// ═════════════════════════════════════════════════════════════════════

export type AuditAction =
  | "login"
  | "logout"
  | "user_create"
  | "user_edit"
  | "user_delete"
  | "question_upload"
  | "exam_publish"
  | "exam_submit"
  | "role_change"
  | "password_reset"
  | "settings_change";

export interface AuditLog {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  action: AuditAction;
  targetType: string;
  targetId: string;
  details: Record<string, unknown>;
  ip?: string;
  timestamp: Timestamp;
}

// ═════════════════════════════════════════════════════════════════════
// SETTINGS
// ═════════════════════════════════════════════════════════════════════

export interface UserSettings {
  userId: string;
  theme: "light" | "dark" | "system";
  language: string;
  notificationPrefs: {
    examAssigned: boolean;
    examReminder: boolean;
    reportReady: boolean;
    announcements: boolean;
  };
  examPrefs?: {
    defaultCalculator: boolean;
    fontSize: "small" | "medium" | "large";
  };
  accessibility?: {
    highContrast: boolean;
    reduceMotion: boolean;
  };
}

// ═════════════════════════════════════════════════════════════════════
// ADMIN TELEMETRY
// ═════════════════════════════════════════════════════════════════════

export interface AdminTelemetry {
  totalStudents: number;
  totalTeachers: number;
  totalAdmins: number;
  totalQuestions: number;
  totalSubjects: number;
  totalClasses: number;
  totalExams: number;
  totalAttempts: number;
  activeStudents: number;
  averageAccuracy: number;
}

// ═════════════════════════════════════════════════════════════════════
// SEARCH
// ═════════════════════════════════════════════════════════════════════

export interface SearchResult {
  id: string;
  type: "user" | "question" | "exam" | "subject" | "class";
  title: string;
  subtitle: string;
  url: string;
}

// ═════════════════════════════════════════════════════════════════════
// FORM TYPES (for React Hook Form / Zod)
// ═════════════════════════════════════════════════════════════════════

export interface LoginFormData {
  email: string;
  password: string;
  rememberMe: boolean;
}

export interface CreateUserFormData {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  classIds: string[];
  phone?: string;
}

export interface CreateExamFormData {
  title: string;
  description: string;
  instructions: string;
  subjectIds: string[];
  chapterIds: string[];
  topicIds: string[];
  difficultyMix: { level1: number; level2: number; level3: number };
  questionCount: number;
  duration: number;
  totalMarks: number;
  negativeMarking: boolean;
  negativeMarkValue: number;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  classIds: string[];
  studentIds: string[];
  scheduledDate: string;
  startTime: string;
  endTime: string;
  password?: string;
}

// ═════════════════════════════════════════════════════════════════════
// API RESPONSE WRAPPER
// ═════════════════════════════════════════════════════════════════════

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
  pagination?: {
    total: number;
    page: number;
    pageSize: number;
    hasMore: boolean;
  };
}