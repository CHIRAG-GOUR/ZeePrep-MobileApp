/**
 * Authoritative Answer Evaluator & Canonical Option Normalizer.
 *
 * This module is the single place where a student's response is compared against a
 * question's correct answer. It is shared by the mobile app, the web app and the
 * Cloud Functions bundle (functions/shared), so every platform scores identically.
 *
 * Resolution order for a raw answer value (string) against the question's options:
 *   1. Exact match against an option's own `id` (e.g. "opt_q_ai_17_2").
 *   2. Exact match against an option's text (case-insensitive). This runs before any
 *      letter/index interpretation so numeric or single-letter option texts
 *      (e.g. options ["2", "4", "6", "8"]) are never misread as indices.
 *   3. Internal ID patterns when options carry no ids:
 *        opt_a / opt_q_b       -> letter index
 *        opt_<anything>_<N>    -> 1-based N (all ZeePrep generators emit 1-based ids)
 *   4. Single letter "A".."H".
 *   5. "Option A" / "Option 1" (1-based number).
 *   6. Numeric string "0".."7" as a 0-based index (legacy mobile behaviour).
 *   7. Text match after stripping an "A. " / "B) " prefix.
 *   8. Substring match, only when exactly one option matches (never guesses).
 * A JavaScript `number` is treated as a 0-based index when it is in range.
 */

export interface CanonicalOption {
  index: number; // 0, 1, 2, 3
  letter: string; // "A", "B", "C", "D"
  label: string; // "Option A", "Option B"
  id: string; // "opt_q_a", "opt_1", etc.
  text: string; // "Irreversible change"
  cleanText: string; // "irreversible change"
}

const LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H"];
const LOWER_LETTERS = LETTERS.map((l) => l.toLowerCase());
const INTERNAL_ID_RE = /^opt_[a-z0-9_]+$/i;

function isBlank(value: unknown): boolean {
  if (value === undefined || value === null) return true;
  if (Array.isArray(value)) return value.length === 0 || value.every(isBlank);
  if (typeof value === "object") return false;
  return String(value).trim() === "";
}

export function extractCanonicalOptions(rawOptions: any[]): CanonicalOption[] {
  if (!Array.isArray(rawOptions)) return [];

  return rawOptions.map((opt, idx) => {
    const letter = LETTERS[idx] || String.fromCharCode(65 + idx);
    let text = "";
    let optId = "";

    if (opt === null || opt === undefined) {
      text = "";
    } else if (typeof opt === "string" || typeof opt === "number") {
      text = String(opt).trim();
    } else if (typeof opt === "object") {
      optId = String(opt.id ?? opt.opt_id ?? opt.key ?? "").trim();
      const candidates = [opt.text, opt.value, opt.label, opt.optionText, opt.option];
      const readable = candidates.find(
        (c) => c !== undefined && c !== null && String(c).trim() !== "" && !INTERNAL_ID_RE.test(String(c).trim())
      );
      const anyText = candidates.find((c) => c !== undefined && c !== null && String(c).trim() !== "");
      text = String(readable ?? anyText ?? "").trim();
      if (!optId && opt.value !== undefined && INTERNAL_ID_RE.test(String(opt.value))) {
        optId = String(opt.value).trim();
      }
    }

    // Strip a leading "A. ", "B) ", "C: " display prefix.
    const cleanDisplay = text.replace(/^[A-H][.):]\s+/i, "").trim();
    const finalText = cleanDisplay || text;

    return {
      index: idx,
      letter,
      label: `Option ${letter}`,
      id: optId,
      text: finalText,
      cleanText: finalText.toLowerCase().trim(),
    };
  });
}

