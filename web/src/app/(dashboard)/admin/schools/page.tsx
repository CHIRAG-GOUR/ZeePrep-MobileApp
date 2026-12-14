"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import * as XLSX from "xlsx";
import { Building2, Download, Loader2, Plus, Upload, Users } from "lucide-react";
import { db, functions } from "@/lib/firebase";
import { COLLECTIONS, getCollectionCount, where } from "@/lib/firestore";
import { useSchools, SchoolSelect } from "@/components/auth/school-select";
import { useAuthStore } from "@/stores/auth-store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toaster";

type Row = { name: string; grade: string; section?: string; rollNo?: string; email?: string; password?: string };
type Result = { row: number; name: string; grade?: string; section?: string; rollNo?: string; loginId?: string; email?: string; password?: string; error?: string };

const CHUNK = 200; // importStudents takes up to 200 rows per call
const HEADERS: Record<string, keyof Row> = {
  name: "name", "student name": "name", "full name": "name",
  class: "grade", grade: "grade",
  section: "section", sec: "section",
  "roll no": "rollNo", "roll number": "rollNo", roll: "rollNo", rollno: "rollNo", roll_no: "rollNo",
  email: "email", "email id": "email",
  password: "password",
};

function readRows(file: File): Promise<Row[]> {
  return file.arrayBuffer().then((buf) => {
    const wb = XLSX.read(buf, { type: "array" });
    const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]], { defval: "" });
    return raw
      .map((r) => {
        const out: Partial<Row> = {};
        for (const [k, v] of Object.entries(r)) {
          const key = HEADERS[k.trim().toLowerCase().replace(/\s+/g, " ")];
          if (key) out[key] = String(v ?? "").trim();
        }
        return out as Row;
      })
      .filter((r) => r.name || r.grade);
  });
}

function download(rows: Record<string, string>[], fileName: string) {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), "Students");
  XLSX.writeFile(wb, fileName);
}

export default function SchoolsPage() {
  const { user } = useAuthStore();
  const isSuper = user?.role === "superadmin";
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-800 flex items-center gap-2">
          <Building2 className="h-6 w-6 text-indigo-600" />
          Schools &amp; Students
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          {isSuper ? "Schools on ZeePrep, and bulk student accounts." : `Create student accounts for ${user?.schoolName || "your school"} in bulk.`}
        </p>
      </div>
      {isSuper && <SchoolList />}
      <StudentImport />
    </div>
  );
}

