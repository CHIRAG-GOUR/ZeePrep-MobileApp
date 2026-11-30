import { z } from "zod";

// ─── Auth Schemas ────────────────────────────────────────────────────

export const loginSchema = z.object({
  email: z
    .string()
    .min(1, "Email is required")
    .email("Please enter a valid email address"),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters"),
  rememberMe: z.boolean().default(false),
});

export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .min(1, "Email is required")
    .email("Please enter a valid email address"),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(6, "Current password is required"),
    newPassword: z
      .string()
      .min(8, "New password must be at least 8 characters")
      .regex(/[A-Z]/, "Must contain at least one uppercase letter")
      .regex(/[0-9]/, "Must contain at least one number"),
    confirmPassword: z.string().min(1, "Please confirm your new password"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

// ─── User Management Schemas ─────────────────────────────────────────

export const createUserSchema = z.object({
  name: z
    .string()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name is too long"),
  email: z
    .string()
    .min(1, "Email is required")
    .email("Please enter a valid email address"),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters"),
  role: z.enum(["student", "teacher", "admin", "superadmin"], {
    message: "Please select a valid role",
  }),
  classIds: z.array(z.string()).default([]),
  phone: z.string().optional(),
});

export const updateUserSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").optional(),
  phone: z.string().optional(),
  classIds: z.array(z.string()).optional(),
  status: z.enum(["active", "inactive", "blocked"]).optional(),
});

// ─── Academic Structure Schemas ──────────────────────────────────────

export const subjectSchema = z.object({
  name: z.string().min(2, "Subject name is required"),
  code: z.string().min(1, "Subject code is required").max(10),
  grade: z.string().min(1, "Grade is required"),
  description: z.string().optional(),
});

export const chapterSchema = z.object({
  subjectId: z.string().min(1, "Subject is required"),
  name: z.string().min(2, "Chapter name is required"),
  order: z.number().min(1).default(1),
});

export const topicSchema = z.object({
  chapterId: z.string().min(1, "Chapter is required"),
  subjectId: z.string().min(1, "Subject is required"),
  name: z.string().min(2, "Topic name is required"),
  order: z.number().min(1).default(1),
});

// ─── Question Schemas ────────────────────────────────────────────────

export const questionSchema = z.object({
  questionText: z.string().min(5, "Question text is required"),
  questionType: z.enum(["mcq", "integer", "multiple_correct", "paragraph"], {
    message: "Select a question type",
  }),
  options: z
    .array(
      z.object({
        id: z.string(),
        text: z.string().min(1, "Option text is required"),
      })
    )
    .min(2, "At least 2 options are required"),
  correctAnswer: z
    .union([z.string(), z.array(z.string())])
    .refine((val) => {
      if (typeof val === "string") return val.length > 0;
      return val.length > 0;
    }, "Correct answer is required"),
  explanation: z.string().default(""),
  subjectId: z.string().min(1, "Subject is required"),
  chapterId: z.string().min(1, "Chapter is required"),
  topicId: z.string().min(1, "Topic is required"),
  difficulty: z.number().min(1).max(3),
  marks: z.number().min(0, "Marks must be positive"),
  negativeMarks: z.number().min(0).default(0),
  imageUrl: z.string().url().optional().or(z.literal("")),
});

// ─── Exam Builder Schemas ────────────────────────────────────────────

export const examSchema = z.object({
  title: z
    .string()
    .min(3, "Title must be at least 3 characters")
    .max(200, "Title is too long"),
  description: z.string().default(""),
  instructions: z.string().default(""),
  subjectIds: z.array(z.string()).min(1, "Select at least one subject"),
  duration: z
    .number()
    .min(5, "Duration must be at least 5 minutes")
    .max(360, "Duration cannot exceed 6 hours"),
  totalMarks: z.number().min(1, "Total marks must be positive"),
  negativeMarking: z.boolean().default(false),
  negativeMarkValue: z.number().min(0).default(0),
  shuffleQuestions: z.boolean().default(true),
  shuffleOptions: z.boolean().default(true),
  difficultyMix: z.object({
    level1: z.number().min(0).max(100),
    level2: z.number().min(0).max(100),
    level3: z.number().min(0).max(100),
  }),
});

