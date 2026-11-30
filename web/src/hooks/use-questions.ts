"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { queryDocuments, batchWriteDocuments, deleteDocument, COLLECTIONS, where } from "@/lib/firestore";
import type { Question, ExcelQuestionRow } from "@/types";
import { generateId } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";
import { analyzeAndEnrichQuestions } from "@/services/question-analysis.service";

export function useQuestions(subjectId?: string) {
  const { user } = useAuthStore();

  return useQuery<Question[]>({
    queryKey: ["questions", subjectId, user?.uid, user?.role],
    queryFn: async () => {
      try {
        const constraints: import("firebase/firestore").QueryConstraint[] = [];
        if (subjectId && subjectId !== "all") {
          constraints.push(where("subjectId", "==", subjectId));
        }
        const docs = await queryDocuments<Question>(COLLECTIONS.QUESTIONS, constraints);
        
        // Role-based question isolation: Teachers only manage questions uploaded by themselves (or open bank)
        if (user?.role === "teacher" && user?.uid) {
          return docs.filter((q) => !q.createdBy || q.createdBy === user.uid);
        }
        return docs || [];
      } catch (err) {
        console.error("Failed to load questions:", err);
        return [];
      }
    },
    enabled: true,
  });
}

export function useBulkCreateQuestions() {
  const qc = useQueryClient();
  const { user } = useAuthStore();

  return useMutation({
    mutationFn: async ({ rows, teacherId }: { rows: ExcelQuestionRow[]; teacherId: string }) => {
      const { auth } = await import("@/lib/firebase");
      const resolvedUid = auth.currentUser?.uid || user?.uid || teacherId || "teacher";

      // 1. Fetch existing questions to prevent duplicate saves
      const existingDocs = await queryDocuments<Question>(COLLECTIONS.QUESTIONS, []);
      const existingTextSet = new Set(existingDocs.map((q) => (q.questionText || "").toLowerCase().trim()));

      // 2. Filter out duplicate questions (both existing in DB and within the payload)
      const uniqueNewRows: ExcelQuestionRow[] = [];
      const localSeenSet = new Set<string>();

      for (const row of rows) {
        const norm = (row.questionText || "").toLowerCase().trim();
        if (!norm) continue;
        if (!existingTextSet.has(norm) && !localSeenSet.has(norm)) {
          localSeenSet.add(norm);
          uniqueNewRows.push(row);
        }
      }

      if (uniqueNewRows.length === 0) {
        console.log("[BulkCreate] All submitted questions already exist in Question Bank. Skipping write.");
        return 0;
      }

      const createdQuestions: Array<{ id: string; questionText: string; difficulty: number; subjectId: string; chapterId?: string; topicId?: string }> = [];

      const documents = uniqueNewRows.map((row) => {
        const id = generateId();
        createdQuestions.push({
          id,
          questionText: row.questionText,
          difficulty: row.difficulty,
          subjectId: row.subject,
          chapterId: row.chapter,
          topicId: row.topic,
        });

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
            explanation: row.explanation || "",
            subjectId: row.subject,
            chapterId: row.chapter || "General",
            topicId: row.topic || "General",
            grade: row.grade || "6",
            board: row.board || "CBSE",
            section: row.section || "Section A",
            difficulty: row.difficulty || 1,
            questionType: row.questionType || "mcq",
            marks: row.marks || 4,
            negativeMarks: row.negativeMarks || 1,
            status: "active",
            createdBy: resolvedUid,
            createdAt: new Date().toISOString(),
          },
        };
      });

      await batchWriteDocuments(COLLECTIONS.QUESTIONS, documents);

      // Auto-create a new Question Bank Version (never overwriting previous versions)
      try {
        const { createQuestionBankVersion } = await import("@/services/question-version.service");
        const newQuestionIds = documents.map((d) => d.id);
        await createQuestionBankVersion({
          uploaderId: resolvedUid,
          uploaderName: user?.name || "Teacher",
          fileName: uniqueNewRows[0]?.subject ? `${uniqueNewRows[0].subject}_Upload.xlsx` : "Question_Bank_Upload.xlsx",
          subjectId: uniqueNewRows[0]?.subject || "Science",
          grade: uniqueNewRows[0]?.grade || "6",
          board: uniqueNewRows[0]?.board || "CBSE",
          section: uniqueNewRows[0]?.section || "Section A",
          level: typeof uniqueNewRows[0]?.difficulty === "number" ? uniqueNewRows[0].difficulty : 1,
          questionIds: newQuestionIds,
        });
      } catch (versionErr) {
        console.warn("[BulkCreate] Notice auto-creating question bank version:", versionErr);
      }

      // Asynchronous background metadata analysis & enrichment
      analyzeAndEnrichQuestions(createdQuestions).catch((err) =>
        console.warn("[BulkCreate] Background analysis notice:", err)
      );

      return documents.length;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["questions"] });
      qc.invalidateQueries({ queryKey: ["question-bank-versions"] });
    },
  });
}

export function useCreateQuestion() {
  const qc = useQueryClient();
  const { user } = useAuthStore();

  return useMutation({
    mutationFn: async (question: Omit<Question, "id" | "createdAt" | "updatedAt">) => {
      const { auth } = await import("@/lib/firebase");
      const resolvedUid = auth.currentUser?.uid || user?.uid || question.createdBy || "teacher";

      // Duplicate check
      const existingDocs = await queryDocuments<Question>(COLLECTIONS.QUESTIONS, []);
      const normText = (question.questionText || "").toLowerCase().trim();
      const isDupe = existingDocs.some((q) => (q.questionText || "").toLowerCase().trim() === normText);

      if (isDupe) {
        throw new Error("This question already exists in the Question Bank.");
      }

      const id = generateId();
      const doc = { ...question, id, createdBy: resolvedUid, createdAt: new Date().toISOString() };
      await batchWriteDocuments(COLLECTIONS.QUESTIONS, [{ id, data: doc }]);

      analyzeAndEnrichQuestions([{
        id,
        questionText: question.questionText,
        difficulty: typeof question.difficulty === "number" ? question.difficulty : 1,
        subjectId: question.subjectId,
        chapterId: question.chapterId,
        topicId: question.topicId,
      }]).catch(() => {});

      return id;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["questions"] }),
  });
}

export function useDeleteQuestion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (questionId: string) => {
      await deleteDocument(COLLECTIONS.QUESTIONS, questionId);
      return questionId;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["questions"] }),
  });
}