"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { queryDocuments, setDocument, COLLECTIONS } from "@/lib/firestore";
import type { ClassGroup } from "@/types";
import { generateId } from "@/lib/utils";
import { Timestamp } from "firebase/firestore";

export interface Cohort {
  cohortId: string;
  grade: string;
  section: string;
  teacherIds: string[];
  studentCount: number;
  subjectIds: string[];
}

const MOCK_COHORTS: Cohort[] = [
  { cohortId: "c1", grade: "10", section: "A", teacherIds: ["t1"], studentCount: 35, subjectIds: ["math-10", "physics-10"] },
  { cohortId: "c2", grade: "10", section: "B", teacherIds: ["t1"], studentCount: 32, subjectIds: ["math-10", "chemistry-10"] },
  { cohortId: "c3", grade: "9", section: "A", teacherIds: ["t2"], studentCount: 38, subjectIds: ["math-10", "biology-10"] },
];

export function useCohorts() {
  return useQuery<Cohort[]>({
    queryKey: ["cohorts"],
    queryFn: async () => {
      try {
        const data = await queryDocuments<ClassGroup>(COLLECTIONS.CLASSES);
        if (data.length > 0) {
          return data.map((cls) => ({
            cohortId: cls.id,
            grade: cls.grade,
            section: cls.section,
            teacherIds: cls.teacherIds || [],
            studentCount: cls.studentIds?.length || 0,
            subjectIds: cls.subjectIds || [],
          }));
        }
        return MOCK_COHORTS;
      } catch {
        return MOCK_COHORTS;
      }
    },
  });
}

export function useCreateCohort() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (cohort: Omit<Cohort, "cohortId">) => {
      const id = generateId();
      await setDocument(COLLECTIONS.CLASSES, id, {
        id,
        name: `Grade ${cohort.grade} - ${cohort.section}`,
        grade: cohort.grade,
        section: cohort.section,
        teacherIds: cohort.teacherIds,
        studentIds: [],
        subjectIds: cohort.subjectIds,
        createdAt: Timestamp.now(),
      });
      return id;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["cohorts"] }),
  });
}