export const examAssignmentSchema = z.object({
  examId: z.string().min(1, "Exam is required"),
  classIds: z.array(z.string()).default([]),
  studentIds: z.array(z.string()).default([]),
  scheduledDate: z.string().min(1, "Schedule date is required"),
  startTime: z.string().min(1, "Start time is required"),
  endTime: z.string().min(1, "End time is required"),
  password: z.string().optional(),
}).refine(
  (data) => data.classIds.length > 0 || data.studentIds.length > 0,
  {
    message: "Assign to at least one class or student",
    path: ["classIds"],
  }
);

// ─── Class Schema ────────────────────────────────────────────────────

export const classSchema = z.object({
  name: z.string().min(2, "Class name is required"),
  grade: z.string().min(1, "Grade is required"),
  section: z.string().min(1, "Section is required"),
  teacherIds: z.array(z.string()).default([]),
  studentIds: z.array(z.string()).default([]),
  subjectIds: z.array(z.string()).default([]),
});

// ─── Settings Schema ─────────────────────────────────────────────────

export const settingsSchema = z.object({
  theme: z.enum(["light", "dark", "system"]).default("light"),
  language: z.string().default("en"),
  notificationPrefs: z.object({
    examAssigned: z.boolean().default(true),
    examReminder: z.boolean().default(true),
    reportReady: z.boolean().default(true),
    announcements: z.boolean().default(true),
  }),
});

// ─── Upload Validation ──────────────────────────────────────────────

export const excelRowSchema = z.object({
  questionText: z.string().min(1, "Question text is required"),
  optionA: z.string().min(1, "Option A is required"),
  optionB: z.string().min(1, "Option B is required"),
  optionC: z.string().min(1, "Option C is required"),
  optionD: z.string().min(1, "Option D is required"),
  correctAnswer: z
    .string()
    .min(1, "Correct answer is required")
    .refine(
      (val) => ["A", "B", "C", "D", "a", "b", "c", "d"].includes(val.trim()),
      "Correct answer must be A, B, C, or D"
    ),
  explanation: z.string().default(""),
  subject: z.string().min(1, "Subject is required"),
  chapter: z.string().min(1, "Chapter is required"),
  topic: z.string().min(1, "Topic is required"),
  difficulty: z.coerce
    .number()
    .min(1, "Difficulty must be 1, 2, or 3")
    .max(3, "Difficulty must be 1, 2, or 3"),
  marks: z.coerce.number().min(0, "Marks must be positive").default(4),
  negativeMarks: z.coerce.number().min(0).default(0),
  questionType: z.string().default("mcq"),
});

// ─── Type Exports ────────────────────────────────────────────────────

export type LoginFormData = z.infer<typeof loginSchema>;
export type ForgotPasswordFormData = z.infer<typeof forgotPasswordSchema>;
export type ChangePasswordFormData = z.infer<typeof changePasswordSchema>;
export type CreateUserFormData = z.infer<typeof createUserSchema>;
export type UpdateUserFormData = z.infer<typeof updateUserSchema>;
export type SubjectFormData = z.infer<typeof subjectSchema>;
export type ChapterFormData = z.infer<typeof chapterSchema>;
export type TopicFormData = z.infer<typeof topicSchema>;
export type QuestionFormData = z.infer<typeof questionSchema>;
export type ExamFormData = z.infer<typeof examSchema>;
export type ExamAssignmentFormData = z.infer<typeof examAssignmentSchema>;
export type ClassFormData = z.infer<typeof classSchema>;
export type SettingsFormData = z.infer<typeof settingsSchema>;
export type ExcelRowData = z.infer<typeof excelRowSchema>;