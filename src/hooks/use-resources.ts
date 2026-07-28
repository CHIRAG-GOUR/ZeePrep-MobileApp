"use client";

import { useQuery } from "@tanstack/react-query";
import { queryDocuments, COLLECTIONS, where, orderBy } from "@/lib/firestore";
import type { Subject, Topic, Resource } from "@/types";

const MOCK_SUBJECTS: Subject[] = [
  { subjectId: "math-10", name: "Mathematics", grade: "10", topicIds: ["algebra", "geometry", "calculus"] },
  { subjectId: "physics-10", name: "Physics", grade: "10", topicIds: ["mechanics", "optics", "waves"] },
  { subjectId: "chemistry-10", name: "Chemistry", grade: "10", topicIds: ["organic-chem", "inorganic", "physical-chem"] },
  { subjectId: "biology-10", name: "Biology", grade: "10", topicIds: ["ecology", "genetics", "anatomy"] },
  { subjectId: "english-10", name: "English", grade: "10", topicIds: ["grammar", "literature", "writing"] },
];

const MOCK_TOPICS: Topic[] = [
  { topicId: "algebra", name: "Algebra", subjectId: "math-10", resourceIds: [] },
  { topicId: "geometry", name: "Geometry", subjectId: "math-10", resourceIds: [] },
  { topicId: "calculus", name: "Calculus", subjectId: "math-10", resourceIds: [] },
  { topicId: "mechanics", name: "Mechanics", subjectId: "physics-10", resourceIds: [] },
  { topicId: "optics", name: "Optics", subjectId: "physics-10", resourceIds: [] },
  { topicId: "organic-chem", name: "Organic Chemistry", subjectId: "chemistry-10", resourceIds: [] },
  { topicId: "ecology", name: "Ecology", subjectId: "biology-10", resourceIds: [] },
  { topicId: "genetics", name: "Genetics", subjectId: "biology-10", resourceIds: [] },
  { topicId: "grammar", name: "Grammar", subjectId: "english-10", resourceIds: [] },
  { topicId: "literature", name: "Literature", subjectId: "english-10", resourceIds: [] },
];

export function useSubjectsList(grade?: string) {
  return useQuery<Subject[]>({
    queryKey: ["subjects", grade],
    queryFn: async () => {
      try {
        const constraints = grade ? [where("grade", "==", grade)] : [];
        const data = await queryDocuments<Subject>(COLLECTIONS.SUBJECTS, constraints);
        return data.length > 0 ? data : MOCK_SUBJECTS;
      } catch (e) { console.error("Error fetching subjects:", e); return MOCK_SUBJECTS; }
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
      } catch (e) { console.error("Error fetching topics:", e); return MOCK_TOPICS.filter((t) => t.subjectId === subjectId); }
    },
    enabled: !!subjectId,
  });
}

export function useResourcesList(topicId?: string) {
  return useQuery<Resource[]>({
    queryKey: ["resources", topicId],
    queryFn: async () => {
      if (!topicId) return [];
      try {
        return await queryDocuments<Resource>(COLLECTIONS.RESOURCES, [where("topicId", "==", topicId)]);
      } catch (e) { console.error("Error fetching resources:", e); return []; }
    },
    enabled: !!topicId,
  });
}