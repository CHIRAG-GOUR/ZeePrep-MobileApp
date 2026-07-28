"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { queryDocuments, setDocument, deleteDocument, COLLECTIONS } from "@/lib/firestore";
import type { Cohort } from "@/types";
import { generateId } from "@/lib/utils";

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
        const data = await queryDocuments<Cohort>(COLLECTIONS.COHORTS);
        return data.length > 0 ? data : MOCK_COHORTS;
      } catch { return MOCK_COHORTS; }
    },
  });
}

export function useCreateCohort() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (cohort: Omit<Cohort, "cohortId">) => {
      const id = generateId();
      await setDocument(COLLECTIONS.COHORTS, id, { ...cohort, cohortId: id });
      return id;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["cohorts"] }),
  });
}