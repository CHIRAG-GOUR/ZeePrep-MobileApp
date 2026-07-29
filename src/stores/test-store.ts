import { create } from "zustand";
import type { Question, AnswerRecord } from "@/types";
import { INITIAL_THETA } from "@/lib/irt-engine";

interface TestState {
  examId: string | null;
  questions: Question[];
  answers: AnswerRecord[];
  currentQuestionIndex: number;
  currentTheta: number;
  startedAt: number | null;
  status: "idle" | "in_progress" | "completed";
  questionStartTime: number | null;

  initTest: (examId: string, questions: Question[]) => void;
  setCurrentQuestion: (index: number) => void;
  addAnswer: (answer: AnswerRecord) => void;
  updateTheta: (theta: number) => void;
  completeTest: () => void;
  resetTest: () => void;
  startQuestionTimer: () => void;
}

export const useTestStore = create<TestState>((set) => ({
  examId: null,
  questions: [],
  answers: [],
  currentQuestionIndex: 0,
  currentTheta: INITIAL_THETA,
  startedAt: null,
  status: "idle",
  questionStartTime: null,

  initTest: (examId, questions) =>
    set({
      examId,
      questions,
      answers: [],
      currentQuestionIndex: 0,
      currentTheta: INITIAL_THETA,
      startedAt: Date.now(),
      status: "in_progress",
      questionStartTime: Date.now(),
    }),

  setCurrentQuestion: (index) =>
    set({ currentQuestionIndex: index, questionStartTime: Date.now() }),

  addAnswer: (answer) =>
    set((state) => ({
      answers: [...state.answers, answer],
    })),

  updateTheta: (theta) => set({ currentTheta: theta }),

  completeTest: () => set({ status: "completed" }),

  resetTest: () =>
    set({
      examId: null,
      questions: [],
      answers: [],
      currentQuestionIndex: 0,
      currentTheta: INITIAL_THETA,
      startedAt: null,
      status: "idle",
      questionStartTime: null,
    }),

  startQuestionTimer: () => set({ questionStartTime: Date.now() }),
}));