function resolveFromString(strVal: string, canonicalOptions: CanonicalOption[]): number {
  const count = canonicalOptions.length;
  const cleanVal = strVal.trim().toLowerCase();
  if (!cleanVal) return -1;

  // 1. Option id
  const byId = canonicalOptions.find((o) => o.id && o.id.toLowerCase() === cleanVal);
  if (byId) return byId.index;

  // 2. Exact option text
  const byText = canonicalOptions.find((o) => o.cleanText !== "" && o.cleanText === cleanVal);
  if (byText) return byText.index;

  // 3. Internal id patterns (options without ids)
  const letterId = cleanVal.match(/^opt_(?:q_)?([a-h])$/i) || cleanVal.match(/^opt_(?:q_)?([a-h])_[a-z]+$/i);
  if (letterId) {
    const idx = LOWER_LETTERS.indexOf(letterId[1].toLowerCase());
    if (idx >= 0 && idx < count) return idx;
  }
  const trailingNum = cleanVal.match(/^opt_.*_(\d)$/i);
  if (trailingNum) {
    const idx = parseInt(trailingNum[1], 10) - 1; // generators emit 1-based ids
    if (idx >= 0 && idx < count) return idx;
  }

  // 4. Single letter
  if (cleanVal.length === 1 && LOWER_LETTERS.includes(cleanVal)) {
    const idx = LOWER_LETTERS.indexOf(cleanVal);
    if (idx < count) return idx;
  }

  // 5. "Option A" / "Option 1"
  const optionMatch = cleanVal.match(/^option\s*([a-h1-8])$/i);
  if (optionMatch) {
    const ch = optionMatch[1].toLowerCase();
    const idx = /\d/.test(ch) ? Number(ch) - 1 : LOWER_LETTERS.indexOf(ch);
    if (idx >= 0 && idx < count) return idx;
  }

  // 6. Numeric string as 0-based index (legacy)
  if (/^\d+$/.test(cleanVal)) {
    const idx = Number(cleanVal);
    if (idx >= 0 && idx < count) return idx;
  }

  // 7. Prefix-stripped text ("B. Irreversible change")
  const stripped = cleanVal.replace(/^[a-h][.):]\s*/i, "").trim();
  if (stripped && stripped !== cleanVal) {
    const byStripped = canonicalOptions.find((o) => o.cleanText === stripped);
    if (byStripped) return byStripped.index;
  }

  // 8. Unique substring match
  if (stripped.length > 2) {
    const matches = canonicalOptions.filter(
      (o) => o.cleanText.length > 2 && (o.cleanText.includes(stripped) || stripped.includes(o.cleanText))
    );
    if (matches.length === 1) return matches[0].index;
  }

  return -1;
}

/**
 * Maps any answer representation (text, 0-based index, letter A-H, label "Option A",
 * object, internal ID "opt_q_a") to its 0-based option index. Returns -1 if unmapped.
 */
export function resolveOptionIndex(ans: any, canonicalOptions: CanonicalOption[]): number {
  if (ans === undefined || ans === null || ans === "") return -1;

  if (typeof ans === "object" && !Array.isArray(ans)) {
    if (typeof ans.index === "number" && ans.index >= 0 && ans.index < canonicalOptions.length) {
      return ans.index;
    }
    for (const key of ["id", "text", "value", "label"]) {
      if (ans[key] !== undefined && ans[key] !== null && ans[key] !== "") {
        const idx = resolveOptionIndex(ans[key], canonicalOptions);
        if (idx !== -1) return idx;
      }
    }
    return -1;
  }

  if (typeof ans === "number") {
    if (Number.isInteger(ans) && ans >= 0 && ans < canonicalOptions.length) return ans;
    return resolveFromString(String(ans), canonicalOptions);
  }

  return resolveFromString(String(ans), canonicalOptions);
}

/**
 * Resolves ANY raw answer value into clean, human-readable option text for display
 * (e.g. "B. Irreversible change"). Never returns raw internal IDs like opt_q_a.
 */
export function resolveOptionText(ans: any, question: any, includePrefix: boolean = true): string {
  if (isBlank(ans)) return "";

  if (Array.isArray(ans)) {
    return ans
      .filter((a) => !isBlank(a))
      .map((a) => resolveOptionText(a, question, includePrefix))
      .join(", ");
  }

  const canonicalOpts = extractCanonicalOptions(question?.options || []);
  const idx = resolveOptionIndex(ans, canonicalOpts);

  if (idx >= 0 && idx < canonicalOpts.length) {
    const opt = canonicalOpts[idx];
    return includePrefix ? `${opt.letter}. ${opt.text}` : opt.text;
  }

  const strVal = typeof ans === "object" ? String(ans.text ?? ans.value ?? ans.label ?? "") : String(ans).trim();

  if (INTERNAL_ID_RE.test(strVal)) {
    const trailing = strVal.match(/_(\d)$/);
    if (trailing) {
      const letter = LETTERS[parseInt(trailing[1], 10) - 1];
      if (letter) return `Option ${letter}`;
    }
    const letterMatch = strVal.match(/^opt_(?:q_)?([a-h])(?:_|$)/i);
    if (letterMatch) return `Option ${letterMatch[1].toUpperCase()}`;
    return "Answer recorded";
  }

  if (!strVal || strVal === "[object Object]") return "Answer recorded";
  return strVal;
}

