import { describe, expect, it } from "vitest";
import { buildAttemptId, calculateExamReport, ReportIntegrityError } from "../../src/services/report-engine";
import type { Exam, Question, User } from "../../src/types";

const user = { uid: "stu_1", name: "Asha", email: "asha@example.com", role: "student", status: "active", grade: "Grade 10", section: "B" } as User;

function q(id: string, correct: string, marks = 4, negativeMarks?: number, topic = "Algebra"): Question {
  return {
    id,
    text: `Question ${id}`,
    type: "mcq",
    level: "level1",
    options: ["w", "x", "y", "z"],
    correctAnswer: correct,
    difficulty: "medium",
    subject: "Maths",
    topic,
    marks,
    negativeMarks,
    createdBy: "t1",
  } as Question;
}

const baseExam = {
  id: "exam_1",
  title: "Unit Test",
  subject: "Maths",
  grade: "10",
  durationMinutes: 30,
  totalMarks: 16,
  passingMarks: 0,
  questionIds: [],
  status: "published",
  createdBy: "teacher_9",
} as unknown as Exam;

const questions = [q("a", "w"), q("b", "x"), q("c", "y"), q("d", "z")];

describe("calculateExamReport", () => {
  it("keeps the correct + wrong + unanswered invariant", () => {
    const { report } = calculateExamReport(baseExam, questions, user, { a: "w", b: "w", c: "y" });
    expect(report.totalQuestions).toBe(4);
    expect(report.correctAnswers).toBe(2);
    expect(report.incorrectAnswers).toBe(1);
    expect(report.unattempted).toBe(1);
    expect(report.attemptedQuestions).toBe(3);
    expect(report.totalMarks).toBe(16);
    expect(report.obtainedMarks).toBe(8);
    expect(report.percentage).toBe(50);
    expect(report.accuracy).toBe(67);
    expect(report.detailedAnalysis).toHaveLength(4);
    expect(report.teacherId).toBe("teacher_9");
    expect(report.grade).toBe("10");
  });

  it("ignores negative marks unless the exam enables them", () => {
    const qs = [q("a", "w", 4, 1), q("b", "x", 4, 1)];
    const off = calculateExamReport(baseExam, qs, user, { a: "w", b: "w" }).report;
    expect(off.obtainedMarks).toBe(4);
    expect(off.negativeMarksApplied).toBe(0);

    const on = calculateExamReport({ ...baseExam, negativeMarkingEnabled: true } as Exam, qs, user, { a: "w", b: "w" }).report;
    expect(on.obtainedMarks).toBe(3);
    expect(on.negativeMarksApplied).toBe(1);
    expect(on.detailedAnalysis?.[1].awardedMarks).toBe(-1);
  });

  it("uses the exam-level deduction when a question has none", () => {
    const exam = { ...baseExam, negativeMarkingEnabled: true, negativeMarksPerQuestion: 0.25 } as Exam;
    const { report } = calculateExamReport(exam, [q("a", "w", 1), q("b", "x", 1)], user, { a: "w", b: "w" });
    expect(report.obtainedMarks).toBe(0.75);
  });

  it("never lets negative marking push the score below zero", () => {
    const exam = { ...baseExam, negativeMarkingEnabled: true } as Exam;
    const { report } = calculateExamReport(exam, [q("a", "w", 1, 2), q("b", "x", 1, 2)], user, { a: "z", b: "z" });
    expect(report.obtainedMarks).toBe(0);
    expect(report.percentage).toBe(0);
  });

  it("scores only the snapshot, ignoring answers for unknown questions", () => {
    const { report } = calculateExamReport(baseExam, questions, user, { a: "w", ghost: "w" }, { a: 10, ghost: 999 });
    expect(report.totalQuestions).toBe(4);
    expect(report.correctAnswers).toBe(1);
    expect(report.timeSpentSeconds).toBe(10);
  });

  it("counts time spent on questions, not the gap while the student was away", () => {
    const { report, attempt } = calculateExamReport(baseExam, questions, user, {}, { a: 5 }, 1, {
      timing: { startedAt: "2026-01-01T10:00:00.000Z", submittedAt: "2026-01-01T10:12:30.000Z" },
    });
    expect(report.timeSpentSeconds).toBe(5);
    expect(attempt.startedAt).toBe("2026-01-01T10:00:00.000Z");
    expect(report.unattempted).toBe(4);
  });

  it("caps client time at the server window and falls back to it without a tally", () => {
    const timing = { startedAt: "2026-01-01T10:00:00.000Z", submittedAt: "2026-01-01T10:12:30.000Z" };
    expect(calculateExamReport(baseExam, questions, user, {}, { a: 9999 }, 1, { timing }).report.timeSpentSeconds).toBe(750);
    expect(calculateExamReport(baseExam, questions, user, {}, {}, 1, { timing }).report.timeSpentSeconds).toBe(750);
  });

  it("applies passingPercentage when set", () => {
    const exam = { ...baseExam, passingPercentage: 60 } as Exam;
    expect(calculateExamReport(exam, questions, user, { a: "w", b: "x" }).report.passed).toBe(false);
    expect(calculateExamReport(exam, questions, user, { a: "w", b: "x", c: "y" }).report.passed).toBe(true);
  });

  it("builds deterministic ids per attempt number", () => {
    expect(buildAttemptId("stu_1", "exam_1", 1)).toBe("stu_1_exam_1");
    expect(buildAttemptId("stu_1", "exam_1", 3)).toBe("stu_1_exam_1_att3");
    const { report } = calculateExamReport(baseExam, questions, user, {}, {}, 2);
    expect(report.id).toBe("stu_1_exam_1_att2");
    expect(report.attemptId).toBe(report.id);
  });

  it("never emits undefined values (Firestore rejects them)", () => {
    const { report, attempt } = calculateExamReport(baseExam, questions, user, {}, {});
    const hasUndefined = (v: unknown): boolean =>
      v === undefined || (v !== null && typeof v === "object" && Object.values(v as object).some(hasUndefined));
    expect(report.mostTimeSpentQuestion).toBeUndefined();
    expect("mostTimeSpentQuestion" in report).toBe(false);
    expect(hasUndefined(report)).toBe(false);
    expect(hasUndefined(attempt)).toBe(false);
  });

  it("rejects an empty snapshot", () => {
    expect(() => calculateExamReport(baseExam, [], user, {})).toThrow(ReportIntegrityError);
  });

  it("does not fabricate class data when the profile lacks it", () => {
    const bare = { uid: "s2", name: "B", email: "b@x.com", role: "student", status: "active" } as User;
    const { report } = calculateExamReport({ ...baseExam, grade: "" } as Exam, questions, bare, {});
    expect(report.grade).toBe("");
    expect(report.section).toBe("");
    expect(report.board).toBe("");
  });
});
