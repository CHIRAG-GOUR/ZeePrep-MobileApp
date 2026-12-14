import { Timestamp } from "firebase/firestore";

// ─── User Roles ──────────────────────────────────────────────────────
export type UserRole = "student" | "teacher" | "admin" | "superadmin";
export type UserStatus = "active" | "inactive" | "blocked" | "disabled" | "pending" | "rejected";
export type InvitationStatus = "pending" | "accepted" | "expired" | "cancelled" | "email_failed";

export interface User {
  uid: string;
  loginId?: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  /** pending_verification: trusted-domain teacher who must verify their email before activation. */
  approvalStatus?: "pending" | "pending_verification" | "approved" | "rejected";
  approvedAt?: Timestamp;
  approvedBy?: string;
  emailVerified?: boolean;
  accountType?: "trusted" | "exception";
  profileImageUrl?: string;
  avatarUrl?: string;
  phone?: string;
  classIds: string[];
  subjectIds?: string[];
  assignedSections?: string[];
  board?: string;
  subject?: string;
  employeeId?: string;
  grade?: string;
  section?: string;
  stream?: string;
  schoolName?: string;
  schoolId?: string;
  // Requested Academic Fields (for Teacher Approval Workflow)
  requestedSubject?: string;
  requestedGrade?: string;
  requestedSection?: string;
  requestedStream?: string;
  // Presence tracking
  isOnline?: boolean;
  lastSeenAt?: Timestamp;
  lastLogoutAt?: Timestamp;
  // Auth metadata
  registrationToken?: string;
  invitedBy?: string;
  invitedAt?: Timestamp;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  lastLoginAt?: Timestamp;
  createdBy?: string; // UID of admin/superadmin who created this user
  googleUid?: string;
}

// ─── Teacher Approval Request Notification ─────────────────────────
export interface TeacherApprovalNotification {
  id: string;
  type: "TEACHER_APPROVAL_REQUEST";
  teacherUid: string;
  teacherName: string;
  teacherEmail: string;
  subject: string;
  requestedClass: string;
  requestedSection: string;
  requestedStream?: string;
  createdAt: Timestamp;
  notifiedAt?: Timestamp;
  seenAt?: Timestamp;
  acknowledgedAt?: Timestamp;
  recipientSuperAdminIds?: string[];
  status: "unseen" | "seen" | "acknowledged";
}

// ─── Teacher Registration Link (teacherRegistrationLinks/{tokenId}) ──
export interface TeacherRegistrationLink {
  id: string;
  token: string;
  createdBy: string; // Super Admin UID
  email?: string; // Optional target email if generated for specific teacher
  expiresAt: Timestamp;
  createdAt: Timestamp;
  used: boolean;
  usedBy?: string; // UID of teacher who registered with this link
  usedAt?: Timestamp;
}

export interface Invitation {
  id: string; // Token ID
  token: string;
  role: UserRole;
  status: InvitationStatus;
  email: string;
  name: string;
  phone?: string;
  schoolName: string;
  schoolId?: string;
  // Admin fields
  permissions?: string[];
  // Teacher fields
  academicSession?: string;
  board?: string;
  assignedClasses?: string[];
  assignedSections?: string[];
  assignedSubjects?: string[];
  employeeId?: string;
  // Student fields
  rollNumber?: string;
  admissionNumber?: string;
  grade?: string;
  section?: string;
  stream?: string;
  parentEmail?: string;
  // Credentials
  initialUserId?: string;
  initialPassword?: string;
  expiresAt: Timestamp;
  createdAt: Timestamp;
  createdBy: string; // Super Admin UID
  acceptedAt?: Timestamp;
  used: boolean;
}

// ─── Resource & Content Types ────────────────────────────────────────
export type ResourceType = "pdf" | "video_link" | "text";
export type StudyResourceType = "pdf" | "excel" | "word" | "image" | "video" | "audio" | "text" | "other";
export type QuestionType = "mcq" | "integer" | "multiple_correct" | "paragraph";
export type DifficultyLevel = 1 | 2 | 3; // Level 1=Easy, 2=Medium, 3=Hard

