import * as XLSX from "xlsx";
import type { ExcelQuestionRow, UploadValidationResult, QuestionSection } from "@/types";

const REQUIRED_HEADERS = [
  "text", "optionA", "optionB", "optionC", "optionD",
  "correctOption", "explanation", "grade", "subjectId",
  "topicId", "difficulty", "section",
];

export function parseExcelFile(file: File): Promise<UploadValidationResult> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: "array" });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const jsonData = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);

        const result = validateRows(jsonData);
        resolve(result);
      } catch (error) {
        reject(new Error("Failed to parse file. Ensure it is a valid Excel/CSV file."));
      }
    };
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsArrayBuffer(file);
  });
}

function validateRows(rows: Record<string, unknown>[]): UploadValidationResult {
  const valid: ExcelQuestionRow[] = [];
  const errors: { row: number; message: string }[] = [];

  rows.forEach((row, index) => {
    const rowNum = index + 2; // Excel rows start at 1, header is row 1
    const missing = REQUIRED_HEADERS.filter((h) => !row[h] && row[h] !== 0);

    if (missing.length > 0) {
      errors.push({ row: rowNum, message: `Missing fields: ${missing.join(", ")}` });
      return;
    }

    const difficulty = Number(row.difficulty);
    if (isNaN(difficulty) || difficulty < -3 || difficulty > 3) {
      errors.push({ row: rowNum, message: "Difficulty must be between -3 and 3" });
      return;
    }

    const correctOpt = String(row.correctOption).toUpperCase();
    if (!["A", "B", "C", "D"].includes(correctOpt)) {
      errors.push({ row: rowNum, message: "correctOption must be A, B, C, or D" });
      return;
    }

    const section = String(row.section).toUpperCase();
    if (!["A", "B", "C"].includes(section)) {
      errors.push({ row: rowNum, message: "section must be A, B, or C" });
      return;
    }

    valid.push({
      text: String(row.text),
      optionA: String(row.optionA),
      optionB: String(row.optionB),
      optionC: String(row.optionC),
      optionD: String(row.optionD),
      correctOption: correctOpt,
      explanation: String(row.explanation),
      grade: String(row.grade),
      subjectId: String(row.subjectId),
      topicId: String(row.topicId),
      difficulty,
      section: section as QuestionSection,
    });
  });

  return { valid, errors, totalRows: rows.length };
}

export function generateTemplate(): Blob {
  const headers = REQUIRED_HEADERS;
  const sampleRow = {
    text: "What is 2+2?",
    optionA: "3",
    optionB: "4",
    optionC: "5",
    optionD: "6",
    correctOption: "B",
    explanation: "Basic addition: 2+2=4",
    grade: "6",
    subjectId: "math-6",
    topicId: "arithmetic",
    difficulty: 0,
    section: "A",
  };

  const ws = XLSX.utils.json_to_sheet([sampleRow], { header: headers });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Questions");
  const buffer = XLSX.write(wb, { bookType: "xlsx", type: "array" });
  return new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}