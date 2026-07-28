"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { queryDocuments, batchWriteDocuments, COLLECTIONS, where } from "@/lib/firestore";
import type { Question, ExcelQuestionRow } from "@/types";
import { generateId } from "@/lib/utils";

export function useQuestions(subjectId?: string) {
  return useQuery<Question[]>({
    queryKey: ["questions", subjectId],
    queryFn: async () => {
      try {
        const constraints = subjectId ? [where("metadata.subjectId", "==", subjectId)] : [];
        return await queryDocuments<Question>(COLLECTIONS.QUESTIONS, constraints);
      } catch { return []; }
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
            questionId: id,
            text: row.text,
            options: [
              { id: "a", text: row.optionA },
              { id: "b", text: row.optionB },
              { id: "c", text: row.optionC },
              { id: "d", text: row.optionD },
            ],
            correctOptionId: row.correctOption.toLowerCase() === "a" ? "a" : row.correctOption.toLowerCase() === "b" ? "b" : row.correctOption.toLowerCase() === "c" ? "c" : "d",
            explanation: row.explanation,
            metadata: {
              grade: row.grade,
              subjectId: row.subjectId,
              topicId: row.topicId,
              difficulty: row.difficulty,
              section: row.section,
            },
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
    mutationFn: async (question: Omit<Question, "questionId">) => {
      const id = generateId();
      const doc = { ...question, questionId: id };
      await batchWriteDocuments(COLLECTIONS.QUESTIONS, [{ id, data: doc }]);
      return id;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["questions"] }),
  });
}