import { Timestamp } from 'firebase/firestore';

export type UserRole = 'student' | 'teacher' | 'admin';
export type ResourceType = 'pdf' | 'video_link' | 'text';
export type AssessmentType = 'adaptive' | 'scheduled';
export type AssessmentStatus = 'draft' | 'published';
export type QuestionSection = 'A' | 'B' | 'C';
export type Difficulty = number;

export interface User {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  cohortIds: string[];
  createdAt: Timestamp;
}

export interface UserProfile extends User {
  avatarUrl?: string;
  phone?: string;
}

export interface Cohort {
  cohortId: string;
  grade: string;
  section: string;
  teacherIds: string[];
  studentCount: number;
  subjectIds: string[];
}

export interface Subject {
  subjectId: string;
  name: string;
  grade: string;
  topicIds: string[];
}

export interface Topic {
  topicId: string;
  name: string;
  subjectId: string;
  resourceIds: string[];
}

export interface Resource {
  resourceId: string;
  topicId: string;
  type: ResourceType;
  title: string;
  url: string;
  uploadedBy: string;
  createdAt: Timestamp;
}

export interface QuestionOption {
  id: string;
  text: string;
}

export interface QuestionMetadata {
  grade: string;
  subjectId: string;
  topicId: string;
  difficulty: Difficulty;
  section: QuestionSection;
}

export interface Question {
  questionId: string;
  text: string;
  options: QuestionOption[];
  correctOptionId: string;
  explanation: string;
  metadata: QuestionMetadata;
}

export interface ScheduledWindow {
  start: Timestamp;
  end: Timestamp;
}

export interface Assessment {
  assessmentId: string;
  title: string;
  type: AssessmentType;
  status: AssessmentStatus;
  scheduledWindow: ScheduledWindow;
  subjectId: string;
  cohortIds: string[];
  maxQuestions: number;
}

export interface TestHistoryEntry {
  assessmentId: string;
  score: number;
  completedAt: Timestamp;
}

export interface ExamScorePrediction {
  predictedScore: number;
  marginOfError: number;
}

export interface StudentAnalytics {
  uid: string;
  studyStreak: number;
  totalSessions: number;
  totalTimeSpent: number;
  subjectMastery: Record<string, number>;
  topicMastery: Record<string, number>;
  examScorePrediction: ExamScorePrediction;
  testHistory: TestHistoryEntry[];
}

export interface TestAnswer {
  questionId: string;
  selectedOptionId: string;
  isCorrect: boolean;
  timeTaken: number;
}

export interface TestSession {
  assessmentId: string;
  currentQuestionIndex: number;
  questions: Question[];
  answers: TestAnswer[];
  currentTheta: number;
  startedAt: number;
  status: 'idle' | 'in_progress' | 'completed';
}

export interface SectionScore {
  section: QuestionSection;
  total: number;
  correct: number;
  incorrect: number;
  percentage: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}

export interface QueryChip {
  id: string;
  label: string;
  query: string;
}

export interface ExcelQuestionRow {
  text: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctOption: string;
  explanation: string;
  grade: string;
  subjectId: string;
  topicId: string;
  difficulty: number;
  section: QuestionSection;
}

export interface UploadValidationResult {
  valid: ExcelQuestionRow[];
  errors: { row: number; message: string }[];
  totalRows: number;
}

export interface AdminTelemetry {
  totalStudents: number;
  totalTeachers: number;
  totalQuestions: number;
  totalSubjects: number;
  totalCohorts: number;
  totalAssessments: number;
}

export interface SchoolHierarchy {
  grade: string;
  sections: {
    section: string;
    teacherId: string;
    teacherName: string;
  }[];
}

export interface ResourceEngagement {
  resourceId: string;
  viewDuration: number;
  clicks: number;
  completed: boolean;
  lastAccessed: number;
}