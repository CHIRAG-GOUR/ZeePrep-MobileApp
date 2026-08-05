"use client";

import { useState, useCallback } from "react";
import { parseExcelFile } from "@/lib/excel-parser";
import { useBulkCreateQuestions } from "./use-questions";
import { useAuthStore } from "@/stores/auth-store";
import { queryDocuments, COLLECTIONS, where } from "@/lib/firestore";
import { logAuditEvent } from "@/services/audit-log.service";
import type { UploadValidationResult, ExcelQuestionRow, Question } from "@/types";

export type UploadStep =
  | "idle"
  | "uploading"
  | "validating"
  | "analyzing"
  | "preview"
  | "saving"
  | "completed"
  | "failed";

export function useBulkUpload() {
  const [currentStep, setCurrentStep] = useState<UploadStep>("idle");
  const [progressPercent, setProgressPercent] = useState(0);
  const [validationResult, setValidationResult] = useState<UploadValidationResult | null>(null);
  const [duplicateCount, setDuplicateCount] = useState(0);
  const { user } = useAuthStore();
  const bulkCreate = useBulkCreateQuestions();

  const validateAndPrepare = useCallback(async (file: File, board: string, grade: string, subject: string) => {
    setCurrentStep("uploading");
    setProgressPercent(15);

    try {
      setCurrentStep("validating");
      setProgressPercent(35);
      const result = await parseExcelFile(file);

      setCurrentStep("analyzing");
      setProgressPercent(60);

      // Duplicate detection against existing Firestore questions
      const existingQuestions = await queryDocuments<Question>(COLLECTIONS.QUESTIONS, [
        where("subjectId", "==", subject),
      ]);

      const existingTexts = new Set(existingQuestions.map(q => q.questionText.toLowerCase().trim()));
      let dupes = 0;

      const validatedRows: ExcelQuestionRow[] = result.valid.map(row => {
        const isDupe = existingTexts.has(row.questionText.toLowerCase().trim());
        if (isDupe) dupes++;
        return {
          ...row,
          board: board || row.board || "CBSE",
          grade: grade || row.grade || "6",
          subject: subject || row.subject || "General",
        };
      });

      setDuplicateCount(dupes);

      setCurrentStep("preview");
      setProgressPercent(85);
      setValidationResult({
        ...result,
        valid: validatedRows,
        validCount: validatedRows.length,
      });

    } catch (err) {
      setCurrentStep("failed");
      setProgressPercent(0);
      setValidationResult({
        valid: [],
        errors: [{ row: 0, column: "file", message: String(err), severity: "error" }],
        warnings: [],
        totalRows: 0,
        validCount: 0,
        errorCount: 1,
        warningCount: 0,
      });
    }
  }, []);

  const confirmAndSave = useCallback(async (versionNotes?: string) => {
    if (!validationResult?.valid.length) return 0;

    setCurrentStep("saving");
    setProgressPercent(90);
    try {
      const { auth } = await import("@/lib/firebase");
      const activeTeacherUid = user?.uid || auth.currentUser?.uid || (user?.email ? `teacher-${user.email}` : "teacher-user");

      const count = await bulkCreate.mutateAsync({
        rows: validationResult.valid,
        teacherId: activeTeacherUid,
      });

      // Audit Log Event
      logAuditEvent({
        userId: user?.uid || "teacher",
        userName: user?.name || "Teacher",
        userRole: user?.role || "teacher",
        action: "question_bulk_upload",
        target: `Bulk Upload: ${count} Questions`,
        metadata: {
          count,
          versionNotes: versionNotes || "Standard Excel Bulk Import",
          duplicateDetected: duplicateCount,
        },
      });

      setCurrentStep("completed");
      setProgressPercent(100);
      return count;
    } catch (err) {
      setCurrentStep("failed");
      throw err;
    }
  }, [validationResult, bulkCreate, user, duplicateCount]);

  const reset = useCallback(() => {
    setCurrentStep("idle");
    setProgressPercent(0);
    setValidationResult(null);
    setDuplicateCount(0);
  }, []);

  return {
    validateAndPrepare,
    confirmAndSave,
    currentStep,
    progressPercent,
    validationResult,
    duplicateCount,
    isSaving: bulkCreate.isPending,
    reset,
  };
}