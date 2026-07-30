"use client";

import { useState, ChangeEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  CheckCircle2, XCircle, Target, FileText, ArrowLeft, Printer,
  Save, RotateCcw, Edit3, Check, Loader2,
} from "lucide-react";
import Link from "next/link";
import { reanalyzeReportWithGemini, updateTeacherReportEdits } from "@/services/analytics.service";

export interface QuestionBreakdown {
  id: string;
  questionText: string;
  subject: string;
  chapter: string;
  topic: string;
  difficulty: "level_1" | "level_2" | "level_3";
  userAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
  timeSpentSeconds: number;
}

export interface DetailedReportProps {
  assessmentId: string;
  studentName?: string;
  studentRole?: string;
  examTitle?: string;
  submittedAt?: string;
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  skippedCount: number;
  totalTimeSpentSeconds: number;
  level1Accuracy?: number;
  level2Accuracy?: number;
  level3Accuracy?: number;
  strongTopics?: string[];
  weakTopics?: string[];
  questions?: QuestionBreakdown[];

  // Editable Teacher Sections
  performanceSummary?: string;
  conceptAnalysis?: string;
  timeAnalysis?: string;
  teacherNotes?: string;
  overallRemarks?: string;
}

export function ExamReportView({
  assessmentId,
  studentName = "Student Candidate",
  studentRole = "student",
  examTitle = "ZeePrep Comprehensive Exam Diagnostic",
  submittedAt = new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }),
  totalQuestions = 25,
  correctCount = 21,
  incorrectCount = 3,
  skippedCount = 1,
  totalTimeSpentSeconds = 1440,
  level1Accuracy = 92,
  level2Accuracy = 84,
  level3Accuracy = 72,
  questions = [
    { id: "q1", questionText: "Which nutrient is primarily responsible for energy production in our body?", subject: "Science", chapter: "Food", topic: "Components of Food", difficulty: "level_1", userAnswer: "Carbohydrates", correctAnswer: "Carbohydrates", isCorrect: true, timeSpentSeconds: 25 },
    { id: "q2", questionText: "Scurvy is caused due to lack of which vitamin?", subject: "Science", chapter: "Food", topic: "Components of Food", difficulty: "level_1", userAnswer: "Vitamin C", correctAnswer: "Vitamin C", isCorrect: true, timeSpentSeconds: 20 },
    { id: "q3", questionText: "Materials through which light cannot pass at all are called?", subject: "Science", chapter: "Materials", topic: "Sorting Materials", difficulty: "level_1", userAnswer: "Opaque", correctAnswer: "Opaque", isCorrect: true, timeSpentSeconds: 18 },
  ],
  performanceSummary: initialSummary = "Candidate achieved solid overall performance in core questions.",
  teacherNotes: initialTeacherNotes = "",
  overallRemarks: initialRemarks = "",
}: DetailedReportProps) {
  const isTeacherOrAdmin = studentRole === "teacher" || studentRole === "admin" || studentRole === "superadmin";

  const [summaryText, setSummaryText] = useState(initialSummary);
  const [teacherNotesText, setTeacherNotesText] = useState(initialTeacherNotes);
  const [remarksText, setRemarksText] = useState(initialRemarks);
  const [isSaving, setIsSaving] = useState(false);
  const [isReanalyzing, setIsReanalyzing] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const scorePercentage = Math.round((correctCount / totalQuestions) * 100);
  const minutes = Math.floor(totalTimeSpentSeconds / 60);
  const seconds = totalTimeSpentSeconds % 60;
  const isPassed = scorePercentage >= 50;

  const handleTeacherSave = async () => {
    setIsSaving(true);
    setSaveSuccess(false);
    await updateTeacherReportEdits(assessmentId, "teacher@zeeprep.io", {
      performanceSummary: summaryText,
      teacherNotes: teacherNotesText,
      overallRemarks: remarksText,
    });
    setIsSaving(false);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3000);
  };

  const handleReanalyzeAI = async () => {
    setIsReanalyzing(true);
    const updated = await reanalyzeReportWithGemini(assessmentId, "teacher@zeeprep.io");
    if (updated?.performanceSummary) {
      setSummaryText(updated.performanceSummary);
    }
    setIsReanalyzing(false);
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12 print:p-0 print:m-0">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
        <Link href={isTeacherOrAdmin ? "/admin/reports" : "/student"}>
          <Button variant="outline" size="sm" className="rounded-xl gap-1">
            <ArrowLeft className="h-4 w-4" /> Back to Roster
          </Button>
        </Link>

        <div className="flex items-center gap-3">
          {isTeacherOrAdmin && (
            <>
              <Button
                onClick={handleReanalyzeAI}
                disabled={isReanalyzing}
                variant="outline"
                className="h-10 rounded-2xl border-purple-300 bg-purple-50 text-purple-800 font-bold text-xs gap-1.5"
              >
                {isReanalyzing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4 text-purple-600" />}
                Reanalyse Telemetry
              </Button>

              <Button
                onClick={handleTeacherSave}
                disabled={isSaving}
                className="h-10 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs gap-1.5 shadow-md"
              >
                {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Save Teacher Edits
              </Button>
            </>
          )}

          <Button
            onClick={() => window.print()}
            className="h-10 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs gap-2 shadow-md"
          >
            <Printer className="h-4 w-4" /> Print / Save PDF
          </Button>
        </div>
      </div>

      {saveSuccess && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
          <Check className="h-5 w-5 text-emerald-600 shrink-0" />
          Successfully saved teacher notes and edits to Firestore document!
        </div>
      )}

      {/* Main Diagnostic Report Card */}
      <div className="figma-card p-8 bg-white border border-slate-200 rounded-3xl space-y-8 print:border-none print:shadow-none print:p-4">
        {/* Title Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start border-b border-slate-200 pb-6 gap-4">
          <div>
            <Badge className="bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold uppercase text-[10px] tracking-wider mb-2">
              ZeePrep Official Exam Performance Summary
            </Badge>
            <h1 className="text-2xl font-black text-slate-900 font-display">{examTitle}</h1>
            <p className="text-xs text-slate-500 mt-1">
              Assessment ID: <span className="font-mono text-slate-800">{assessmentId}</span> · Date: {submittedAt}
            </p>
          </div>

          <div className="text-left sm:text-right bg-indigo-50 p-4 rounded-2xl border border-indigo-100 min-w-[160px]">
            <p className="text-xs font-bold text-slate-500 uppercase">Overall Score</p>
            <p className="text-3xl font-black text-indigo-600 font-display">{scorePercentage}%</p>
            <p className="text-xs font-semibold text-indigo-900 mt-0.5">{correctCount} of {totalQuestions} Correct</p>
          </div>
        </div>

        {/* Candidate & Exam Metadata Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs">
          <div>
            <p className="font-bold text-slate-400 uppercase text-[10px]">Candidate Name</p>
            <p className="font-extrabold text-slate-900 mt-0.5">{studentName}</p>
          </div>
          <div>
            <p className="font-bold text-slate-400 uppercase text-[10px]">Passing Status</p>
            <p className={`font-extrabold mt-0.5 ${isPassed ? "text-emerald-600" : "text-rose-600"}`}>
              {isPassed ? "PASSED" : "NEEDS PRACTICE"}
            </p>
          </div>
          <div>
            <p className="font-bold text-slate-400 uppercase text-[10px]">Time Taken</p>
            <p className="font-extrabold text-slate-900 mt-0.5">{minutes}m {seconds}s</p>
          </div>
          <div>
            <p className="font-bold text-slate-400 uppercase text-[10px]">Correct / Incorrect / Skipped</p>
            <p className="font-extrabold text-indigo-700 mt-0.5">{correctCount} / {incorrectCount} / {skippedCount}</p>
          </div>
        </div>

        {/* Teacher Editable Performance Summary (Visible to Teacher & Admin) */}
        {isTeacherOrAdmin && (
          <div className="p-6 rounded-3xl bg-indigo-50/60 border border-indigo-200 space-y-4">
            <h3 className="text-sm font-extrabold text-indigo-950 font-display flex items-center gap-2">
              <Edit3 className="h-4 w-4 text-indigo-600" />
              Teacher Reviewed Performance Summary & Notes (Editable)
            </h3>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-slate-700">Performance Overview</label>
                <textarea
                  value={summaryText}
                  onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setSummaryText(e.target.value)}
                  className="mt-1 w-full p-3 text-xs bg-white rounded-xl border border-slate-200 font-medium leading-relaxed"
                  rows={3}
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700">Teacher Notes & Actionable Feedback</label>
                <textarea
                  placeholder="e.g. Student rushed through Level 3 questions. Recommend solving previous year practice drills in Kinematics."
                  value={teacherNotesText}
                  onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setTeacherNotesText(e.target.value)}
                  className="mt-1 w-full p-3 text-xs bg-white rounded-xl border border-slate-200 font-medium leading-relaxed"
                  rows={2}
                />
              </div>
            </div>
          </div>
        )}

        {/* 3-Tier Difficulty Performance Analysis */}
        {isTeacherOrAdmin && (
        <div>
          <h3 className="text-base font-extrabold text-slate-900 font-display mb-3 flex items-center gap-2">
            <Target className="h-5 w-5 text-indigo-600" />
            3-Tier Difficulty Accuracy Breakdown
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-2xl border border-emerald-200 bg-emerald-50/60">
              <div className="flex justify-between items-center mb-1">
                <span className="text-xs font-extrabold text-emerald-800">Level 1 (Easy)</span>
                <span className="text-sm font-black text-emerald-700">{level1Accuracy}%</span>
              </div>
              <p className="text-[11px] text-emerald-600">Fundamental recall & basic equations.</p>
              <div className="h-2 w-full bg-emerald-200 rounded-full mt-3 overflow-hidden">
                <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${level1Accuracy}%` }} />
              </div>
            </div>

            <div className="p-4 rounded-2xl border border-blue-200 bg-blue-50/60">
              <div className="flex justify-between items-center mb-1">
                <span className="text-xs font-extrabold text-blue-800">Level 2 (Medium)</span>
                <span className="text-sm font-black text-blue-700">{level2Accuracy}%</span>
              </div>
              <p className="text-[11px] text-blue-600">Multi-step analytical application.</p>
              <div className="h-2 w-full bg-blue-200 rounded-full mt-3 overflow-hidden">
                <div className="h-full bg-blue-600 rounded-full" style={{ width: `${level2Accuracy}%` }} />
              </div>
            </div>

            <div className="p-4 rounded-2xl border border-purple-200 bg-purple-50/60">
              <div className="flex justify-between items-center mb-1">
                <span className="text-xs font-extrabold text-purple-800">Level 3 (Hard)</span>
                <span className="text-sm font-black text-purple-700">{level3Accuracy}%</span>
              </div>
              <p className="text-[11px] text-purple-600">Complex competitive synthesis.</p>
              <div className="h-2 w-full bg-purple-200 rounded-full mt-3 overflow-hidden">
                <div className="h-full bg-purple-600 rounded-full" style={{ width: `${level3Accuracy}%` }} />
              </div>
            </div>
          </div>
        </div>
        )}

        {/* Question-by-Question Itemized Response Audit */}
        <div>
          <h3 className="text-base font-extrabold text-slate-900 font-display mb-4 flex items-center gap-2">
            <FileText className="h-5 w-5 text-indigo-600" />
            Itemized Question Response Audit
          </h3>

          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 font-bold text-slate-700">
                  <th className="p-3">#</th>
                  <th className="p-3">Question & Topic</th>
                  <th className="p-3">Level</th>
                  <th className="p-3">Submitted Answer</th>
                  <th className="p-3">Correct Answer</th>
                  <th className="p-3">Time</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {questions.map((q, idx) => (
                  <tr key={q.id} className="hover:bg-slate-50">
                    <td className="p-3 font-bold text-slate-500">{idx + 1}</td>
                    <td className="p-3">
                      <p className="font-bold text-slate-900">{q.questionText}</p>
                      <p className="text-[10px] text-slate-400 mt-0.5">{q.subject} · {q.chapter} ({q.topic})</p>
                    </td>
                    <td className="p-3">
                      <Badge variant="outline" className="font-mono text-[10px] uppercase">
                        {q.difficulty.replace("_", " ")}
                      </Badge>
                    </td>
                    <td className="p-3 font-semibold text-slate-800">{q.userAnswer}</td>
                    <td className="p-3 font-semibold text-slate-800">{q.correctAnswer}</td>
                    <td className="p-3 font-mono text-slate-500">{q.timeSpentSeconds}s</td>
                    <td className="p-3">
                      {q.isCorrect ? (
                        <span className="inline-flex items-center gap-1 font-extrabold text-emerald-600">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Correct
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-extrabold text-rose-600">
                          <XCircle className="h-3.5 w-3.5" /> Incorrect
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
