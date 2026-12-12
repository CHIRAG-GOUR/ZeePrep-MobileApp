import { writeBatch, collection, doc, Timestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { COLLECTIONS } from "@/lib/firestore";
import type { Question } from "@/types";
import { callGemini } from "@/lib/gemini";

export interface AIQuestionGenParams {
  board?: string;
  grade: string;
  stream?: string;
  subjectId: string;
  topic: string;
  count: number;
  difficulty?: "easy" | "medium" | "hard" | "1" | "2" | "3";
  bloomsLevel?: string;
  teacherUid: string;
}

export interface ValidationReport {
  isValid: boolean;
  issues: string[];
}

/**
 * Validates generated question quality.
 */
export function validateQuestionQuality(q: Question): ValidationReport {
  const issues: string[] = [];

  if (!q.questionText || q.questionText.trim().length < 5) {
    issues.push("Question text is too short or empty");
  }

  if (!q.options || q.options.length < 2) {
    issues.push("Question must have at least 2 options");
  } else {
    const texts = q.options.map((o) => o.text.trim().toLowerCase());
    const uniqueTexts = new Set(texts);
    if (uniqueTexts.size < texts.length) {
      issues.push("Question contains duplicate option choices");
    }
    if (texts.some((t) => t === "")) {
      issues.push("Question contains empty option choices");
    }
  }

  if (!q.correctAnswer) {
    issues.push("Missing correct answer selection");
  } else if (Array.isArray(q.correctAnswer)) {
    if (q.correctAnswer.length === 0) issues.push("No correct answer selected");
  } else {
    const validOptIds = q.options.map((o) => o.id);
    if (!validOptIds.includes(q.correctAnswer)) {
      issues.push("Correct answer key does not match any valid option ID");
    }
  }

  return {
    isValid: issues.length === 0,
    issues,
  };
}

/**
 * Clean up raw topic input strings (strip bracket tags and split multiple topics).
 */
function parseTopics(rawTopic: string): string[] {
  const list = (rawTopic || "")
    .replace(/[[\]]/g, "")
    .split(/[,;\n]/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0);
  return list.length > 0 ? list : ["General Concepts"];
}

/**
 * Clean question text by stripping accidental leading bracket tags or repetitive prefixes.
 */
function cleanQuestionText(text: string): string {
  let cleaned = (text || "").trim();
  // Strip leading [Topic Name]
  cleaned = cleaned.replace(/^\[[^\]]+\]\s*/, "");
  return cleaned;
}

/**
 * AI Question Bank Generator Engine with AI Engine API support.
 * Returns draft questions for Teacher Manual Review (Does NOT auto-save immediately to Firestore).
 */
