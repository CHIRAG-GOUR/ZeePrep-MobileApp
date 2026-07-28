"use client";

import { useCallback } from "react";
import { useTestStore } from "@/stores/test-store";
import { estimateTheta, selectNextItem, thetaToScore, buildResponses, standardError } from "@/lib/irt-engine";
import { queryDocuments, COLLECTIONS, where, setDocument, Timestamp } from "@/lib/firestore";
import { useAuthStore } from "@/stores/auth-store";
import { saveTestResult } from "@/services/analytics.service";
import type { Question, TestAnswer, SectionScore } from "@/types";
import { generateId } from "@/lib/utils";

const MOCK_QUESTIONS: Question[] = Array.from({ length: 30 }, (_, i) => ({
  questionId: `q-${i + 1}`,
  text: `Sample question ${i + 1}: If the value of x satisfies the equation 3x + ${i + 2} = ${3 * (i + 1) + i + 2}, what is x?`,
  options: [
    { id: "a", text: `${i}` },
    { id: "b", text: `${i + 1}` },
    { id: "c", text: `${i + 2}` },
    { id: "d", text: `${i + 3}` },
  ],
  correctOptionId: "b",
  explanation: `Solving 3x + ${i + 2} = ${3 * (i + 1) + i + 2}: 3x = ${3 * (i + 1)}, x = ${i + 1}`,
  metadata: {
    grade: "10",
    subjectId: "math-10",
    topicId: "algebra",
    difficulty: -2 + (i / 30) * 4,
    section: (["A", "B", "C"] as const)[i % 3],
  },
}));

export function useAdaptiveTest() {
  const store = useTestStore();
  const { user } = useAuthStore();

  const startTest = useCallback(async (assessmentId: string) => {
    try {
      const questions = await queryDocuments<Question>(
        COLLECTIONS.QUESTIONS,
        [where("metadata.subjectId", "==", "math-10")]
      );
      store.initTest(assessmentId, questions.length > 0 ? questions : MOCK_QUESTIONS);
    } catch {
      store.initTest(assessmentId, MOCK_QUESTIONS);
    }
  }, [store]);

  const submitAnswer = useCallback(async (selectedOptionId: string) => {
    const { questions, currentQuestionIndex, answers, questionStartTime } = store;
    const question = questions[currentQuestionIndex];
    if (!question) return;

    const timeTaken = questionStartTime ? (Date.now() - questionStartTime) / 1000 : 0;
    const isCorrect = selectedOptionId === question.correctOptionId;

    const answer: TestAnswer = {
      questionId: question.questionId,
      selectedOptionId,
      isCorrect,
      timeTaken,
    };

    store.addAnswer(answer);

    const allAnswers = [...answers, answer];
    const responses = buildResponses(allAnswers, questions);
    const newTheta = estimateTheta(responses);
    store.updateTheta(newTheta);

    const nextQuestion = selectNextItem(newTheta, questions, new Set(allAnswers.map((a) => a.questionId)));

    if (!nextQuestion || allAnswers.length >= 30) {
      if (user?.uid) {
        const finalScore = thetaToScore(newTheta);
        const testTimeSpent = allAnswers.reduce((sum, a) => sum + a.timeTaken, 0);
        try {
          await saveTestResult(user.uid, store.assessmentId!, finalScore, allAnswers, questions, testTimeSpent);
        } catch (e) {
          console.error("Failed to save test result", e);
        }
      }
      store.completeTest();
    } else {
      const nextIndex = questions.findIndex((q) => q.questionId === nextQuestion.questionId);
      store.setCurrentQuestion(nextIndex);
    }
  }, [store]);

  const getScore = useCallback((): number => {
    return thetaToScore(store.currentTheta);
  }, [store.currentTheta]);

  const getSectionAnalysis = useCallback((): SectionScore[] => {
    const sections: Record<string, { total: number; correct: number }> = { A: { total: 0, correct: 0 }, B: { total: 0, correct: 0 }, C: { total: 0, correct: 0 } };
    store.answers.forEach((answer) => {
      const question = store.questions.find((q) => q.questionId === answer.questionId);
      if (question) {
        const sec = question.metadata.section;
        sections[sec].total++;
        if (answer.isCorrect) sections[sec].correct++;
      }
    });
    return (["A", "B", "C"] as const).map((section) => ({
      section,
      total: sections[section].total,
      correct: sections[section].correct,
      incorrect: sections[section].total - sections[section].correct,
      percentage: sections[section].total > 0 ? Math.round((sections[section].correct / sections[section].total) * 100) : 0,
    }));
  }, [store.answers, store.questions]);

  const getStandardError = useCallback((): number => {
    const responses = buildResponses(store.answers, store.questions);
    return standardError(store.currentTheta, responses);
  }, [store]);

  return {
    ...store,
    startTest,
    submitAnswer,
    getScore,
    getSectionAnalysis,
    getStandardError,
  };
}