"use client";

import { useQuery } from "@tanstack/react-query";
import { queryDocuments, COLLECTIONS } from "@/lib/firestore";
import type { ClassGroup } from "@/types";

export function useClasses() {
  return useQuery<ClassGroup[]>({
    queryKey: ["classes"],
    queryFn: async () => {
      try {
        return await queryDocuments<ClassGroup>(COLLECTIONS.CLASSES);
      } catch (error) {
        console.error("Error fetching classes:", error);
        return [];
      }
    },
  });
}
