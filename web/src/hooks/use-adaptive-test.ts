"use client";

import { useCallback } from "react";
import { useTestStore } from "@/stores/test-store";
import { estimateTheta, selectNextItem, buildResponses } from "@/lib/irt-engine";
import { queryDocuments, COLLECTIONS, where } from "@/lib/firestore";
import type { Question, AnswerRecord } from "@/types";

export function useAdaptiveTest() {
  const store = useTestStore();

  const startTest = useCallback(async (examId: string) => {
    try {
      const questions = await queryDocuments<Question>(COLLECTIONS.QUESTIONS, [
        where("status", "==", "active"),
      ]);
      store.initTest(examId, questions);
    } catch {
      store.initTest(examId, []);
    }
  }, [store]);

  const submitAnswer = useCallback(async (selectedOptionId: string) => {
    const { questions, currentQuestionIndex, answers, questionStartTime } = store;
    const question = questions[currentQuestionIndex];
    if (!question) return;

    const timeSpentMs = questionStartTime ? Date.now() - questionStartTime : 0;
    const isCorrect = selectedOptionId === question.correctAnswer;

    const answerRecord: AnswerRecord = {
      questionId: question.id,
      selectedAnswer: selectedOptionId,
      isCorrect,
      marksAwarded: isCorrect ? question.marks : -question.negativeMarks,
      timeSpentMs,
      paletteState: isCorrect ? "answered" : "not_answered",
    };

    store.addAnswer(answerRecord);

    const allAnswers = [...answers, answerRecord];
    const responses = buildResponses(allAnswers, questions);
    const newTheta = estimateTheta(responses);
    store.updateTheta(newTheta);

    const nextQuestion = selectNextItem(newTheta, questions, new Set(allAnswers.map((a) => a.questionId)));

    if (!nextQuestion || allAnswers.length >= 30) {
      store.completeTest();
    } else {
      const nextIndex = questions.findIndex((q) => q.id === nextQuestion.id);
      store.setCurrentQuestion(nextIndex);
    }
  }, [store]);

  return {
    ...store,
    startTest,
    submitAnswer,
  };
}