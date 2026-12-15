"use client";

import { documentId } from "firebase/firestore";
import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { queryDocuments, getDocument, getCollectionCount, COLLECTIONS, inMySchool, where, orderBy, limit } from "@/lib/firestore";
import { updateTeacherReportEdits, type DiagnosticReportDocument } from "@/services/analytics.service";
import { ExamReportView, type QuestionBreakdown } from "@/components/shared/exam-report-view";
import { useAuthStore } from "@/stores/auth-store";
import {
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, AreaChart, Area, Legend,
} from "recharts";
import { TrendingUp, PieChartIcon, Printer, Eye, FileText, Sparkles, Search, User, Save, Loader2, Check, Filter, Layers, BookOpen } from "lucide-react";
import type { ExamAttempt, Question } from "@/types";
import Link from "next/link";
import { C } from "@/lib/design-tokens";
import { fetchScopedAttempts } from "@/lib/scoped-data";


const RECENT_ATTEMPTS = 500;

// Server-written attempts use these names; older documents use the ExamAttempt ones.
type AttemptExtras = { studentName?: string; examTitle?: string; obtainedMarks?: number; correctAnswers?: number; incorrectAnswers?: number; percentage?: number };
const f = (att: ExamAttempt) => att as ExamAttempt & AttemptExtras;
const show = (v: unknown) => (v === undefined || v === null || v === "" ? "—" : String(v));

// startedAt is an ISO string on server-created attempts and a Timestamp on older ones.
function attemptMs(att: ExamAttempt): number {
  const started = att.startedAt as unknown as { seconds?: number } | string;
  const ms = typeof started === "string" ? Date.parse(started) : (started?.seconds ?? 0) * 1000;
  return Number.isFinite(ms) ? ms : 0;
}

