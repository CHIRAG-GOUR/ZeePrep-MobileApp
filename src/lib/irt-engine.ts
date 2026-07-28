import type { Question, TestAnswer } from "@/types";

/**
 * Item Response Theory (IRT) 2-Parameter Logistic Model
 *
 * P(theta) = 1 / (1 + e^(-a * (theta - b)))
 *
 * Where:
 *   theta = student ability parameter
 *   a = discrimination parameter (fixed at 1.0 for simplicity)
 *   b = item difficulty parameter
 */

const DISCRIMINATION = 1.0; // 'a' parameter
const THETA_MIN = -3.0;
const THETA_MAX = 3.0;
const THETA_STEP = 0.1;
const INITIAL_THETA = 0.0;

/** Calculate probability of correct response given ability and difficulty */
export function probability(theta: number, difficulty: number): number {
  const exponent = -DISCRIMINATION * (theta - difficulty);
  return 1 / (1 + Math.exp(exponent));
}

/** Information function for an item at a given ability level */
export function itemInformation(theta: number, difficulty: number): number {
  const p = probability(theta, difficulty);
  return DISCRIMINATION * DISCRIMINATION * p * (1 - p);
}

/** Maximum Likelihood Estimation of theta given responses */
export function estimateTheta(
  responses: { difficulty: number; correct: boolean }[]
): number {
  if (responses.length === 0) return INITIAL_THETA;

  let theta = INITIAL_THETA;
  const MAX_ITERATIONS = 50;
  const CONVERGENCE = 0.001;

  for (let iter = 0; iter < MAX_ITERATIONS; iter++) {
    let numerator = 0;
    let denominator = 0;

    for (const { difficulty, correct } of responses) {
      const p = probability(theta, difficulty);
      const u = correct ? 1 : 0;
      numerator += DISCRIMINATION * (u - p);
      denominator += DISCRIMINATION * DISCRIMINATION * p * (1 - p);
    }

    if (denominator === 0) break;

    const delta = numerator / denominator;
    theta += delta;

    // Clamp theta to valid range
    theta = Math.max(THETA_MIN, Math.min(THETA_MAX, theta));

    if (Math.abs(delta) < CONVERGENCE) break;
  }

  return theta;
}

/** Select the next best item based on maximum information */
export function selectNextItem(
  currentTheta: number,
  availableQuestions: Question[],
  answeredIds: Set<string>
): Question | null {
  const unanswered = availableQuestions.filter(
    (q) => !answeredIds.has(q.questionId)
  );

  if (unanswered.length === 0) return null;

  let bestQuestion = unanswered[0];
  let maxInfo = -Infinity;

  for (const question of unanswered) {
    const info = itemInformation(currentTheta, question.metadata.difficulty);
    if (info > maxInfo) {
      maxInfo = info;
      bestQuestion = question;
    }
  }

  return bestQuestion;
}

/** Convert theta to a 0-100 score scale */
export function thetaToScore(theta: number): number {
  const normalized = (theta - THETA_MIN) / (THETA_MAX - THETA_MIN);
  return Math.round(normalized * 100);
}

/** Calculate standard error of theta estimate */
export function standardError(
  theta: number,
  responses: { difficulty: number; correct: boolean }[]
): number {
  let totalInfo = 0;
  for (const { difficulty } of responses) {
    totalInfo += itemInformation(theta, difficulty);
  }
  return totalInfo > 0 ? 1 / Math.sqrt(totalInfo) : 1;
}

/** Build response array from answers and questions */
export function buildResponses(
  answers: TestAnswer[],
  questions: Question[]
): { difficulty: number; correct: boolean }[] {
  return answers.map((answer) => {
    const question = questions.find((q) => q.questionId === answer.questionId);
    return {
      difficulty: question?.metadata.difficulty ?? 0,
      correct: answer.isCorrect,
    };
  });
}

export { INITIAL_THETA, THETA_MIN, THETA_MAX };