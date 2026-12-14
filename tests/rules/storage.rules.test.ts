/// <reference types="node" />
/**
 * Storage rules tests (study material). Run with the emulator: npm run test:emulator
 */
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, setDoc } from "firebase/firestore";
import { deleteObject, getBytes, listAll, ref, uploadBytes } from "firebase/storage";

let env: RulesTestEnvironment;
const bytes = new Uint8Array([1, 2, 3]);

beforeAll(async () => {
  const [fsHost, fsPort] = (process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8080").split(":");
  const [stHost, stPort] = (process.env.FIREBASE_STORAGE_EMULATOR_HOST || "127.0.0.1:9199").split(":");
  env = await initializeTestEnvironment({
    projectId: "demo-zeeprep",
    firestore: { rules: readFileSync("firestore.rules", "utf8"), host: fsHost, port: Number(fsPort) },
    storage: { rules: readFileSync("storage.rules", "utf8"), host: stHost, port: Number(stPort) },
  });
});

afterAll(async () => {
  await env?.cleanup();
});

beforeEach(async () => {
  await env.clearStorage();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, "users", "stu"), { role: "student", status: "active", grade: "10" });
    await setDoc(doc(db, "users", "tch"), { role: "teacher", status: "active", schoolId: "s1" });
    await setDoc(doc(db, "users", "tch2"), { role: "teacher", status: "active", schoolId: "s1" });
    await setDoc(doc(db, "users", "adm"), { role: "admin", status: "active", schoolId: "s1" });
    await setDoc(doc(db, "users", "tchB"), { role: "teacher", status: "active", schoolId: "s2" });
    await setDoc(doc(db, "users", "admB"), { role: "admin", status: "active", schoolId: "s2" });
    await setDoc(doc(db, "users", "sa"), { role: "superadmin", status: "active" });
    await uploadBytes(ref(ctx.storage(), "study_resources/tch/notes.pdf"), bytes);
    await uploadBytes(ref(ctx.storage(), "study_resources/Grade_10/Maths/old.pdf"), bytes);
  });
});

const st = (uid: string) => env.authenticatedContext(uid).storage();

describe("study material files", () => {
  it("are not readable or listable by students through the SDK", async () => {
    await assertFails(getBytes(ref(st("stu"), "study_resources/tch/notes.pdf")));
    await assertFails(listAll(ref(st("stu"), "study_resources/tch")));
    await assertSucceeds(getBytes(ref(st("tch2"), "study_resources/tch/notes.pdf")));
  });

  it("are uploaded and deleted only under the uploader's own folder (admins may delete)", async () => {
    await assertFails(uploadBytes(ref(st("stu"), "study_resources/stu/x.pdf"), bytes));
    await assertFails(uploadBytes(ref(st("tch2"), "study_resources/tch/x.pdf"), bytes));
    await assertSucceeds(uploadBytes(ref(st("tch2"), "study_resources/tch2/x.pdf"), bytes));
    await assertFails(deleteObject(ref(st("tch2"), "study_resources/tch/notes.pdf")));
    await assertFails(deleteObject(ref(st("tch"), "study_resources/Grade_10/Maths/old.pdf")));
    await assertSucceeds(deleteObject(ref(st("adm"), "study_resources/Grade_10/Maths/old.pdf")));
    await assertSucceeds(deleteObject(ref(st("tch"), "study_resources/tch/notes.pdf")));
  });
});

describe("study material files across schools", () => {
  it("are hidden from staff of another school", async () => {
    await assertFails(getBytes(ref(st("tchB"), "study_resources/tch/notes.pdf")));
    await assertFails(listAll(ref(st("tchB"), "study_resources/tch")));
    await assertFails(listAll(ref(st("tchB"), "study_resources")));
    await assertFails(deleteObject(ref(st("admB"), "study_resources/tch/notes.pdf")));
    await assertSucceeds(getBytes(ref(st("sa"), "study_resources/tch/notes.pdf")));
    await assertSucceeds(getBytes(ref(st("tchB"), "study_resources/Grade_10/Maths/old.pdf"))); // legacy shared folder
  });
});
