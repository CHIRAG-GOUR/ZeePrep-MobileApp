"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { queryDocuments, batchWriteDocuments, COLLECTIONS, where } from "@/lib/firestore";
import type { Question, ExcelQuestionRow } from "@/types";
import { generateId } from "@/lib/utils";

import { convertSeedToQuestions } from "@/lib/seed-data";

export function useQuestions(subjectId?: string) {
  return useQuery<Question[]>({
    queryKey: ["questions", subjectId],
    queryFn: async () => {
      try {
        const constraints = subjectId ? [where("subjectId", "==", subjectId)] : [];
        const docs = await queryDocuments<Question>(COLLECTIONS.QUESTIONS, constraints);
        return docs.length > 0 ? docs : convertSeedToQuestions();
      } catch {
        return convertSeedToQuestions();
      }
    },
  });
}

export function useBulkCreateQuestions() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (rows: ExcelQuestionRow[]) => {
      const documents = rows.map((row) => {
        const id = generateId();
        return {
          id,
          data: {
            id,
            questionText: row.questionText,
            options: [
              { id: "A", text: row.optionA },
              { id: "B", text: row.optionB },
              { id: "C", text: row.optionC },
              { id: "D", text: row.optionD },
            ],
            correctAnswer: row.correctAnswer,
            explanation: row.explanation,
            subjectId: row.subject,
            chapterId: row.chapter,
            topicId: row.topic,
            difficulty: row.difficulty,
            questionType: row.questionType || "mcq",
            marks: row.marks || 4,
            negativeMarks: row.negativeMarks || 1,
            status: "active",
            createdBy: "teacher",
          },
        };
      });
      await batchWriteDocuments(COLLECTIONS.QUESTIONS, documents);
      return documents.length;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["questions"] }),
  });
}

export function useCreateQuestion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (question: Omit<Question, "id" | "createdAt" | "updatedAt">) => {
      const id = generateId();
      const doc = { ...question, id };
      await batchWriteDocuments(COLLECTIONS.QUESTIONS, [{ id, data: doc }]);
      return id;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["questions"] }),
  });
}