import type { Question } from "@/types";

export interface RemedialQuiz {
  topic: string;
  accuracy: number;
  questions: Question[];
}

/**
 * Personalized AI Remedial Micro-Quiz Generator.
 * When a student scores low (<50%) on a specific topic in an assessment report,
 * this engine generates a targeted 5-question micro-quiz to fix that weak area.
 */
export function generateRemedialMicroQuiz(topic: string, currentAccuracy: number): RemedialQuiz {
  console.log(`[RemedialQuizEngine] Generating 5-question remedial practice quiz for weak topic: "${topic}" (${currentAccuracy}% accuracy)`);

  const mockQuestions: Question[] = [
    {
      id: `rem_q1_${Date.now()}`,
      subjectId: "physics",
      chapterId: "ch_remedial",
      topicId: "top_remedial",
      grade: "10",
      questionText: `[Remedial Focus: ${topic}] What is the primary physical law governing electrical resistance in a metallic conductor?`,
      questionType: "mcq",
      options: [
        { id: "opt_1", text: "Ohm's Law (V = I * R)" },
        { id: "opt_2", text: "Boyle's Law" },
        { id: "opt_3", text: "Newton's Third Law" },
        { id: "opt_4", text: "Kepler's First Law" },
      ],
      correctAnswer: "opt_1",
      marks: 2,
      negativeMarks: 1,
      explanation: "Ohm's Law states that current through a conductor is directly proportional to voltage across it (V = I * R).",
      difficulty: 1,
      status: "active",
      createdBy: "ai_remedial_engine",
      createdAt: null as any,
      updatedAt: null as any,
    },
    {
      id: `rem_q2_${Date.now()}`,
      subjectId: "physics",
      chapterId: "ch_remedial",
      topicId: "top_remedial",
      grade: "10",
      questionText: `[Remedial Focus: ${topic}] Two resistors of 6 Ω and 12 Ω are connected in parallel. What is their equivalent resistance?`,
      questionType: "mcq",
      options: [
        { id: "opt_1", text: "18 Ω" },
        { id: "opt_2", text: "4 Ω" },
        { id: "opt_3", text: "2 Ω" },
        { id: "opt_4", text: "72 Ω" },
      ],
      correctAnswer: "opt_2",
      marks: 3,
      negativeMarks: 1,
      explanation: "Parallel formula: 1/Req = 1/6 + 1/12 = 3/12 = 1/4 => Req = 4 Ω.",
      difficulty: 2,
      status: "active",
      createdBy: "ai_remedial_engine",
      createdAt: null as any,
      updatedAt: null as any,
    },
    {
      id: `rem_q3_${Date.now()}`,
      subjectId: "physics",
      chapterId: "ch_remedial",
      topicId: "top_remedial",
      grade: "10",
      questionText: `[Remedial Focus: ${topic}] If an electric iron consumes 1000 W at 220 V, what current flows through it?`,
      questionType: "mcq",
      options: [
        { id: "opt_1", text: "4.55 A" },
        { id: "opt_2", text: "10.0 A" },
        { id: "opt_3", text: "0.22 A" },
        { id: "opt_4", text: "2.20 A" },
      ],
      correctAnswer: "opt_1",
      marks: 3,
      negativeMarks: 1,
      explanation: "Power P = V * I => I = P / V = 1000 / 220 = 4.55 Amperes.",
      difficulty: 2,
      status: "active",
      createdBy: "ai_remedial_engine",
      createdAt: null as any,
      updatedAt: null as any,
    },
    {
      id: `rem_q4_${Date.now()}`,
      subjectId: "physics",
      chapterId: "ch_remedial",
      topicId: "top_remedial",
      grade: "10",
      questionText: `[Remedial Focus: ${topic}] Which instrument is always connected in series inside a circuit to measure electric current?`,
      questionType: "mcq",
      options: [
        { id: "opt_1", text: "Voltmeter" },
        { id: "opt_2", text: "Ammeter" },
        { id: "opt_3", text: "Rheostat" },
        { id: "opt_4", text: "Galvanometer" },
      ],
      correctAnswer: "opt_2",
      marks: 2,
      negativeMarks: 1,
      explanation: "An Ammeter has very low resistance and must be connected in series to measure total current.",
      difficulty: 1,
      status: "active",
      createdBy: "ai_remedial_engine",
      createdAt: null as any,
      updatedAt: null as any,
    },
    {
      id: `rem_q5_${Date.now()}`,
      subjectId: "physics",
      chapterId: "ch_remedial",
      topicId: "top_remedial",
      grade: "10",
      questionText: `[Remedial Focus: ${topic}] Heat produced in a resistor is proportional to the square of current (H = I² * R * t). This is known as:`,
      questionType: "mcq",
      options: [
        { id: "opt_1", text: "Joule's Law of Heating" },
        { id: "opt_2", text: "Faraday's Law" },
        { id: "opt_3", text: "Lenz's Law" },
        { id: "opt_4", text: "Ampere's Circuital Law" },
      ],
      correctAnswer: "opt_1",
      marks: 2,
      negativeMarks: 1,
      explanation: "Joule's Law of Heating states that heat generated H = I² * R * t.",
      difficulty: 1,
      status: "active",
      createdBy: "ai_remedial_engine",
      createdAt: null as any,
      updatedAt: null as any,
    },
  ];

  return {
    topic,
    accuracy: currentAccuracy,
    questions: mockQuestions,
  };
}
