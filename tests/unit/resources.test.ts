/// <reference types="node" />
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { resourceVisibleTo, toClient } = require("../../functions/lib/resources.js");

describe("study material visibility", () => {
  const student = { grade: "Class 11", section: "B", board: "CBSE", stream: "Science", schoolId: "s1" };

  it("matches class, section, board, stream and school", () => {
    expect(resourceVisibleTo({ grade: "11" }, student)).toBe(true);
    expect(resourceVisibleTo({ grade: "XI", section: "All", board: "All", stream: "All" }, student)).toBe(true);
    expect(resourceVisibleTo({ grade: "all" }, student)).toBe(true);
    expect(resourceVisibleTo({ grade: "10" }, student)).toBe(false);
    expect(resourceVisibleTo({}, student)).toBe(false); // no class chosen: hidden
    expect(resourceVisibleTo({ grade: "11", section: "A" }, student)).toBe(false);
    expect(resourceVisibleTo({ grade: "11", section: "b" }, student)).toBe(true);
    expect(resourceVisibleTo({ grade: "11", board: "ICSE" }, student)).toBe(false);
    expect(resourceVisibleTo({ grade: "11", stream: "Commerce" }, student)).toBe(false);
    expect(resourceVisibleTo({ grade: "11", schoolId: "s2" }, student)).toBe(false);
    expect(resourceVisibleTo({ grade: "11", institutionId: "Some School Name" }, student)).toBe(true);
    expect(resourceVisibleTo({ grade: "11", status: "archived" }, student)).toBe(false);
  });

  it("gives students one shape without storage paths", () => {
    const web = toClient("r1", { title: "Notes", fileUrl: "https://x/f.pdf", subjectName: "Physics", uploaderName: "T", storagePath: "study_resources/u/f.pdf" }, false);
    expect(web).toMatchObject({ id: "r1", url: "https://x/f.pdf", subject: "Physics", uploadedByName: "T" });
    expect(web.storagePath).toBeUndefined();
    expect(toClient("r1", { storagePath: "p" }, true).storagePath).toBe("p");
  });
});
