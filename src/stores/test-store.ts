import { create } from "zustand";
import type { Question, TestAnswer } from "@/types";
import { INITIAL_THETA } from "@/lib/irt-engine";

interface TestState {
  assessmentId: string | null;
  questions: Question[];
  answers: TestAnswer[];
  currentQuestionIndex: number;
  currentTheta: number;
  startedAt: number | null;
  status: "idle" | "in_progress" | "completed";
  questionStartTime: number | null;

  initTest: (assessmentId: string, questions: Question[]) => void;
  setCurrentQuestion: (index: number) => void;
  addAnswer: (answer: TestAnswer) => void;
  updateTheta: (theta: number) => void;
  completeTest: () => void;
  resetTest: () => void;
  startQuestionTimer: () => void;
}

export const useTestStore = create<TestState>((set) => ({
  assessmentId: null,
  questions: [],
  answers: [],
  currentQuestionIndex: 0,
  currentTheta: INITIAL_THETA,
  startedAt: null,
  status: "idle",
  questionStartTime: null,

  initTest: (assessmentId, questions) =>
    set({
      assessmentId,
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
      assessmentId: null,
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