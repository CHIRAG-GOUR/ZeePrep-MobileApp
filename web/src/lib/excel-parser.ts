import * as XLSX from "xlsx";
import type {
  ExcelQuestionRow,
  UploadValidationResult,
  UploadValidationError,
  DifficultyLevel,
  QuestionType,
} from "@/types";

const REQUIRED_HEADERS = [
  "questionText",
  "optionA",
  "optionB",
  "optionC",
  "optionD",
  "correctAnswer",
  "explanation",
  "subject",
  "chapter",
  "topic",
  "difficulty",
];

/**
 * Parses an Excel or CSV file. Supports:
 * 1. Single sheet with "difficulty" column (1, 2, or 3)
 * 2. Multi-tab workbook where tab names indicate difficulty (Level 1, Level 2, Level 3)
 */
export function parseExcelFile(file: File): Promise<UploadValidationResult> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: "array" });

        const allValid: ExcelQuestionRow[] = [];
        const allErrors: UploadValidationError[] = [];
        const allWarnings: UploadValidationError[] = [];
        let totalRows = 0;

        workbook.SheetNames.forEach((sheetName) => {
          const sheet = workbook.Sheets[sheetName];
          const jsonData = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);
          totalRows += jsonData.length;

          // Deduce default difficulty level from sheet name if applicable
          let tabDifficulty: DifficultyLevel | null = null;
          const lowerSheet = sheetName.toLowerCase();
          if (lowerSheet.includes("level 1") || lowerSheet.includes("easy") || lowerSheet.includes("level1")) {
            tabDifficulty = 1;
          } else if (lowerSheet.includes("level 2") || lowerSheet.includes("medium") || lowerSheet.includes("level2")) {
            tabDifficulty = 2;
          } else if (lowerSheet.includes("level 3") || lowerSheet.includes("hard") || lowerSheet.includes("level3")) {
            tabDifficulty = 3;
          }

          const { valid, errors, warnings } = validateRows(jsonData, sheetName, tabDifficulty);
          allValid.push(...valid);
          allErrors.push(...errors);
          allWarnings.push(...warnings);
        });

        resolve({
          valid: allValid,
          errors: allErrors,
          warnings: allWarnings,
          totalRows,
          validCount: allValid.length,
          errorCount: allErrors.length,
          warningCount: allWarnings.length,
        });
      } catch {
        reject(new Error("Failed to parse Excel file. Please ensure it is a valid .xlsx or .csv document."));
      }
    };
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsArrayBuffer(file);
  });
}

function validateRows(
  rows: Record<string, unknown>[],
  sheetName: string,
  tabDifficulty: DifficultyLevel | null
): { valid: ExcelQuestionRow[]; errors: UploadValidationError[]; warnings: UploadValidationError[] } {
  const valid: ExcelQuestionRow[] = [];
  const errors: UploadValidationError[] = [];
  const warnings: UploadValidationError[] = [];

  rows.forEach((row, index) => {
    const rowNum = index + 2; // Excel headers are on line 1

    // Flexible column key lookup (supports camelCase, snake_case, spaces)
    const getVal = (key: string): string => {
      const normalizedKey = key.toLowerCase().replace(/[^a-z0-9]/g, "");
      for (const [k, v] of Object.entries(row)) {
        if (k.toLowerCase().replace(/[^a-z0-9]/g, "") === normalizedKey) {
          return v !== undefined && v !== null ? String(v).trim() : "";
        }
      }
      return "";
    };

    const questionText = getVal("questionText") || getVal("text") || getVal("question");
    const optionA = getVal("optionA") || getVal("a");
    const optionB = getVal("optionB") || getVal("b");
    const optionC = getVal("optionC") || getVal("c");
    const optionD = getVal("optionD") || getVal("d");
    const correctAnswer = (getVal("correctAnswer") || getVal("correctOption") || getVal("answer")).toUpperCase();
    const explanation = getVal("explanation") || getVal("solution") || "";
    const subject = getVal("subject") || getVal("subjectName") || "General";
    const chapter = getVal("chapter") || getVal("chapterName") || "General";
    const topic = getVal("topic") || getVal("topicName") || "General";
    const diffRaw = getVal("difficulty") || getVal("level") || "";
    const marksRaw = getVal("marks") || getVal("score") || "4";
    const negMarksRaw = getVal("negativeMarks") || getVal("negativeMarking") || "1";

    // ─── Validations ─────────────────────────────────────────────────
    if (!questionText) {
      errors.push({ row: rowNum, column: "questionText", message: `Row ${rowNum} in [${sheetName}]: Question text is empty`, severity: "error" });
      return;
    }
    if (!optionA || !optionB || !optionC || !optionD) {
      errors.push({ row: rowNum, column: "options", message: `Row ${rowNum} in [${sheetName}]: Missing one or more options (A, B, C, D)`, severity: "error" });
      return;
    }
    if (!["A", "B", "C", "D"].includes(correctAnswer)) {
      errors.push({ row: rowNum, column: "correctAnswer", message: `Row ${rowNum} in [${sheetName}]: Correct answer must be A, B, C, or D (got: '${correctAnswer}')`, severity: "error" });
      return;
    }

    // Determine difficulty level (1, 2, or 3)
    let difficulty: DifficultyLevel = 1;
    const lowerDiff = diffRaw.toLowerCase().trim();
    if (lowerDiff.includes("easy") || lowerDiff === "1" || lowerDiff.includes("level 1") || lowerDiff.includes("level1")) {
      difficulty = 1;
    } else if (lowerDiff.includes("medium") || lowerDiff === "2" || lowerDiff.includes("level 2") || lowerDiff.includes("level2")) {
      difficulty = 2;
    } else if (lowerDiff.includes("hard") || lowerDiff === "3" || lowerDiff.includes("level 3") || lowerDiff.includes("level3")) {
      difficulty = 3;
    } else if (tabDifficulty) {
      difficulty = tabDifficulty;
    }

    valid.push({
      questionText,
      optionA,
      optionB,
      optionC,
      optionD,
      correctAnswer,
      explanation: explanation || "Refer to standard textbook solution.",
      subject,
      chapter,
      topic,
      difficulty,
      marks: parseFloat(marksRaw) || 4,
      negativeMarks: parseFloat(negMarksRaw) || 1,
      questionType: "mcq" as QuestionType,
    });
  });

  return { valid, errors, warnings };
}

