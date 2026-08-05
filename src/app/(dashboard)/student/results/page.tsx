"use client";

import { Suspense } from "react";
import { StudentResultDetailPage } from "@/components/student/student-result-detail";
import { Loader2 } from "lucide-react";

export default function StudentResultsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-12 text-center text-slate-500 font-mono text-xs flex items-center justify-center gap-2">
          <Loader2 className="h-5 w-5 text-indigo-600 animate-spin" />
          Loading Performance Report...
        </div>
      }
    >
      <StudentResultDetailPage />
    </Suspense>
  );
}
