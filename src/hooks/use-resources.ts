"use client";

import { useQuery } from "@tanstack/react-query";
import { queryDocuments, COLLECTIONS, where } from "@/lib/firestore";
import type { Subject, Topic } from "@/types";
import type { StudyResource } from "@/services/resource.service";
import { Timestamp } from "firebase/firestore";

const MOCK_SUBJECTS: Subject[] = [
  { id: "math-10", name: "Mathematics", code: "MATH", grade: "10", status: "active", createdAt: Timestamp.now() },
  { id: "physics-10", name: "Physics", code: "PHYS", grade: "10", status: "active", createdAt: Timestamp.now() },
  { id: "chemistry-10", name: "Chemistry", code: "CHEM", grade: "10", status: "active", createdAt: Timestamp.now() },
  { id: "biology-10", name: "Biology", code: "BIOL", grade: "10", status: "active", createdAt: Timestamp.now() },
];

const MOCK_TOPICS: Topic[] = [
  { id: "algebra", chapterId: "ch-1", subjectId: "math-10", name: "Algebra", order: 1, createdAt: Timestamp.now() },
  { id: "geometry", chapterId: "ch-2", subjectId: "math-10", name: "Geometry", order: 2, createdAt: Timestamp.now() },
  { id: "mechanics", chapterId: "ch-1", subjectId: "physics-10", name: "Mechanics", order: 1, createdAt: Timestamp.now() },
  { id: "optics", chapterId: "ch-2", subjectId: "physics-10", name: "Optics", order: 2, createdAt: Timestamp.now() },
];

export function useSubjectsList(grade?: string) {
  return useQuery<Subject[]>({
    queryKey: ["subjects", grade],
    queryFn: async () => {
      try {
        const constraints = grade ? [where("grade", "==", grade)] : [];
        const data = await queryDocuments<Subject>(COLLECTIONS.SUBJECTS, constraints);
        return data.length > 0 ? data : MOCK_SUBJECTS;
      } catch {
        return MOCK_SUBJECTS;
      }
    },
  });
}

export function useTopicsList(subjectId?: string) {
  return useQuery<Topic[]>({
    queryKey: ["topics", subjectId],
    queryFn: async () => {
      try {
        if (!subjectId) return MOCK_TOPICS;
        const data = await queryDocuments<Topic>(COLLECTIONS.TOPICS, [where("subjectId", "==", subjectId)]);
        return data.length > 0 ? data : MOCK_TOPICS.filter((t) => t.subjectId === subjectId);
      } catch {
        return MOCK_TOPICS.filter((t) => t.subjectId === subjectId);
      }
    },
    enabled: !!subjectId,
  });
}

export function useResourcesList(topicId?: string) {
  return useQuery<StudyResource[]>({
    queryKey: ["resources", topicId],
    queryFn: async () => {
      if (!topicId) return [];
      try {
        return await queryDocuments<StudyResource>("resources", [where("topicId", "==", topicId)]);
      } catch {
        return [];
      }
    },
    enabled: !!topicId,
  });
}