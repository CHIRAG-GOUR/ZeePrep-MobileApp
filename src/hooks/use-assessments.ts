"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { queryDocuments, setDocument, COLLECTIONS } from "@/lib/firestore";
import type { Exam } from "@/types";
import { generateId } from "@/lib/utils";

import { GRADE_6_SCIENCE_EXAM } from "@/lib/seed-data";

export function useAssessments() {
  return useQuery<Exam[]>({
    queryKey: ["exams"],
    queryFn: async () => {
      try {
        const docs = await queryDocuments<Exam>(COLLECTIONS.EXAMS);
        return docs.length > 0 ? docs : [GRADE_6_SCIENCE_EXAM];
      } catch {
        return [GRADE_6_SCIENCE_EXAM];
      }
    },
  });
}

export function useCreateAssessment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: Partial<Exam>) => {
      const id = generateId();
      await setDocument(COLLECTIONS.EXAMS, id, { ...data, id });
      return id;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["exams"] }),
  });
}