export interface StudyResource {
  id: string;
  title: string;
  description?: string;
  subjectId?: string;
  subjectName?: string;
  grade: string; // Target grade: "6", "7", "8", "9", "10", "11", "12"
  board?: string; // Board: "CBSE", "ICSE", "State", "All"
  section?: string; // Section: "A", "B", "C", "All"
  stream?: string; // Stream for 11-12: "Science", "Commerce", "Arts", "All"
  status?: "active" | "archived";
  classIds?: string[];
  resourceType: StudyResourceType;
  type?: string;
  fileUrl: string; // Firebase Storage HTTPS download URL
  storagePath?: string; // Firebase Storage path (e.g. "study_resources/Grade_6/Science/video.mp4")
  fileName: string;
  fileSize?: number;
  mimeType?: string;
  videoUrl?: string;
  uploadedBy: string; // Teacher UID
  uploaderName: string;
  institutionId?: string;
  schoolId?: string;
  version?: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Report {
  id: string;
  examId: string;
  examTitle: string;
  studentId: string;
  studentName?: string;
  studentEmail?: string;
  subject: string;
  totalMarks: number;
  obtainedMarks: number;
  percentage: number;
  passed: boolean;
  totalQuestions: number;
  correctAnswers: number;
  incorrectAnswers: number;
  unattempted: number;
  timeSpentSeconds: number;
  accuracy: number;
  createdAt?: any;
}

export interface DoubtReply {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  message: string;
  createdAt: Timestamp;
}

export interface DoubtItem {
  schoolId?: string;
  id: string;
  title: string;
  description: string;
  subjectName: string;
  grade: string;
  resourceId?: string;
  examId?: string;
  studentId: string;
  studentName: string;
  status: "open" | "answered" | "closed";
  replies: DoubtReply[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface StudentResourceViewLog {
  schoolId?: string;
  id: string;
  studentId: string;
  resourceId: string;
  resourceTitle: string;
  grade: string;
  timeSpentSeconds: number;
  lastViewedAt: Timestamp;
}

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
  loginId?: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  profileImageUrl?: string;
  avatarUrl?: string;
  phone?: string;
  classIds: string[];
  subjectIds?: string[];
  employeeId?: string;
  grade?: string;
  stream?: string;
  schoolName?: string;
  // Presence tracking
  isOnline?: boolean;
  lastSeenAt?: Timestamp;
  lastLogoutAt?: Timestamp;
  // Auth metadata
  mustChangePassword?: boolean;
  invitedBy?: string;
  invitedAt?: Timestamp;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  lastLoginAt?: Timestamp;
  createdBy?: string; // UID of admin/superadmin who created this user
  googleUid?: string;
}

// ─── Login ID Index (loginIds/{loginId}) ─────────────────────────────
export interface LoginIdMapping {
  uid: string;
  email: string;
  role: UserRole;
  createdAt: Timestamp;
}

// ─── Login Audit Log ─────────────────────────────────────────────────
export type LoginAuditEvent =
  | "LOGIN_SUCCESS"
  | "LOGIN_FAILED"
  | "LOGOUT"
  | "PASSWORD_CHANGED"
  | "INVITATION_CREATED"
  | "INVITATION_SENT"
  | "INVITATION_RESENT"
  | "ACCOUNT_PROVISIONED"
  | "ACCOUNT_DISABLED"
  | "ACCOUNT_ENABLED"
  | "PASSWORD_RESET_BY_ADMIN";

export interface LoginAuditEntry {
  id: string;
  event: LoginAuditEvent;
  uid?: string;
  loginId?: string;
  email?: string;
  role?: UserRole;
  performedBy: string;
  details?: string;
  timestamp: Timestamp;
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
  grade?: string;
  board?: string;
  section?: string;
  difficulty: DifficultyLevel;
  questionType: QuestionType;
  questionText: string;
  options: QuestionOption[];
  correctAnswer: string | string[]; // Option ID(s) for MCQ, value for integer
  explanation: string;
  marks: number;
  negativeMarks: number;
  imageUrl?: string;
  isAiGenerated?: boolean;
  // Result of the independent second AI solve (AI-generated questions only).
  answerCheck?: "agreed" | "disagreed" | "unchecked";
  answerCheckNote?: string;