export function ReportsDashboard() {
  const [searchStudentQuery, setSearchStudentQuery] = useState<string>("");
  const [filterGrade, setFilterGrade] = useState<string>("all");
  const [filterSubject, setFilterSubject] = useState<string>("all");
  const [filterLevel, setFilterLevel] = useState<string>("all");

  const [selectedAttempt, setSelectedAttempt] = useState<ExamAttempt | null>(null);
  const [reportDoc, setReportDoc] = useState<DiagnosticReportDocument | null>(null);
  const [questionsBreakdown, setQuestionsBreakdown] = useState<QuestionBreakdown[]>([]);
  const [dialogOpen, setDialogOpen] = useState<boolean>(false);
  const [modalViewMode, setModalViewMode] = useState<"teacher" | "student">("teacher");

  const [teacherNotesInput, setTeacherNotesInput] = useState<string>("");
  const [overallRemarksInput, setOverallRemarksInput] = useState<string>("");
  const [isSavingEdits, setIsSavingEdits] = useState<boolean>(false);
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);

  const { user } = useAuthStore();
  const isSuperadmin = user?.role === "superadmin";
  const qc = useQueryClient();

  const { data: realAttempts = [], isLoading } = useQuery<ExamAttempt[]>({
    queryKey: ["all-exam-attempts", user?.uid, user?.role],
    enabled: !!user,
    queryFn: async () => {
      try {
        // Teachers may only list attempts for their own exams and grades (Firestore rules).
        if (user?.role === "teacher") {
          const rows = await fetchScopedAttempts<ExamAttempt>(user);
          return rows.sort((a, b) => attemptMs(b) - attemptMs(a)).slice(0, RECENT_ATTEMPTS);
        }
        // The latest attempts only: a school's full history is far too large to download.
        return await queryDocuments<ExamAttempt>(COLLECTIONS.EXAM_ATTEMPTS, [...inMySchool(), orderBy("startedAt", "desc"), limit(RECENT_ATTEMPTS)]);
      } catch {
        return [];
      }
    },
  });

  // Question counts per subject, counted on the server (the bank is shared and large).
  const { data: subjectCounts = [] } = useQuery<{ name: string; count: number }[]>({
    queryKey: ["reports-subject-counts"],
    queryFn: async () => {
      try {
        const subjects = await queryDocuments<{ id: string; name?: string }>(COLLECTIONS.SUBJECTS);
        return await Promise.all(subjects.map(async (s) => ({
          name: s.name || s.id,
          count: await getCollectionCount(COLLECTIONS.QUESTIONS, [where("subjectId", "==", s.id)]),
        })));
      } catch {
        return [];
      }
    },
  });

  const timeSeriesData = useMemo(() => {
    if (realAttempts.length === 0) {
      return [
        { day: "Mon", tests: 0, avgScore: 0 },
        { day: "Tue", tests: 0, avgScore: 0 },
        { day: "Wed", tests: 0, avgScore: 0 },
      ];
    }
    const days: Record<string, { count: number; totalAcc: number }> = {};
    realAttempts.forEach(att => {
      const ms = attemptMs(att);
      if (!Number.isFinite(ms) || ms <= 0) return;
      const day = new Date(ms).toLocaleDateString("en-US", { weekday: "short" });
      if (!days[day]) days[day] = { count: 0, totalAcc: 0 };
      days[day].count += 1;
      days[day].totalAcc += att.accuracy || 0;
    });

    return Object.entries(days).map(([day, data]) => ({
      day,
      tests: data.count,
      avgScore: Math.round(data.totalAcc / data.count),
    }));
  }, [realAttempts]);

  const subjectData = useMemo(() => {
    const counts: Record<string, number> = {};
    subjectCounts.filter((s) => s.count > 0).forEach((s) => { counts[s.name] = s.count; });

    const colors = [C.primary, C.sky600, C.violet600, "#EC4899", C.amber500];
    const entries = Object.entries(counts);
    if (entries.length === 0) {
      return [{ name: "Science", value: 1, color: C.primary }];
    }

    return entries.map(([name, val], idx) => ({
      name,
      value: val,
      color: colors[idx % colors.length],
    }));
  }, [subjectCounts]);

  const filteredAttempts = realAttempts.filter((att: ExamAttempt) => {
    // An exam still being written has no score or report yet.
    if (att.status === "in_progress") return false;
    if (searchStudentQuery) {
      const q = searchStudentQuery.toLowerCase();
      const matchName = [att.studentId, f(att).studentName].some((v) => String(v || "").toLowerCase().includes(q));
      const matchExam = [att.examId, f(att).examTitle].some((v) => String(v || "").toLowerCase().includes(q));
      if (!matchName && !matchExam) return false;
    }
    return true;
  });

  const handleOpenAuditModal = async (attempt: ExamAttempt, defaultView: "teacher" | "student" = "teacher") => {
    setSelectedAttempt(attempt);
    setModalViewMode(defaultView);
    setDialogOpen(true);
    setSaveSuccess(false);

    try {
      const rep = await getDocument<DiagnosticReportDocument>(COLLECTIONS.REPORTS, attempt.id);
      if (rep) {
        setReportDoc(rep);
        setTeacherNotesInput(rep.teacherNotes || "");
        setOverallRemarksInput(rep.overallRemarks || "");
      } else {
        setReportDoc(null);
        setTeacherNotesInput("");
        setOverallRemarksInput("");
      }

      // Only this attempt's questions, 30 ids per query (Firestore "in" limit).
      const ids = [...new Set((attempt.answers || []).map((a) => a.questionId).filter(Boolean))] as string[];
      const chunks = Array.from({ length: Math.ceil(ids.length / 30) }, (_, i) => ids.slice(i * 30, i * 30 + 30));
      const attemptQuestions = (await Promise.all(chunks.map((ch) =>
        queryDocuments<Question>(COLLECTIONS.QUESTIONS, [where(documentId(), "in", ch)]).catch(() => [] as Question[])
      ))).flat();

      // Build breakdown items
      const breakdown: QuestionBreakdown[] = (attempt.answers || []).map((ans, idx) => {
        const matchedQ = attemptQuestions.find((q) => q.id === ans.questionId);
        const userAns = Array.isArray(ans.selectedAnswer)
          ? ans.selectedAnswer.join(", ")
          : String(ans.selectedAnswer || "Unanswered");
        const correctAns = matchedQ
          ? Array.isArray(matchedQ.correctAnswer)
            ? matchedQ.correctAnswer.join(", ")
            : String(matchedQ.correctAnswer)
          : "A";

        return {
          id: ans.questionId || `q-${idx}`,
          questionText: matchedQ?.questionText || `Question ${idx + 1}`,
          subject: matchedQ?.subjectId || "Science",
          chapter: matchedQ?.chapterId || "Chapter 1",
          topic: matchedQ?.topicId || "General",
          difficulty: matchedQ?.difficulty === 1 ? "level_1" : matchedQ?.difficulty === 2 ? "level_2" : "level_3",
          userAnswer: userAns,
          correctAnswer: correctAns,
          isCorrect: ans.isCorrect,
          timeSpentSeconds: Math.round((ans.timeSpentMs || 10000) / 1000),
        };
      });
      setQuestionsBreakdown(breakdown);

    } catch (e) {
      console.error("Failed to load report document:", e);
    }
  };

  const handleSaveTeacherRemarks = async () => {
    if (!selectedAttempt) return;
    setIsSavingEdits(true);
    try {
      await updateTeacherReportEdits(
        selectedAttempt.id,
        user?.email || user?.uid || "",
        {
          teacherNotes: teacherNotesInput,
          overallRemarks: overallRemarksInput,
        }
      );
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
      qc.invalidateQueries({ queryKey: ["all-exam-attempts"] });
    } catch (err) {
      console.error("Failed to save teacher remarks:", err);
    } finally {
      setIsSavingEdits(false);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Header & Print Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900 font-display">
            Multi-Role Diagnostic & Analytical Reports
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Toggle between Student View and Teacher View for any exam attempt document in Cloud Firestore
          </p>
        </div>
        <Button onClick={() => window.print()} className="h-10 rounded-2xl bg-indigo-600 hover:bg-indigo-500 font-bold text-xs gap-2 shadow-md">
          <Printer className="h-4 w-4" /> Print Roster Report (PDF)
        </Button>
      </div>

      {/* Multi-Facet Filter Bar */}
      <Card className="figma-card p-4 bg-white border border-slate-200 rounded-3xl">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div className="relative col-span-1 sm:col-span-2">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              type="text"
              aria-label="Search candidate ID or exam ID..." placeholder="Search candidate ID or exam ID..."
              value={searchStudentQuery}
              onChange={(e) => setSearchStudentQuery(e.target.value)}
              className="pl-10 h-10 rounded-xl bg-white border-slate-200 text-xs"
            />
          </div>

          <Select value={filterGrade} onValueChange={setFilterGrade}>
            <SelectTrigger className="h-10 rounded-xl bg-white border-slate-200 text-xs font-bold">
              <SelectValue placeholder="All Classes" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Classes</SelectItem>
              {["6", "7", "8", "9", "10", "11", "12"].map(g => (
                <SelectItem key={g} value={g}>Class {g}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={filterSubject} onValueChange={setFilterSubject}>
            <SelectTrigger className="h-10 rounded-xl bg-white border-slate-200 text-xs font-bold">
              <SelectValue placeholder="All Subjects" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Subjects</SelectItem>
              {["Science", "Mathematics", "Physics", "Chemistry", "Biology"].map(s => (
                <SelectItem key={s} value={s}>{s}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </Card>

      {/* Global Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="figma-card">
          <CardHeader>
            <CardTitle className="text-base font-display font-extrabold text-slate-900 flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-indigo-600" /> Submission Volume Trends
            </CardTitle>
            <CardDescription className="text-xs text-slate-500 font-medium">Daily student test submissions in Firestore</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={timeSeriesData}>
                <CartesianGrid strokeDasharray="3 3" stroke={C.slate100} />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Area type="monotone" dataKey="tests" stroke={C.primary} fill={C.primary} fillOpacity={0.2} strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="figma-card">
          <CardHeader>
            <CardTitle className="text-base font-display font-extrabold text-slate-900 flex items-center gap-2">
              <PieChartIcon className="h-5 w-5 text-purple-600" /> Question Repository Distribution
            </CardTitle>
            <CardDescription className="text-xs text-slate-500 font-medium">Question volume per subject</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie data={subjectData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={4} dataKey="value">
                  {subjectData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend formatter={(val) => <span className="text-xs font-bold text-slate-700">{val}</span>} />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Itemized Student Exam Reports Audit Table */}
      <Card className="figma-card">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-lg font-display font-extrabold text-slate-900 flex items-center gap-2">
                <FileText className="h-5 w-5 text-indigo-600" /> Live Candidate Submissions
              </CardTitle>
              <CardDescription className="text-xs text-slate-500 mt-0.5">
                Inspect 3-level question accuracy and report view modes
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {filteredAttempts.length === 0 ? (
            <div className="p-8 text-center bg-canvas rounded-2xl border border-slate-200 border-dashed">
              <p className="text-sm font-bold text-slate-700">No Student Submissions Found</p>
              <p className="text-xs text-slate-500 mt-1">Student attempts will appear here when exams are completed.</p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-slate-200">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 font-bold text-slate-700 border-b border-slate-200">
                    <th className="p-3">Student</th>
                    <th className="p-3">Exam</th>
                    <th className="p-3">Score</th>
                    <th className="p-3">Correct</th>
                    <th className="p-3">Incorrect</th>
                    <th className="p-3">Accuracy</th>
                    <th className="p-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {filteredAttempts.map((attempt: ExamAttempt) => (
                    <tr key={attempt.id} className="hover:bg-canvas">
                      <td className="p-3 font-extrabold text-slate-900 flex items-center gap-2">
                        <div className="h-7 w-7 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
                          <User className="h-4 w-4" />
                        </div>
                        <span>{f(attempt).studentName || attempt.studentId}</span>
                      </td>
                      <td className="p-3 text-slate-600">{f(attempt).examTitle || attempt.examId}</td>
                      <td className="p-3 font-black text-indigo-600 text-sm font-display whitespace-nowrap">{show(attempt.score ?? f(attempt).obtainedMarks)} / {show(attempt.totalMarks)}</td>
                      <td className="p-3 font-bold text-emerald-600">{show(attempt.correctCount ?? f(attempt).correctAnswers)}</td>
                      <td className="p-3 font-bold text-rose-600">{show(attempt.incorrectCount ?? f(attempt).incorrectAnswers)}</td>
                      <td className="p-3 font-extrabold text-indigo-700">{show(attempt.accuracy ?? f(attempt).percentage)}%</td>
                      <td className="p-3 flex items-center gap-2">
                        <Button onClick={() => handleOpenAuditModal(attempt, "teacher")} size="sm" variant="outline" className="h-8 rounded-xl text-xs gap-1 font-bold">
                          <Sparkles className="h-3.5 w-3.5 text-amber-500" /> Teacher View
                        </Button>
                        <Button onClick={() => handleOpenAuditModal(attempt, "student")} size="sm" variant="ghost" className="h-8 rounded-xl text-xs gap-1 font-bold">
                          <Eye className="h-3.5 w-3.5" /> Student View
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Multi-Role Report Viewer Modal (Teacher View vs Student View) */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-4xl rounded-3xl p-6 bg-white border border-slate-200 max-h-[90vh] overflow-y-auto">
          {selectedAttempt && (
            <div className="space-y-5">
              <DialogHeader>
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <DialogTitle className="font-display font-extrabold text-lg text-slate-900">
                      Report Document: {selectedAttempt.studentId}
                    </DialogTitle>
                    <DialogDescription className="text-xs text-slate-500">
                      Unique Firestore Document Key: <span className="font-mono text-indigo-700">{selectedAttempt.id}</span>
                    </DialogDescription>
                  </div>

                  {/* Superadmin / Teacher Mode Switcher */}
                  <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl">
                    <button
                      onClick={() => setModalViewMode("teacher")}
                      className={`px-3 py-1 text-xs font-bold rounded-lg transition-all ${modalViewMode === "teacher" ? "bg-indigo-600 text-white shadow-xs" : "text-slate-600 hover:text-slate-900"}`}
                    >
                      Teacher Analytical View
                    </button>
                    <button
                      onClick={() => setModalViewMode("student")}
                      className={`px-3 py-1 text-xs font-bold rounded-lg transition-all ${modalViewMode === "student" ? "bg-indigo-600 text-white shadow-xs" : "text-slate-600 hover:text-slate-900"}`}
                    >
                      Student Simple View
                    </button>
                  </div>
                </div>
              </DialogHeader>

              {/* Render ExamReportView according to active view mode */}
              <ExamReportView
                assessmentId={selectedAttempt.id}
                studentName={f(selectedAttempt).studentName || selectedAttempt.studentId}
                studentRole={modalViewMode === "teacher" ? "teacher" : "student"}
                examTitle="Grade 6 Science Terminal Examination"
                totalQuestions={selectedAttempt.answers?.length || 25}
                correctCount={selectedAttempt.correctCount}
                incorrectCount={selectedAttempt.incorrectCount}
                skippedCount={selectedAttempt.skippedCount}
                totalTimeSpentSeconds={Math.round((selectedAttempt.totalTimeMs || 1200000) / 1000)}
                questions={questionsBreakdown}
                performanceSummary={reportDoc?.performanceSummary}
                teacherNotes={reportDoc?.teacherNotes}
                overallRemarks={reportDoc?.overallRemarks}
                slowestQuestions={reportDoc?.slowestQuestions}
                fastestQuestions={reportDoc?.fastestQuestions}
                predictedPerformance={reportDoc?.predictedPerformance}
                recommendedResources={reportDoc?.recommendedResources}
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
