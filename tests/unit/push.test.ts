/// <reference types="node" />
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { examVisibleTo, becameLive } = require("../../functions/lib/push.js");

describe("push targeting", () => {
  const exam = { status: "published", grade: "Class 11", section: "A", stream: "Science" };

  it("matches students the way the app lists exams", () => {
    expect(examVisibleTo(exam, { grade: "11", section: "a", stream: "science" })).toBe(true);
    expect(examVisibleTo(exam, { grade: "XI" })).toBe(true);
    expect(examVisibleTo(exam, { grade: "10" })).toBe(false);
    expect(examVisibleTo(exam, { grade: "11", section: "B" })).toBe(false);
    expect(examVisibleTo({ ...exam, status: "draft" }, { grade: "11" })).toBe(false);
    expect(examVisibleTo({ ...exam, isArchived: true }, { grade: "11" })).toBe(false);
    expect(examVisibleTo({ status: "published" }, { grade: "11" })).toBe(false); // ungraded exams stay hidden
  });

  it("fires only when an exam first becomes visible", () => {
    expect(becameLive({ status: "draft" }, { status: "published" })).toBe(true);
    expect(becameLive(null, { status: "active" })).toBe(true);
    expect(becameLive({ status: "published" }, { status: "published", title: "edited" })).toBe(false);
    expect(becameLive({ status: "published" }, null)).toBe(false);
  });
});
