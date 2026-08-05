import { Suspense } from "react";
import { JEEExamPortalPage } from "@/components/exam/jee-exam-portal";
import { Loader2 } from "lucide-react";

export function generateStaticParams() {
  return [
    { id: "exam-grade-6-science-001" },
    { id: "sample" },
    { id: "default" },
  ];
}

export default function ExamPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center min-h-screen bg-champagne">
        <Loader2 className="h-10 w-10 text-indigo-600 animate-spin" />
      </div>
    }>
      <JEEExamPortalPage />
    </Suspense>
  );
}
