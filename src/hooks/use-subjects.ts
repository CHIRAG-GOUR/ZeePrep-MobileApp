"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { queryDocuments, setDocument, deleteDocument, COLLECTIONS } from "@/lib/firestore";
import type { Subject, Topic } from "@/types";
import { generateId } from "@/lib/utils";

const MOCK_SUBJECTS: Subject[] = [
  { subjectId: "math-10", name: "Mathematics", grade: "10", topicIds: ["algebra", "geometry", "trigonometry"] },
  { subjectId: "physics-10", name: "Physics", grade: "10", topicIds: ["mechanics", "optics", "waves"] },
  { subjectId: "chemistry-10", name: "Chemistry", grade: "10", topicIds: ["organic", "inorganic", "physical"] },
  { subjectId: "biology-10", name: "Biology", grade: "10", topicIds: ["botany", "zoology", "genetics"] },
  { subjectId: "english-10", name: "English", grade: "10", topicIds: ["grammar", "literature", "writing"] },
];

export function useSubjectsQuery() {
  return useQuery<Subject[]>({
    queryKey: ["subjects"],
    queryFn: async () => {
      try {
        const data = await queryDocuments<Subject>(COLLECTIONS.SUBJECTS);
        return data.length > 0 ? data : MOCK_SUBJECTS;
      } catch { return MOCK_SUBJECTS; }
    },
  });
}

export function useCreateSubject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: Omit<Subject, "subjectId" | "topicIds">) => {
      const id = generateId();
      await setDocument(COLLECTIONS.SUBJECTS, id, { ...data, subjectId: id, topicIds: [] });
      return id;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["subjects"] }),
  });
}

export function useCreateTopic() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: Omit<Topic, "topicId" | "resourceIds">) => {
      const id = generateId();
      await setDocument(COLLECTIONS.TOPICS, id, { ...data, topicId: id, resourceIds: [] });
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