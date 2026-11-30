import { create } from "zustand";
import type { Exam, Question, ExamAttempt } from "../types";
import { remainingSecondsFor, type ExamSessionState } from "../services/exam-session";

interface ExamEngineState {
  currentExam: Exam | null;
  questions: Question[];
  currentQuestionIndex: number;
  answers: Record<string, string | number>;
  markedForReview: string[];
  revisitedQuestions: string[];
  timeSpentPerQuestion: Record<string, number>;
  remainingSeconds: number;
  isExamActive: boolean;
  isSubmitting: boolean;
  /** Server attempt id (examAttempts/{attemptId}); null for legacy local-only sessions. */
  attemptId: string | null;
  /** Authoritative server deadline (ISO) and the measured server-client clock offset. */
  deadlineAt: string | null;
  clockOffsetMs: number;

  // Actions
  startExam: (exam: Exam, questions: Question[], attempt?: ExamAttempt) => void;
  startSession: (exam: Exam, session: ExamSessionState) => void;
  selectAnswer: (questionId: string, answer: string | number) => void;
  clearAnswer: (questionId: string) => void;
  toggleMarkForReview: (questionId: string) => void;
  nextQuestion: () => void;
  prevQuestion: () => void;
  goToQuestion: (index: number) => void;
  tickTimer: () => void;
  recordQuestionTime: (questionId: string, seconds: number) => void;
  resetExamEngine: () => void;
}

export const useExamStore = create<ExamEngineState>((set, get) => ({
  currentExam: null,
  questions: [],
  currentQuestionIndex: 0,
  answers: {},
  markedForReview: [],
  revisitedQuestions: [],
  timeSpentPerQuestion: {},
  remainingSeconds: 0,
  isExamActive: false,
  isSubmitting: false,
  attemptId: null,
  deadlineAt: null,
  clockOffsetMs: 0,

  startSession: (exam, session) => {
    set({
      currentExam: exam,
      questions: session.questions,
      currentQuestionIndex: 0,
      answers: session.answers || {},
      markedForReview: session.markedForReview || [],
      revisitedQuestions: session.revisitedQuestions || [],
      timeSpentPerQuestion: session.timeSpentPerQuestion || {},
      remainingSeconds: remainingSecondsFor(session),
      isExamActive: true,
      isSubmitting: false,
      attemptId: session.attemptId,
      deadlineAt: session.deadlineAt,
      clockOffsetMs: session.clockOffsetMs,
    });
  },

  startExam: (exam, questions, attempt) => {
    const rawMins = exam?.durationMinutes;
    const parsedMins = typeof rawMins === "number" ? rawMins : parseInt(String(rawMins || "60"), 10);
    const durationSeconds = !isNaN(parsedMins) && parsedMins > 0 ? parsedMins * 60 : 3600;

    let initSeconds = durationSeconds;
    if (attempt && (attempt as any).remainingSeconds !== undefined && (attempt as any).remainingSeconds !== null) {
      const draftSecs = Number((attempt as any).remainingSeconds);
      if (!isNaN(draftSecs) && draftSecs > 0) {
        initSeconds = draftSecs;
      }
    }

    set({
      currentExam: exam,
      questions,
      currentQuestionIndex: 0,
      answers: attempt?.answers || {},
      markedForReview: attempt?.markedForReview || [],
      revisitedQuestions: attempt?.revisitedQuestions || [],
      timeSpentPerQuestion: attempt?.timeSpentPerQuestion || {},
      remainingSeconds: initSeconds,
      isExamActive: true,
      isSubmitting: false,
    });
  },

  selectAnswer: (questionId, answer) => {
    set((state) => ({
      answers: { ...state.answers, [questionId]: answer },
    }));
  },

  clearAnswer: (questionId) => {
    set((state) => {
      const updated = { ...state.answers };
      delete updated[questionId];
      return { answers: updated };
    });
  },

  toggleMarkForReview: (questionId) => {
    set((state) => {
      const exists = state.markedForReview.includes(questionId);
      return {
        markedForReview: exists
          ? state.markedForReview.filter((id) => id !== questionId)
          : [...state.markedForReview, questionId],
      };
    });
  },

  nextQuestion: () => {
    const { currentQuestionIndex, questions, revisitedQuestions } = get();
    if (currentQuestionIndex < questions.length - 1) {
      const nextIdx = currentQuestionIndex + 1;
      const currentQId = questions[currentQuestionIndex]?.id;
      const updatedRevisited = currentQId && !revisitedQuestions.includes(currentQId)
        ? [...revisitedQuestions, currentQId]
        : revisitedQuestions;

      set({
        currentQuestionIndex: nextIdx,
        revisitedQuestions: updatedRevisited,
      });
    }
  },

  prevQuestion: () => {
    const { currentQuestionIndex } = get();
    if (currentQuestionIndex > 0) {
      set({ currentQuestionIndex: currentQuestionIndex - 1 });
    }
  },

  goToQuestion: (index) => {
    const { questions, revisitedQuestions, currentQuestionIndex } = get();
    if (index >= 0 && index < questions.length) {
      const currentQId = questions[currentQuestionIndex]?.id;
      const updatedRevisited = currentQId && !revisitedQuestions.includes(currentQId)
        ? [...revisitedQuestions, currentQId]
        : revisitedQuestions;

      set({
        currentQuestionIndex: index,
        revisitedQuestions: updatedRevisited,
      });
    }
  },

  recordQuestionTime: (questionId, seconds) => {
    set((state) => ({
      timeSpentPerQuestion: {
        ...state.timeSpentPerQuestion,
        [questionId]: (state.timeSpentPerQuestion[questionId] || 0) + seconds,
      },
    }));
  },

  tickTimer: () => {
    const { remainingSeconds, isExamActive, questions, currentQuestionIndex, deadlineAt, clockOffsetMs } = get();
    if (!isExamActive) return;

    // Track 1 second for active question
    const currentQId = questions[currentQuestionIndex]?.id;
    if (currentQId) {
      get().recordQuestionTime(currentQId, 1);
    }

    // Server sessions derive the remaining time from the deadline, so the timer cannot drift
    // or reset when the app is backgrounded, killed or the interval is throttled.
    if (deadlineAt) {
      set({ remainingSeconds: remainingSecondsFor({ deadlineAt, clockOffsetMs }) });
    } else if (isNaN(remainingSeconds) || remainingSeconds <= 1) {
      set({ remainingSeconds: 0 });
    } else {
      set({ remainingSeconds: remainingSeconds - 1 });
    }
  },

  resetExamEngine: () => {
    set({
      currentExam: null,
      questions: [],
      currentQuestionIndex: 0,
      answers: {},
      markedForReview: [],
      revisitedQuestions: [],
      timeSpentPerQuestion: {},
      remainingSeconds: 0,
      isExamActive: false,
      isSubmitting: false,
      attemptId: null,
      deadlineAt: null,
      clockOffsetMs: 0,
    });
  },
}));
