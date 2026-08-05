"use client";

import { Suspense } from "react";
import { JEEExamPortalPage } from "@/components/exam/jee-exam-portal";
import { Loader2 } from "lucide-react";

export default function StudentExamPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 text-indigo-600 animate-spin" />
      </div>
    }>
      <JEEExamPortalPage />
    </Suspense>
  );
}
