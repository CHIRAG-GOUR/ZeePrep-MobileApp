"use client";

import { use } from "react";
import { TestInterface } from "@/components/student/test-interface";

export default function TestSessionPage({ params }: { params: Promise<{ assessmentId: string }> }) {
  const { assessmentId } = use(params);
  return (
    <div>
      <TestInterface assessmentId={assessmentId} />
    </div>
  );
}