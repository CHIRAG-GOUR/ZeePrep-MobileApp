"use client";

import { useState, useCallback } from "react";
import { parseExcelFile } from "@/lib/excel-parser";
import { useBulkCreateQuestions } from "./use-questions";
import type { UploadValidationResult } from "@/types";

export function useBulkUpload() {
  const [validationResult, setValidationResult] = useState<UploadValidationResult | null>(null);
  const [isValidating, setIsValidating] = useState(false);
  const bulkCreate = useBulkCreateQuestions();

  const validateFile = useCallback(async (file: File) => {
    setIsValidating(true);
    try {
      const result = await parseExcelFile(file);
      setValidationResult(result);
    } catch (err) {
      setValidationResult({
        valid: [],
        errors: [{ row: 0, column: "file", message: String(err), severity: "error" }],
        warnings: [],
        totalRows: 0,
        validCount: 0,
        errorCount: 1,
        warningCount: 0,
      });
    } finally {
      setIsValidating(false);
    }
  }, []);

  const uploadValidated = useCallback(async () => {
    if (!validationResult?.valid.length) return 0;
    const count = await bulkCreate.mutateAsync(validationResult.valid);
    setValidationResult(null);
    return count;
  }, [validationResult, bulkCreate]);

  return {
    validateFile,
    uploadValidated,
    validationResult,
    isValidating,
    isUploading: bulkCreate.isPending,
    reset: () => setValidationResult(null),
  };
}