  // Enriched AI & Learning Outcome Metadata (Phase 2)
  learningOutcome?: string;
  competency?: string;
  skill?: string;
  concept?: string;
  conceptsCovered?: string[];
  bloomsTaxonomy?: "Remembering" | "Understanding" | "Applying" | "Analyzing" | "Evaluating" | "Creating";
  skillsTested?: string[];
  estimatedSolvingTimeSecs?: number;
  commonMistakes?: string[];
  qualityScore?: number;
  usageCount?: number;

  status: "active" | "inactive" | "flagged";
  version?: number;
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
  grade?: string;
  board?: string;
  section?: string;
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

export interface QuestionBankVersion {
  id: string;
  versionNumber: number; // e.g. 1, 2, 3
  versionName: string; // e.g. "Version 1 – 10 July 2026"
  fileName?: string;
  uploadedAt: Timestamp;
  uploadedBy: string;
  uploaderName?: string;
  academicSession?: string; // e.g. "2026-2027"
  board?: string; // e.g. "CBSE"
  grade?: string; // e.g. "6"
  section?: string; // e.g. "Section A"
  subjectId?: string; // e.g. "Science"
  level?: 1 | 2 | 3;
  questionIds: string[];
  questionCount: number;
  status: "active" | "archived";
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Exam {
  id: string;
  title: string;
  description: string;
  instructions: string;
  subjectIds: string[];
  questionIds: string[];
  versionIds?: string[]; // Question Bank Version IDs used
  versionNames?: string[]; // Question Bank Version names used (e.g. ["Version 2 (28 Jul 2026)", "Version 3 (18 Aug 2026)"])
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
  passingMarks?: number;
  level?: 1 | 2 | 3;
  selectionMode?: "manual" | "random_balanced" | "smart";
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
  cheatingDetected?: boolean;
  cheatingReason?: string;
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

// ─── 3-LEVEL OVERALL PROGRESSION REPORT ─────────────────────────────────────────
export interface LevelBreakdownSummary {
  attemptId: string;
  examId: string;
  examTitle: string;
  level: 1 | 2 | 3;
  score: number;
  totalMarks: number;
  percentage: number;
  accuracy: number;
  avgTimePerQuestionSecs: number;
  totalTimeSpentSecs: number;
  strongTopics: string[];
  weakTopics: string[];
  submittedAt: string;
}

export interface OverallProgressReport {
  id: string; // `${studentId}_overall`
  studentId: string;
  studentName: string;
  grade?: string;

  // Completed Level Reports
  level1?: LevelBreakdownSummary;
  level2?: LevelBreakdownSummary;
  level3?: LevelBreakdownSummary;
  isAllLevelsCompleted: boolean;

  // Comparative & Growth Analytics
  overallGrowth: number; // Percentage accuracy growth from Level 1 to Level 3
  improvementRate: number; // Speed of improvement (+% per level)
  
  subjectComparison: Array<{
    subject: string;
    level1Accuracy: number;
    level2Accuracy: number;
    level3Accuracy: number;
  }>;

  chapterImprovement: Array<{
    chapter: string;
    level1Accuracy: number;
    level2Accuracy: number;
    level3Accuracy: number;
    growthPercentage: number;
  }>;

  topicImprovement: Array<{
    topic: string;
    level1Accuracy: number;
    level2Accuracy: number;
    level3Accuracy: number;
    growthPercentage: number;
  }>;

  accuracyTrend: Array<{ level: string; accuracy: number }>;
  speedTrend: Array<{ level: string; avgTimeSecs: number }>;
  difficultyTrend: Array<{ level: string; accuracy: number }>;

  finalReadinessScore: number; // 0 - 100 Overall Readiness Index
  readinessStatus: "Mastery Ready" | "Proficient" | "Developing" | "Needs Remediation";
  updatedAt: Timestamp;
}

// ─── ENTERPRISE UPGRADES (Blooms, Confidence Scores, Ranked Resources, Class Analytics) ───
export interface ConceptConfidenceScore {
  concept: string;
  status: "strong" | "weak";
  confidence: number; // Percentage, e.g. 91
  evidenceReason: string; // e.g. "Wrong 8/10, Avg Time 2.5×, Accuracy 20%"
  accuracyPercentage: number;
}

export interface RankedResource {
  id: string;
  title: string;
  matchPercentage: number; // e.g. 98
  matchedConcept: string;
  whyReason: string; // e.g. "Suggested because: Accuracy 42%, Time 2.0× avg, Wrong in 3 exams"
  fileUrl: string;
  resourceType: string;
  conceptSection?: string;
  feedback?: "helpful" | "not_relevant";
}

export interface TeacherExamConstraints {
  difficultyMix?: {
    level1: number; // percentage, e.g. 40
    level2: number; // percentage, e.g. 40
    level3: number; // percentage, e.g. 20
  };
  chapterDistribution?: Record<string, number>; // e.g. { "Motion": 5, "Force": 4, "Energy": 3 }
  numericalsOnly?: boolean;
  avoidPreviousDays?: number; // e.g. 30 days
  minimumTopicCoverage?: number;
}

export interface AdaptiveReadinessGate {
  isReadyForNextLevel: boolean;
  currentLevel: 1 | 2 | 3;
  nextRecommendedLevel: 1 | 2 | 3;
  confidenceScore: number;
  rationale: string;
}

export interface ClassAnalyticsSummary {
  classId: string;
  grade: string;
  totalStudents: number;
  classAverage: number;
  highestScore: number;
  lowestScore: number;
  medianScore: number;
  passPercentage: number;
  topicHeatmap: Array<{
    topic: string;
    averageAccuracy: number;
    status: "mastered" | "moderate" | "critical";
  }>;
  weakestChapter: string;
  strongestChapter: string;
  questionSuccessRate: Array<{ questionId: string; text: string; correctCount: number; incorrectCount: number; accuracy: number }>;
  avgTimePerQuestionSecs: number;
  mostIncorrectQuestion: string;
  mostSkippedQuestion: string;
  suggestedInterventions: string[];
}

// ═════════════════════════════════════════════════════════════════════
// AI PREDICTIONS (ZeePrep AI Engine Output)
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

// ═════════════════════════════════════════════════════════════════════
// ENTERPRISE SAAS ENHANCEMENTS (20 MODULES)
// ═════════════════════════════════════════════════════════════════════

export type QuestionStatus = "draft" | "active" | "archived";
export type SelectionStrategy =
  | "manual"
  | "random"
  | "balanced_difficulty"
  | "balanced_chapters"
  | "least_used"
  | "avoid_previous";

export interface AcademicSession {
  id: string; // e.g. "2026-27"
  yearLabel: string;
  isCurrent: boolean;
  startDate: string;
  endDate: string;
}



export interface LearningMilestone {
  id: string;
  title: string;
  description: string;
  targetScore: number;
  chapterId: string;
  topicId: string;
  unlocked: boolean;
  completed: boolean;
  completedAt?: Timestamp;
}

export interface LearningPath {
  id: string;
  studentId: string;
  sessionId: string;
  weakChapters: string[];
  weakTopics: string[];
  suggestedRevisionOrder: string[];
  milestones: LearningMilestone[];
  overallProgress: number; // 0-100%
  assignedBy?: string;
  updatedAt: Timestamp;
}

export interface AuditLogItem {
  id: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  action: string; // e.g. "question_upload", "exam_create", "report_update", "user_login"
  target: string;
  metadata?: Record<string, unknown>;
  sessionId?: string;
  timestamp: Timestamp;
}

export interface NotificationItem {
  id: string;
  recipientId: string;
  recipientRole: UserRole;
  title: string;
  message: string;
  type: "exam_assigned" | "exam_reminder" | "report_ready" | "upload_completed" | "admin_alert" | "resource_uploaded" | "teacher_remarks";
  link?: string;
  isRead: boolean;
  createdAt: Timestamp;
}

// ═════════════════════════════════════════════════════════════════════
// PHASE 2: ACADEMIC INTELLIGENCE ENTERPRISE TYPES
// ═════════════════════════════════════════════════════════════════════

export interface ExamBlueprintConfig {
  board: string;
  academicSession: string;
  grade: string;
  section: string;
  stream?: string;
  subjectId: string;
  totalQuestions: number;
  totalMarks: number;
  durationMinutes: number;
  passingMarks: number;
  negativeMarking: boolean;
  chapterDistribution: Record<string, number>; // Chapter Name -> Question Count
  levelDistribution: {
    level1Pct: number; // e.g. 40
    level2Pct: number; // e.g. 40
    level3Pct: number; // e.g. 20
  };
}

export interface ChapterSyllabusCoverage {
  chapterId: string;
  chapterName: string;
  subjectId: string;
  grade: string;
  totalQuestions: number;
  level1Count: number;
  level2Count: number;
  level3Count: number;
  resourceCount: number;
  examUsageCount: number;
  coveragePct: number; // 0-100%
  status: "insufficient" | "moderate" | "comprehensive";
}

export interface QuestionQualityMetrics {
  questionId: string;
  totalAttempts: number;
  correctCount: number;
  incorrectCount: number;
  skipCount: number;
  reviewCount: number;
  correctPct: number;
  attemptRatePct: number;
  avgSolvingTimeSecs: number;
  difficultyIndexP: number; // 0.0 - 1.0 (proportion correct)
  discriminationIndexD: number; // -1.0 to 1.0
  mostSelectedWrongOption: string;
  teacherInsight: string;
}

export interface ResourceEffectivenessMetrics {
  resourceId: string;
  resourceTitle: string;
  resourceType: string;
  totalViews: number;
  totalDownloads: number;
  avgWatchTimeSecs: number;
  completionRatePct: number;
  performanceImprovementPct: number; // Score delta after accessing
  effectivenessRank: number;
  status: "highly_effective" | "effective" | "underperforming";
}

export interface AcademicSessionConfig {
  id: string; // e.g. "2026-27"
  name: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  status: "active" | "archived";
  terms: Array<{
    id: string;
    name: string; // "Term 1", "Term 2"
    examTypes: string[]; // ["Unit Test", "Half Yearly", "Pre Boards", "Final Exams"]
  }>;
}

export interface AdaptiveRevisionPlanItem {
  id: string;
  studentId: string;
  examId: string;
  subjectId: string;
  weakChapters: Array<{
    chapterName: string;
    accuracyPct: number;
    priority: "high" | "medium" | "low";
  }>;
  weakTopics: Array<{
    topicName: string;
    accuracyPct: number;
    priority: "high" | "medium" | "low";
  }>;
  recommendedResources: Array<{
    id: string;
    title: string;
    resourceType: string;
    fileUrl: string;
  }>;
  estimatedDurationMins: number;
  suggestedOrder: string[];
  createdAt: Timestamp;
}

// ═════════════════════════════════════════════════════════════════════
// PHASE 2.5: REFINEMENT ENTERPRISE TYPES
// ═════════════════════════════════════════════════════════════════════

export interface BlueprintTemplate {
  id: string;
  name: string;
  description?: string;
  subjectId: string;
  grade: string;
  totalQuestions: number;
  level1Pct: number;
  level2Pct: number;
  level3Pct: number;
  durationMinutes: number;
  createdBy: string;
}

export interface QuestionExposureInfo {
  questionId: string;
  usedInExams: string[];
  totalStudentsExposed: number;
  lastUsedAt?: string;
  isOverExposed: boolean;
}

export interface CurriculumGapItem {
  chapterId: string;
  chapterName: string;
  subjectId: string;
  hasLevel3Questions: boolean;
  hasWorksheet: boolean;
  hasVideo: boolean;
  hasPracticePaper: boolean;
  missingItems: string[];
  gapSeverity: "critical" | "warning" | "good";
}

export interface PlatformHealthDiagnostics {
  overallHealthPct: number;
  questionBankScorePct: number;
  examActivityScorePct: number;
  teacherEngagementPct: number;
  studentParticipationPct: number;
  warningsCount: number;
  criticalCount: number;
  checks: Array<{
    name: string;
    status: "pass" | "warn" | "fail";
    details: string;
  }>;
}

export interface StudentProgressStory {
  studentId: string;
  period: string; // e.g. "Since September"
  accuracyChangePct: number; // e.g. +18%
  speedChangePct: number; // e.g. +21%
  weakChaptersReduced: string; // e.g. "8 → 2"
  consistencyRating: "Excellent" | "Good" | "Needs Effort";
  summarySentence: string;
}