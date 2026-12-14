/// <reference types="node" />
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { examsNearNow, instancesFor } = require("../../functions/lib/warmup.js");
const { checkRow } = require("../../functions/lib/import-students.js");

describe("exam warm-up", () => {
  const now = Date.parse("2026-12-14T10:00:00Z");
  it("warms only exams starting within 15 minutes or still running", () => {
    const exams = [
      { startTime: "2026-12-14T10:10:00Z", endTime: "2026-12-14T11:00:00Z" }, // starts soon
      { startTime: "2026-12-14T11:00:00Z" }, // an hour away
      {}, // always open: not a burst
      { startTime: { seconds: (now - 3600e3) / 1000 }, durationMinutes: 50 }, // ended 10 min ago
      { startTime: "2026-12-14T10:05:00Z", isArchived: true },
    ];
    expect(examsNearNow(exams, now)).toHaveLength(2);
  });
  it("sizes instances by students, capped", () => {
    expect([instancesFor(0), instancesFor(1), instancesFor(401), instancesFor(1e6)]).toEqual([0, 1, 2, 20]);
  });
});

describe("student import rows", () => {
  it("accepts a class 6-12 student and rejects bad rows", () => {
    expect(checkRow({ name: "Asha", grade: "IX", section: "a" })).toBeNull();
    expect(checkRow({ name: "Asha", grade: "Class 10", email: "a@b.co", password: "secret1" })).toBeNull();
    expect(checkRow({ name: "Asha", grade: "5" })).toMatch(/class/);
    expect(checkRow({ name: "", grade: "9" })).toMatch(/name/);
    expect(checkRow({ name: "Asha", grade: "9", email: "bad" })).toMatch(/email/);
    expect(checkRow({ name: "Asha", grade: "9", password: "123" })).toMatch(/password/);
  });
});
