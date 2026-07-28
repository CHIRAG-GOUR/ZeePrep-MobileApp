import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export type LoginFormData = z.infer<typeof loginSchema>;

export const questionSchema = z.object({
  text: z.string().min(5, "Question text is required"),
  optionA: z.string().min(1, "Option A is required"),
  optionB: z.string().min(1, "Option B is required"),
  optionC: z.string().min(1, "Option C is required"),
  optionD: z.string().min(1, "Option D is required"),
  correctOption: z.enum(["A", "B", "C", "D"], { message: "Select correct answer" }),
  explanation: z.string().min(1, "Explanation is required"),
  grade: z.string().min(1, "Grade is required"),
  subjectId: z.string().min(1, "Subject is required"),
  topicId: z.string().min(1, "Topic is required"),
  difficulty: z.number().min(-3).max(3),
  section: z.enum(["A", "B", "C"]),
});

export const assessmentSchema = z.object({
  title: z.string().min(3, "Title must be at least 3 characters"),
  type: z.enum(["adaptive", "scheduled"]),
  subjectId: z.string().min(1, "Subject is required"),
  cohortIds: z.array(z.string()).min(1, "Select at least one cohort"),
  maxQuestions: z.number().min(5).max(100),
  startDate: z.date().optional(),
  endDate: z.date().optional(),
});

export type AssessmentFormData = z.infer<typeof assessmentSchema>;

export const subjectSchema = z.object({
  name: z.string().min(2, "Subject name is required"),
  grade: z.string().min(1, "Grade is required"),
});

export const topicSchema = z.object({
  name: z.string().min(2, "Topic name is required"),
  subjectId: z.string().min(1, "Subject is required"),
});

export const hierarchySchema = z.object({
  grade: z.string().min(1, "Grade is required"),
  section: z.string().min(1, "Section is required"),
  teacherId: z.string().min(1, "Teacher is required"),
});