export async function generateAIQuestions(params: AIQuestionGenParams): Promise<Question[]> {
  const {
    board = "CBSE",
    grade,
    stream = "Science",
    subjectId,
    topic,
    count = 5,
    difficulty = "medium",
    bloomsLevel = "Understanding",
    teacherUid,
  } = params;

  const numericDifficulty =
    difficulty === "3" || difficulty === "hard"
      ? 3
      : difficulty === "2" || difficulty === "medium"
      ? 2
      : 1;

  const cleanTopicList = parseTopics(topic);
  const primaryTopic = cleanTopicList.join(", ");

  console.log(
    `[AIQuestionGen] Generating ${count} questions for ${board} Class ${grade} ${subjectId} - Topics: "${primaryTopic}" (Level ${numericDifficulty})`
  );

  // No offline fallback: template filler marked "correct" is worse than a clear error.
  const text = await callGemini(
    `You are an expert ${board} question setter. Write ${count} original multiple-choice questions for Class ${grade} ${stream} ${subjectId} on: ${primaryTopic}.
Difficulty level ${numericDifficulty} of 3 (1 = recall, 2 = application, 3 = multi-step / HOTS). Bloom's level: ${bloomsLevel}.
Each question has exactly 4 options and one correct answer.
Write maths as plain readable text with Unicode symbols (x², √2, π, ≤, ∪, ∩, ⊂, θ, ½), never LaTeX or $ signs: the app does not render LaTeX.
Return JSON: {"questions":[{"questionText":"","options":["","","",""],"answerIndex":0,"explanation":"","conceptsCovered":[""],"commonMistakes":[""]}]}`,
    { taskType: "question_generation", json: true }
  );
  if (!text) throw new Error("AI is unavailable right now. Please try again in a minute.");
  const data = JSON.parse(text);
  const rawQs: any[] = data?.questions || (Array.isArray(data) ? data : []);
  if (rawQs.length === 0) throw new Error("AI returned no questions. Please try again.");

  const questions = rawQs.map((q: any, i: number) => {
    const qId = `q_ai_${Date.now()}_${i + 1}`;
    const qText = cleanQuestionText(q.questionText || q.question || `Question on ${primaryTopic}`);
    const rawOpts = q.options || ["Option A", "Option B", "Option C", "Option D"];
    const answerIdx = typeof q.answerIndex === "number" && q.answerIndex >= 0 && q.answerIndex < rawOpts.length ? q.answerIndex : 0;

    return {
      id: qId,
      board,
      grade,
      section: "Section A",
      subjectId,
      chapterId: `ch_${cleanTopicList[0].toLowerCase().replace(/[^a-z0-9]/g, "_")}`,
      topicId: cleanTopicList[i % cleanTopicList.length],
      questionText: qText,
      questionType: "mcq",
      options: rawOpts.map((opt: any, idx: number) => ({
        id: `opt_${qId}_${idx + 1}`,
        text: typeof opt === "string" ? opt : opt.text || `Option ${idx + 1}`,
      })),
      correctAnswer: `opt_${qId}_${answerIdx + 1}`,
      marks: numericDifficulty === 3 ? 4 : numericDifficulty === 2 ? 3 : 2,
      negativeMarks: 1,
      explanation: q.explanation || "",
      difficulty: numericDifficulty,
      bloomsTaxonomy: (q.bloomsLevel || bloomsLevel) as any,
      conceptsCovered: q.conceptsCovered || [cleanTopicList[i % cleanTopicList.length]],
      skillsTested: q.skillsTested || [],
      estimatedSolvingTimeSecs: numericDifficulty === 3 ? 120 : numericDifficulty === 2 ? 90 : 60,
      commonMistakes: q.commonMistakes || [],
      version: 1,
      isAiGenerated: true,
      status: "active",
      createdBy: teacherUid,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    } as Question;
  });

  return checkAnswers(questions);
}

/**
 * Second, independent AI pass: solves every question without seeing the key and marks
 * each one agreed / disagreed / unchecked, so the teacher knows which keys to verify.
 */
export async function checkAnswers(questions: Question[]): Promise<Question[]> {
  const list = questions
    .map((q, i) => `Q${i + 1}. ${q.questionText}\n${q.options.map((o, j) => `  ${j}) ${o.text}`).join("\n")}`)
    .join("\n\n");
  let solved: { answer?: unknown; working?: unknown }[] = [];
  try {
    const text = await callGemini(
      `Solve each multiple-choice question below independently and carefully. Options are numbered from 0.

${list}

Return JSON: {"answers":[{"answer":0,"working":"one or two sentences"}]} with exactly ${questions.length} entries, in question order.`,
      { taskType: "answer_check", json: true }
    );
    const data = text ? JSON.parse(text) : null;
    solved = (Array.isArray(data) ? data : data?.answers) || [];
  } catch {
    // leave every question "unchecked"; the teacher still reviews them
  }
  return questions.map((q, i) => {
    const given = q.options.findIndex((o) => o.id === q.correctAnswer);
    const s = solved[i];
    if (!s || typeof s.answer !== "number" || !q.options[s.answer]) return { ...q, answerCheck: "unchecked" as const };
    if (s.answer === given) return { ...q, answerCheck: "agreed" as const };
    return {
      ...q,
      answerCheck: "disagreed" as const,
      answerCheckNote: `Second check chose "${q.options[s.answer].text}"${typeof s.working === "string" ? `: ${s.working}` : ""}`,
    };
  });
}

/**
 * Saves ONLY the selected AI questions into Firestore Question Bank using Batched Writes.
 */
export async function saveSelectedAIQuestions(questionsToSave: Question[]): Promise<number> {
  if (!questionsToSave || questionsToSave.length === 0) return 0;

  const batch = writeBatch(db);

  for (const q of questionsToSave) {
    const docRef = doc(db, COLLECTIONS.QUESTIONS, q.id);
    batch.set(docRef, q);
  }

  await batch.commit();

  try {
    const { logAuditEvent } = await import("@/services/audit-log.service");
    logAuditEvent({
      userId: questionsToSave[0]?.createdBy || "teacher",
      userName: "Teacher",
      userRole: "teacher",
      action: "ai_question_generation_save",
      target: `AI Questions: ${questionsToSave.length} saved`,
      metadata: {
        count: questionsToSave.length,
        subjectId: questionsToSave[0]?.subjectId,
        grade: questionsToSave[0]?.grade,
      },
    });
  } catch {}

  return questionsToSave.length;
}
