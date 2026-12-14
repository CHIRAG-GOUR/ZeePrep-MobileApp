"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { queryDocuments, setDocument, COLLECTIONS, where, inMySchool, mySchoolId } from "@/lib/firestore";
import type { Exam } from "@/types";
import { generateId } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";



export function useAssessments() {
  const { user } = useAuthStore();
  const isTeacher = user?.role === "teacher" || user?.role === "admin";

  return useQuery<Exam[]>({
    queryKey: ["exams", user?.uid],
    queryFn: async () => {
      try {
        const constraints: any[] = [...inMySchool()];
        if (isTeacher && user?.uid) {
          constraints.push(where("createdBy", "==", user.uid));
        }
        const docs = await queryDocuments<Exam>(COLLECTIONS.EXAMS, constraints);
        return docs || [];
      } catch {
        return [];
      }
    },
  });
}

export function useCreateAssessment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: Partial<Exam>) => {
      const id = generateId();
      await setDocument(COLLECTIONS.EXAMS, id, { schoolId: mySchoolId(), ...data, id });
      return id;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["exams"] }),
  });
}