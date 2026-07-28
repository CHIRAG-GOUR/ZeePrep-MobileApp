"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { queryDocuments, setDocument, COLLECTIONS } from "@/lib/firestore";
import type { Assessment } from "@/types";
import { generateId } from "@/lib/utils";

export function useAssessments() {
  return useQuery<Assessment[]>({
    queryKey: ["assessments"],
    queryFn: async () => {
      try {
        return await queryDocuments<Assessment>(COLLECTIONS.ASSESSMENTS);
      } catch { return []; }
    },
  });
}

export function useCreateAssessment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: Omit<Assessment, "assessmentId">) => {
      const id = generateId();
      await setDocument(COLLECTIONS.ASSESSMENTS, id, { ...data, assessmentId: id });
      return id;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["assessments"] }),
  });
}