function SchoolList() {
  const { data: schools = [], isLoading } = useSchools();
  const qc = useQueryClient();
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const { data: counts = {} } = useQuery({
    queryKey: ["school-student-counts", schools.map((s) => s.id).join()],
    enabled: schools.length > 0,
    queryFn: async () =>
      Object.fromEntries(
        await Promise.all(
          schools.map(async (s) => [s.id, await getCollectionCount(COLLECTIONS.USERS, [where("role", "==", "student"), where("schoolId", "==", s.id)])] as const)
        )
      ),
  });

  const addSchool = async () => {
    const clean = name.trim().replace(/\s+/g, " ");
    const id = clean.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
    if (clean.length < 3 || !id) return toast({ title: "Enter the school's full name", variant: "destructive" });
    setSaving(true);
    try {
      const ref = doc(db, "schools", id);
      if ((await getDoc(ref)).exists()) throw new Error("A school with this name already exists.");
      await setDoc(ref, { name: clean, status: "active", createdAt: new Date().toISOString() });
      setName("");
      await qc.invalidateQueries({ queryKey: ["schools"] });
      toast({ title: `${clean} added` });
    } catch (e) {
      toast({ title: "Could not add the school", description: (e as Error).message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="bg-white rounded-3xl border border-slate-200 p-6">
      <h2 className="text-sm font-extrabold text-slate-800 mb-4">Schools</h2>
      {isLoading ? (
        <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
      ) : (
        <ul className="divide-y divide-slate-100 mb-5">
          {schools.map((s) => (
            <li key={s.id} className="py-2.5 flex items-center justify-between text-sm">
              <span className="font-bold text-slate-700">{s.name}</span>
              <span className="text-xs text-slate-500 flex items-center gap-1">
                <Users className="h-3.5 w-3.5" /> {counts[s.id] ?? "…"} students
              </span>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        <Input aria-label="New school name" placeholder="New school's full name" value={name} onChange={(e) => setName(e.target.value)} className="rounded-xl" />
        <Button onClick={addSchool} disabled={saving} className="rounded-xl">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Add school
        </Button>
      </div>
    </section>
  );
}

function StudentImport() {
  const { user } = useAuthStore();
  const { toast } = useToast();
  const qc = useQueryClient();
  const isSuper = user?.role === "superadmin";
  const [school, setSchool] = useState({ id: user?.schoolId || "", name: user?.schoolName || "" });
  const [rows, setRows] = useState<Row[]>([]);
  const [fileName, setFileName] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [results, setResults] = useState<Result[]>([]);

  const onFile = async (file?: File) => {
    if (!file) return;
    setResults([]);
    try {
      const parsed = await readRows(file);
      if (!parsed.length) throw new Error("No students found. The first row must have headers like Name, Class, Section.");
      setRows(parsed);
      setFileName(file.name);
    } catch (e) {
      setRows([]);
      toast({ title: "Could not read the file", description: (e as Error).message, variant: "destructive" });
    }
  };

  const runImport = async () => {
    if (!school.id) return toast({ title: "Choose a school first", variant: "destructive" });
    const call = httpsCallable<{ schoolId: string; rows: Row[] }, { results: Result[] }>(functions, "importStudents", { timeout: 300000 });
    const all: Result[] = [];
    setProgress(0);
    try {
      for (let i = 0; i < rows.length; i += CHUNK) {
        const { data } = await call({ schoolId: school.id, rows: rows.slice(i, i + CHUNK) });
        all.push(...data.results.map((r) => ({ ...r, row: r.row + i })));
        setProgress(Math.min(rows.length, i + CHUNK));
      }
    } catch (e) {
      toast({ title: "Import stopped", description: `${(e as Error).message} Rows before this point were saved; download their sheet below.`, variant: "destructive" });
    } finally {
      setResults(all);
      setProgress(null);
      qc.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith("admin-users") });
    }
    const ok = all.filter((r) => !r.error).length;
    if (ok) toast({ title: `${ok} student accounts created`, description: "Download the login sheet now: passwords are not shown again." });
  };

  const created = results.filter((r) => !r.error);
  const failed = results.filter((r) => r.error);

  return (
    <section className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-sm font-extrabold text-slate-800">Import students</h2>
          <p className="text-xs text-slate-500 mt-1">
            Excel or CSV with columns Name, Class (6–12), Section, Roll No, and optionally Email and Password. Students without an
            email sign in with their Login ID; missing passwords are generated.
          </p>
        </div>
        <Button
          variant="outline"
          className="rounded-xl shrink-0"
          onClick={() => download([{ Name: "Asha Verma", Class: "10", Section: "A", "Roll No": "1", Email: "", Password: "" }], "student-import-template.xlsx")}
        >
          <Download className="h-4 w-4" /> Template
        </Button>
      </div>

      {isSuper && (
        <SchoolSelect value={school.id} onChange={(s) => setSchool(s)} className="w-full h-10 rounded-xl border border-slate-200 text-sm px-3 bg-white" />
      )}

      <label className="flex items-center justify-center gap-2 h-24 rounded-2xl border-2 border-dashed border-slate-200 text-sm text-slate-500 cursor-pointer hover:border-indigo-300">
        <Upload className="h-5 w-5" />
        {fileName ? `${fileName}: ${rows.length} students` : "Choose an Excel or CSV file"}
        <input type="file" accept=".xlsx,.xls,.csv" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
      </label>

      {rows.length > 0 && results.length === 0 && (
        <Button onClick={runImport} disabled={progress !== null} className="rounded-xl w-full">
          {progress !== null ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Creating accounts… {progress}/{rows.length}
            </>
          ) : (
            `Create ${rows.length} student accounts in ${school.name || "this school"}`
          )}
        </Button>
      )}

      {results.length > 0 && (
        <div className="space-y-3">
          <p className="text-sm font-bold text-slate-700">
            {created.length} created{failed.length ? `, ${failed.length} not created` : ""}.
          </p>
          {created.length > 0 && (
            <Button
              className="rounded-xl"
              onClick={() =>
                download(
                  created.map((r) => ({
                    Name: r.name, Class: r.grade || "", Section: r.section || "", "Roll No": r.rollNo || "",
                    "Login ID": r.loginId || "", Password: r.password || "", Email: r.email || "",
                  })),
                  `login-sheet-${school.id}-${new Date().toISOString().slice(0, 10)}.xlsx`
                )
              }
            >
              <Download className="h-4 w-4" /> Download login sheet
            </Button>
          )}
          {failed.length > 0 && (
            <ul className="text-xs text-red-600 space-y-1 max-h-48 overflow-y-auto">
              {failed.map((r) => (
                <li key={r.row}>
                  Row {r.row + 1} {r.name ? `(${r.name})` : ""}: {r.error}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
