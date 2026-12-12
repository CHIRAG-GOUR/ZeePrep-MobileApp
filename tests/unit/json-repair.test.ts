/// <reference types="node" />
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { cleanJsonText } = require("../../functions/lib/json-repair.js");

describe("cleanJsonText (Gemini JSON with LaTeX)", () => {
  it("fixes invalid LaTeX escapes like \\cos", () => {
    const raw = String.raw`{"w":"sin^2 x + \cos^2 x = 1"}`;
    expect(JSON.parse(cleanJsonText(raw)!).w).toBe(String.raw`sin^2 x + \cos^2 x = 1`);
  });

  it("keeps \\frac, \\times, \\beta, \\right as LaTeX instead of control characters", () => {
    const raw = String.raw`{"w":"$\frac{a}{b} \times \beta \right)$"}`;
    expect(JSON.parse(cleanJsonText(raw)!).w).toBe(String.raw`$\frac{a}{b} \times \beta \right)$`);
  });

  it("leaves correct JSON untouched", () => {
    const raw = JSON.stringify({ w: "line1\nline2\t\"q\" \\frac{1}{2} é", n: [1, 2] });
    expect(cleanJsonText(raw)).toBe(raw);
  });

  it("returns null for text that is not JSON", () => {
    expect(cleanJsonText("Sorry, I cannot help")).toBeNull();
  });
});
