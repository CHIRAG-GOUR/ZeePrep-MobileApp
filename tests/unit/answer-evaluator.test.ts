import { describe, expect, it } from "vitest";
import {
  evaluateQuestionAnswer,
  extractCanonicalOptions,
  resolveOptionIndex,
  resolveOptionText,
} from "../../src/utils/answer-evaluator";

const textQ = {
  id: "q1",
  type: "mcq",
  options: ["Reversible change", "Irreversible change", "Physical change", "No change"],
  correctAnswer: "Irreversible change",
};

describe("resolveOptionIndex", () => {
  const opts = extractCanonicalOptions(textQ.options);

  it.each([
    ["Irreversible change", 1],
    ["irreversible change", 1],
    ["B", 1],
    ["b", 1],
    ["Option B", 1],
    ["Option 2", 1],
    ["1", 1],
    [1, 1],
    ["B. Irreversible change", 1],
    ["opt_q_b", 1],
    ["opt_b", 1],
    ["", -1],
    [null, -1],
    ["Something unrelated", -1],
  ])("maps %p -> %p", (input, expected) => {
    expect(resolveOptionIndex(input, opts)).toBe(expected);
  });

  it("treats option text before index for numeric options", () => {
    const numeric = extractCanonicalOptions(["2", "4", "6", "8"]);
    expect(resolveOptionIndex("2", numeric)).toBe(0);
    expect(resolveOptionIndex("8", numeric)).toBe(3);
  });

  it("treats a JS number as an index", () => {
    const numeric = extractCanonicalOptions(["2", "4", "6", "8"]);
    expect(resolveOptionIndex(2, numeric)).toBe(2);
  });

  it("prefers explicit option ids", () => {
    const withIds = extractCanonicalOptions([
      { id: "opt_q9_1", text: "Alpha" },
      { id: "opt_q9_2", text: "Beta" },
    ]);
    expect(resolveOptionIndex("opt_q9_2", withIds)).toBe(1);
    expect(resolveOptionIndex("Beta", withIds)).toBe(1);
  });

  it("reads trailing-number ids as 1-based when options carry no ids", () => {
    const opts4 = extractCanonicalOptions(["A1", "B1", "C1", "D1"]);
    expect(resolveOptionIndex("opt_q_ai_1786090138440_1", opts4)).toBe(0);
    expect(resolveOptionIndex("opt_q_ai_1786090138440_4", opts4)).toBe(3);
  });

  it("does not guess between ambiguous substrings", () => {
    const opts2 = extractCanonicalOptions(["Newton", "Newton metre", "Joule", "Watt"]);
    expect(resolveOptionIndex("Newt", opts2)).toBe(-1); // matches two options
    expect(resolveOptionIndex("Joul", opts2)).toBe(2); // unique
  });
});

describe("evaluateQuestionAnswer", () => {
  it("scores correct, wrong and unanswered", () => {
    expect(evaluateQuestionAnswer("Irreversible change", textQ)).toMatchObject({ isAnswered: true, isCorrect: true });
    expect(evaluateQuestionAnswer("Physical change", textQ)).toMatchObject({ isAnswered: true, isCorrect: false });
    expect(evaluateQuestionAnswer(undefined, textQ)).toMatchObject({ isAnswered: false, isCorrect: false });
    expect(evaluateQuestionAnswer("   ", textQ)).toMatchObject({ isAnswered: false, isCorrect: false });
  });

  it("matches across representations (letter key vs option text)", () => {
    const letterKeyed = { ...textQ, correctAnswer: "B" };
    expect(evaluateQuestionAnswer("Irreversible change", letterKeyed).isCorrect).toBe(true);
    expect(evaluateQuestionAnswer("A", letterKeyed).isCorrect).toBe(false);
  });

  it("handles web AI questions (option ids, 1-based)", () => {
    const aiQ = {
      id: "q_ai_1",
      questionType: "mcq",
      options: [
        { id: "opt_q_ai_1_1", text: "Mitochondria" },
        { id: "opt_q_ai_1_2", text: "Nucleus" },
        { id: "opt_q_ai_1_3", text: "Ribosome" },
      ],
      correctAnswer: "opt_q_ai_1_2",
    };
    expect(evaluateQuestionAnswer("opt_q_ai_1_2", aiQ).isCorrect).toBe(true); // web stores id
    expect(evaluateQuestionAnswer("Nucleus", aiQ).isCorrect).toBe(true); // mobile stores text
    expect(evaluateQuestionAnswer("Mitochondria", aiQ).isCorrect).toBe(false);
    expect(evaluateQuestionAnswer("Nucleus", aiQ).canonicalCorrectAnswer).toBe("B. Nucleus");
  });

  it("does not misread numeric option text as an index", () => {
    const mathQ = { id: "m1", type: "mcq", options: ["2", "4", "6", "8"], correctAnswer: "4" };
    expect(evaluateQuestionAnswer("4", mathQ).isCorrect).toBe(true);
    expect(evaluateQuestionAnswer("6", mathQ).isCorrect).toBe(false);
  });

  it("compares numerical answers with tolerance", () => {
    const numQ = { id: "n1", type: "numerical", correctAnswer: "2.5" };
    expect(evaluateQuestionAnswer("2.50", numQ).isCorrect).toBe(true);
    expect(evaluateQuestionAnswer(" 2.5 ", numQ).isCorrect).toBe(true);
    expect(evaluateQuestionAnswer("2.6", numQ).isCorrect).toBe(false);
    expect(evaluateQuestionAnswer("abc", numQ).isCorrect).toBe(false);
  });

  it("scores multi-select answers as exact sets", () => {
    const multi = {
      id: "ms",
      type: "mcq",
      options: [
        { id: "o1", text: "A1" },
        { id: "o2", text: "B1" },
        { id: "o3", text: "C1" },
      ],
      correctAnswer: ["o1", "o3"],
    };
    expect(evaluateQuestionAnswer(["o3", "o1"], multi).isCorrect).toBe(true);
    expect(evaluateQuestionAnswer(["o1"], multi).isCorrect).toBe(false);
    expect(evaluateQuestionAnswer(["o1", "o2", "o3"], multi).isCorrect).toBe(false);
    expect(evaluateQuestionAnswer([], multi).isAnswered).toBe(false);
  });

  it("never marks an answer correct when the question has no answer key", () => {
    const noKey = { id: "x", type: "mcq", options: ["a1", "b1"], correctAnswer: "" };
    expect(evaluateQuestionAnswer("a1", noKey).isCorrect).toBe(false);
  });
});

describe("resolveOptionText", () => {
  it("never leaks internal ids", () => {
    expect(resolveOptionText("opt_q_ai_99_3", { options: [] })).toBe("Option C");
    expect(resolveOptionText("opt_q_b", { options: [] })).toBe("Option B");
    expect(resolveOptionText("opt_zzz", { options: [] })).toBe("Answer recorded");
  });
});
