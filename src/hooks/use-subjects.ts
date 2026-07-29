"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { queryDocuments, setDocument, deleteDocument, COLLECTIONS } from "@/lib/firestore";
import type { Subject, Topic } from "@/types";
import { generateId } from "@/lib/utils";
import { Timestamp } from "firebase/firestore";

const MOCK_SUBJECTS: Subject[] = [
  { id: "math-10", name: "Mathematics", code: "MATH", grade: "10", status: "active", createdAt: Timestamp.now() },
  { id: "physics-10", name: "Physics", code: "PHYS", grade: "10", status: "active", createdAt: Timestamp.now() },
  { id: "chemistry-10", name: "Chemistry", code: "CHEM", grade: "10", status: "active", createdAt: Timestamp.now() },
  { id: "biology-10", name: "Biology", code: "BIOL", grade: "10", status: "active", createdAt: Timestamp.now() },
  { id: "english-10", name: "English", code: "ENG", grade: "10", status: "active", createdAt: Timestamp.now() },
];

export function useSubjectsQuery() {
  return useQuery<Subject[]>({
    queryKey: ["subjects"],
    queryFn: async () => {
      try {
        const data = await queryDocuments<Subject>(COLLECTIONS.SUBJECTS);
        return data.length > 0 ? data : MOCK_SUBJECTS;
      } catch {
        return MOCK_SUBJECTS;
      }
    },
  });
}

export function useCreateSubject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: { name: string; code: string; grade: string; description?: string }) => {
      const id = generateId();
      await setDocument(COLLECTIONS.SUBJECTS, id, { ...data, id, status: "active", createdAt: Timestamp.now() });
      return id;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["subjects"] }),
  });
}

export function useCreateTopic() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: { subjectId: string; chapterId: string; name: string; order: number }) => {
      const id = generateId();
      await setDocument(COLLECTIONS.TOPICS, id, { ...data, id, createdAt: Timestamp.now() });
      return id;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["topics"] }),
  });
}

export function useDeleteSubject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteDocument(COLLECTIONS.SUBJECTS, id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["subjects"] }),
  });
}