/**
 * Generates an Excel template matching the 3-level question structure.
 */
export function generateTemplate(): Blob {
  const headers = [
    "questionText",
    "optionA",
    "optionB",
    "optionC",
    "optionD",
    "correctAnswer",
    "explanation",
    "subject",
    "chapter",
    "topic",
    "difficulty",
    "marks",
    "negativeMarks",
  ];

  const level1Sample = [
    {
      questionText: "What is the unit of electric current?",
      optionA: "Ampere", optionB: "Volt", optionC: "Ohm", optionD: "Watt",
      correctAnswer: "A",
      explanation: "Electric current is measured in Amperes (A).",
      subject: "Physics", chapter: "Electrostatics", topic: "Electric Current",
      difficulty: 1, marks: 4, negativeMarks: 1,
    },
  ];

  const level2Sample = [
    {
      questionText: "Calculate the equivalent resistance of two 6 ohm resistors connected in parallel.",
      optionA: "12 ohm", optionB: "3 ohm", optionC: "6 ohm", optionD: "1.5 ohm",
      correctAnswer: "B",
      explanation: "1/Req = 1/6 + 1/6 = 2/6 = 1/3 => Req = 3 ohms.",
      subject: "Physics", chapter: "Current Electricity", topic: "Resistors in Parallel",
      difficulty: 2, marks: 4, negativeMarks: 1,
    },
  ];

  const level3Sample = [
    {
      questionText: "A particle moves in a magnetic field B = 2i + 3j T with velocity v = 4i - 2j m/s. Find the magnetic force on unit charge.",
      optionA: "16k N", optionB: "-16k N", optionC: "8k N", optionD: "-8k N",
      correctAnswer: "B",
      explanation: "Force F = q(v × B) = 1 * ((4i - 2j) × (2i + 3j)) = (12k - (-4k)) = 16k N.",
      subject: "Physics", chapter: "Magnetic Effects of Current", topic: "Lorentz Force",
      difficulty: 3, marks: 4, negativeMarks: 1,
    },
  ];

  const wb = XLSX.utils.book_new();

  const ws1 = XLSX.utils.json_to_sheet(level1Sample, { header: headers });
  const ws2 = XLSX.utils.json_to_sheet(level2Sample, { header: headers });
  const ws3 = XLSX.utils.json_to_sheet(level3Sample, { header: headers });

  XLSX.utils.book_append_sheet(wb, ws1, "Level 1 (Easy)");
  XLSX.utils.book_append_sheet(wb, ws2, "Level 2 (Medium)");
  XLSX.utils.book_append_sheet(wb, ws3, "Level 3 (Hard)");

  const buffer = XLSX.write(wb, { bookType: "xlsx", type: "array" });
  return new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}