export interface EvaluationResult {
  isAnswered: boolean;
  isCorrect: boolean;
  studentOptionIndex: number;
  correctOptionIndex: number;
  canonicalStudentAnswer: string;
  canonicalCorrectAnswer: string;
}

function questionType(question: any): string {
  return String(question?.type ?? question?.questionType ?? "mcq").toLowerCase();
}

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string") return null;
  const cleaned = value.trim().replace(/,/g, "");
  if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(cleaned)) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function numericallyEqual(a: number, b: number): boolean {
  const tolerance = Math.max(1e-9, Math.abs(b) * 1e-6);
  return Math.abs(a - b) <= tolerance;
}

function looseTextEqual(studentAns: any, correct: any): boolean {
  const s = String(studentAns ?? "").trim().toLowerCase();
  const c = String(correct ?? "").trim().toLowerCase();
  if (!s || !c) return false;
  if (s === c) return true;
  const sn = toFiniteNumber(s);
  const cn = toFiniteNumber(c);
  return sn !== null && cn !== null && numericallyEqual(sn, cn);
}

/**
 * Authoritative evaluation of a single student response against a question.
 */
export function evaluateQuestionAnswer(studentAns: any, question: any): EvaluationResult {
  const isAnswered = !isBlank(studentAns);
  const canonicalOpts = extractCanonicalOptions(question?.options || []);
  const correctRaw = question?.correctAnswer ?? question?.correctOption ?? question?.answer;
  const type = questionType(question);

  let isCorrect = false;
  let studentIndex = -1;
  let correctIndex = -1;

  const hasCorrectAnswer = !isBlank(correctRaw);

  if (Array.isArray(correctRaw) || Array.isArray(studentAns)) {
    // Multi-select: every correct option selected and nothing else.
    const correctList = (Array.isArray(correctRaw) ? correctRaw : [correctRaw]).filter((v) => !isBlank(v));
    const studentList = (Array.isArray(studentAns) ? studentAns : [studentAns]).filter((v) => !isBlank(v));
    const correctSet = new Set(correctList.map((v) => resolveOptionIndex(v, canonicalOpts)));
    const studentSet = new Set(studentList.map((v) => resolveOptionIndex(v, canonicalOpts)));
    correctIndex = correctSet.size === 1 ? [...correctSet][0] : -1;
    studentIndex = studentSet.size === 1 ? [...studentSet][0] : -1;
    if (isAnswered && hasCorrectAnswer && !correctSet.has(-1) && !studentSet.has(-1)) {
      isCorrect = correctSet.size === studentSet.size && [...correctSet].every((i) => studentSet.has(i));
    } else if (isAnswered && hasCorrectAnswer) {
      const norm = (list: any[]) => list.map((v) => String(v).trim().toLowerCase()).sort().join("|");
      isCorrect = norm(studentList) === norm(correctList);
    }
  } else if (type === "numerical" || canonicalOpts.length === 0) {
    isCorrect = isAnswered && hasCorrectAnswer && looseTextEqual(studentAns, correctRaw);
  } else {
    correctIndex = hasCorrectAnswer ? resolveOptionIndex(correctRaw, canonicalOpts) : -1;
    studentIndex = isAnswered ? resolveOptionIndex(studentAns, canonicalOpts) : -1;

    if (isAnswered && hasCorrectAnswer) {
      if (studentIndex !== -1 && correctIndex !== -1) {
        isCorrect = studentIndex === correctIndex;
      } else {
        isCorrect = looseTextEqual(studentAns, correctRaw);
      }
    }
  }

  return {
    isAnswered,
    isCorrect,
    studentOptionIndex: studentIndex,
    correctOptionIndex: correctIndex,
    canonicalStudentAnswer: isAnswered ? resolveOptionText(studentAns, question, true) : "",
    canonicalCorrectAnswer: hasCorrectAnswer ? resolveOptionText(correctRaw, question, true) : "",
  };
}
