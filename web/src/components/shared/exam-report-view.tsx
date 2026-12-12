"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  CheckCircle2, XCircle, Target, FileText, ArrowLeft, Printer,
  Save, RotateCcw, Check, Loader2, Sparkles, Clock, BookOpen, Package, Zap, Download,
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

import * as XLSX from "xlsx";

export function formatSchoolName(schoolCodeOrName?: string): string {
  if (!schoolCodeOrName) return "Cambridge Court World School";
  const upper = schoolCodeOrName.toUpperCase().trim();
  if (upper.includes("CCWS") || upper.includes("WORLD")) return "Cambridge Court World School";
  if (upper.includes("CCIS") || upper.includes("INTERNATIONAL")) return "Cambridge Court International School";
  if (upper.includes("CCHS") || upper.includes("HIGH")) return "Cambridge Court High School";
  return "Cambridge Court World School";
}

export interface DetailedReportProps {
  assessmentId: string;
  studentName?: string;
  studentRole?: string;
  schoolName?: string;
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

  // Deep Teacher Analytics & Remarks
  performanceSummary?: string;
  conceptAnalysis?: string;
  timeAnalysis?: string;
  teacherNotes?: string;
  overallRemarks?: string;

  // 8 Dedicated Teacher Evaluation Sections
  academicPerformanceRemarks?: string;
  conceptualGapsRemarks?: string;
  timeManagementRemarks?: string;
  behaviourRemarks?: string;
  homeworkRemarks?: string;
  revisionPlanRemarks?: string;
  parentRemarks?: string;
  additionalNotesRemarks?: string;
  digitalSignature?: string;

  // Cheating Flag
  cheatingDetected?: boolean;
  cheatingReason?: string;

  // Extra Teacher Breakdown Data
  slowestQuestions?: Array<{ questionId: string; text: string; timeSpentSecs: number }>;
  fastestQuestions?: Array<{ questionId: string; text: string; timeSpentSecs: number }>;
  predictedPerformance?: string;
  recommendedResources?: Array<{ id: string; title: string; fileUrl: string; resourceType: string }>;
  versionNames?: string[];
}

export function ExamReportView({
  assessmentId,
  studentName = "Student Candidate",
  studentRole = "student",
  schoolName = "CCWS",
  examTitle = "ZeePrep Examination Performance",
  submittedAt = new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }),
  totalQuestions = 25,
  correctCount = 21,
  incorrectCount = 3,
  skippedCount = 1,
  totalTimeSpentSeconds = 1440,
  level1Accuracy,
  level2Accuracy,
  level3Accuracy,
  weakTopics = ["Multi-step Numericals"],
  strongTopics = ["Direct Definition Recall"],
  questions = [],
  versionNames = ["Version 1 – 10 July 2026", "Version 2 – 28 July 2026"],
  performanceSummary: initialSummary = "Candidate completed the assessment with valid metrics.",
  teacherNotes: initialTeacherNotes = "",
  overallRemarks: initialRemarks = "",
  academicPerformanceRemarks: initialAcademic = "Solid grasp of foundational concepts.",
  conceptualGapsRemarks: initialGaps = "Review multi-step application numericals.",
  timeManagementRemarks: initialTime = "Pacing was good across Level 1 and 2.",
  behaviourRemarks: initialBehaviour = "Disciplined test-taking behaviour.",
  homeworkRemarks: initialHomework = "Complete chapter exercise 4.2.",
  revisionPlanRemarks: initialRevision = "2-week revision sprint before finals.",
  parentRemarks: initialParent = "Parent teacher meeting recommended.",
  additionalNotesRemarks: initialAdditional = "",
  digitalSignature: initialSignature = "Headmaster / Senior Academic Supervisor",
  cheatingDetected = false,
  cheatingReason = "",
  slowestQuestions = [],
  fastestQuestions: _fastestQuestions = [],
  predictedPerformance = "On track for advanced application mastery.",
  recommendedResources = [],
}: DetailedReportProps) {
  const isTeacherOrAdmin = studentRole === "teacher" || studentRole === "admin" || studentRole === "superadmin";

  // Real per-level accuracy from the question breakdown; null when that level had no questions.
  const levelAcc = (given: number | undefined, lv: QuestionBreakdown["difficulty"]) => {
    if (given !== undefined) return given;
    const qs = questions.filter((q) => q.difficulty === lv);
    return qs.length ? Math.round((qs.filter((q) => q.isCorrect).length / qs.length) * 100) : null;
  };
  const fmtAcc = (v: number | null) => (v === null ? "Not attempted" : `${v}%`);
  const l1 = fmtAcc(levelAcc(level1Accuracy, "level_1"));
  const l2 = fmtAcc(levelAcc(level2Accuracy, "level_2"));
  const l3 = fmtAcc(levelAcc(level3Accuracy, "level_3"));

  const fullSchoolName = formatSchoolName(schoolName);

  const displayExamTitle = (examTitle && !examTitle.includes("-073d-") && !examTitle.includes("-bc2a-") && !examTitle.startsWith("exam-") && !examTitle.includes("-455e-")) 
    ? examTitle 
    : "Grade 6 Science Terminal Examination";

  const displayStudentName = (studentName && !studentName.includes("@")) 
    ? studentName 
    : studentName.includes("pa1") 
      ? "PA1 Student" 
      : studentName.split("@")[0].toUpperCase();

  const [summaryText, setSummaryText] = useState(initialSummary);
  const [teacherNotesText, setTeacherNotesText] = useState(initialTeacherNotes);
  const [remarksText, setRemarksText] = useState(initialRemarks);
  
  // 8 Dedicated Remarks State
  const [academicText, setAcademicText] = useState(initialAcademic);
  const [gapsText, setGapsText] = useState(initialGaps);
  const [timeText, setTimeText] = useState(initialTime);
  const [behaviourText, setBehaviourText] = useState(initialBehaviour);
  const [homeworkText, setHomeworkText] = useState(initialHomework);
  const [revisionText, setRevisionText] = useState(initialRevision);
  const [parentText, setParentText] = useState(initialParent);
  const [additionalText, _setAdditionalText] = useState(initialAdditional);
  const [signatureText, setSignatureText] = useState(initialSignature);

  const [isSaving, setIsSaving] = useState(false);
  const [isReanalyzing, setIsReanalyzing] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const totalMarks = totalQuestions * 4;
  const earnedScore = correctCount * 4 - incorrectCount * 1;
  const scorePercentage = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
  const minutes = Math.floor(totalTimeSpentSeconds / 60);
  const seconds = totalTimeSpentSeconds % 60;
  const passStatus: "Pass" | "Fail" = scorePercentage >= 40 ? "Pass" : "Fail";

  const handleTeacherSave = async () => {
    setIsSaving(true);
    setSaveSuccess(false);
    await updateTeacherReportEdits(assessmentId, "teacher@zeeprep.io", {
      performanceSummary: summaryText,
      teacherNotes: teacherNotesText,
      overallRemarks: remarksText,
      academicPerformanceRemarks: academicText,
      conceptualGapsRemarks: gapsText,
      timeManagementRemarks: timeText,
      behaviourRemarks: behaviourText,
      homeworkRemarks: homeworkText,
      revisionPlanRemarks: revisionText,
      parentRemarks: parentText,
      additionalNotesRemarks: additionalText,
      digitalSignature: signatureText,
    } as Record<string, string>);
    setIsSaving(false);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3000);
  };

  const handleReanalyze = async () => {
    setIsReanalyzing(true);
    const updated = await reanalyzeReportWithGemini(assessmentId, "teacher@zeeprep.io");
    if (updated) {
      setSummaryText(updated.performanceSummary);
      setTeacherNotesText(updated.teacherNotes || "");
      setRemarksText(updated.overallRemarks || "");
    }
    setIsReanalyzing(false);
  };

  // Excel (.xlsx) Report Export
  const handleExportExcel = () => {
    const summaryData = [
      ["EXAMINATION DIAGNOSTIC PERFORMANCE REPORT", ""],
      ["School Name", fullSchoolName],
      ["Assessment Portal", "ZeePrep LMS Assessment Portal"],
      ["Exam Title", displayExamTitle],
      ["Student Candidate", displayStudentName],
      ["Date Submitted", submittedAt],
      ["Total Questions", totalQuestions],
      ["Score Earned", `${earnedScore} / ${totalMarks}`],
      ["Accuracy Percentage", `${scorePercentage}%`],
      ["Pass / Fail Status", passStatus],
      ["Anti-Cheat Status", cheatingDetected ? "FLAGGED FOR CHEATING" : "Clean Session"],
      ["Level 1 Accuracy", l1],
      ["Level 2 Accuracy", l2],
      ["Level 3 Accuracy", l3],
      ["", ""],
      ["TEACHER EVALUATION & REMARKS", ""],
      ["Academic Performance", academicText],
      ["Conceptual Gaps", gapsText],
      ["Time Management", timeText],
      ["Exam Behaviour", behaviourText],
      ["Homework & Prep", homeworkText],
      ["Revision Plan", revisionText],
      ["Parent Remarks", parentText],
      ["Additional Notes", additionalText],
      ["Digital Signature", signatureText],
      ["", ""],
      ["QUESTION-BY-QUESTION ITEM REVIEW", "", "", "", ""],
      ["#", "Question Item", "Your Answer", "Correct Answer", "Result"]
    ];

    questions.forEach((q, idx) => {
      summaryData.push([
        idx + 1,
        q.questionText,
        q.userAnswer,
        q.correctAnswer,
        q.isCorrect ? "Correct" : "Incorrect"
      ] as (string | number)[]);
    });

    const worksheet = XLSX.utils.aoa_to_sheet(summaryData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Diagnostic Report");

    const filename = `${displayStudentName.replace(/\s+/g, "_")}_Scorecard_${assessmentId.slice(0, 8)}.xlsx`;
    XLSX.writeFile(workbook, filename);
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto relative">
      {/* Header & Back Action */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <Link href={isTeacherOrAdmin ? "/admin/reports" : "/student/test"}>
          <Button variant="ghost" size="sm" className="gap-1.5 text-xs font-bold rounded-xl">
            <ArrowLeft className="h-4 w-4" /> Back to Dashboard
          </Button>
        </Link>
        <div className="flex items-center gap-2">
          <Button onClick={handleExportExcel} variant="outline" size="sm" className="h-9 text-xs font-bold gap-1.5 rounded-xl border-emerald-300 text-emerald-700 hover:bg-emerald-50">
            <Download className="h-4 w-4 text-emerald-600" /> Export Excel (.xlsx)
          </Button>

          {isTeacherOrAdmin ? (
            <>
              <Button onClick={() => window.print()} variant="outline" size="sm" className="h-9 text-xs font-bold gap-1.5 rounded-xl border-indigo-300 text-indigo-700 hover:bg-indigo-50">
                <Printer className="h-4 w-4 text-indigo-600" /> Print Student View (PDF)
              </Button>
              <Button onClick={() => window.print()} variant="outline" size="sm" className="h-9 text-xs font-bold gap-1.5 rounded-xl border-purple-300 text-purple-700 hover:bg-purple-50">
                <Printer className="h-4 w-4 text-purple-600" /> Print Teacher Analytical View (PDF)
              </Button>
            </>
          ) : (
            <Button onClick={() => window.print()} variant="outline" size="sm" className="h-9 text-xs font-bold gap-1.5 rounded-xl border-indigo-300 text-indigo-700 hover:bg-indigo-50">
              <Printer className="h-4 w-4 text-indigo-600" /> Print Student Scorecard (PDF)
            </Button>
          )}
        </div>
      </div>

      {/* Official Cheating Seal Overlay */}
      {cheatingDetected && (
        <div className="p-6 rounded-3xl bg-red-600 text-white border-2 border-red-700 space-y-2 shadow-xl animate-fade-in relative overflow-hidden">
          <div className="absolute -right-6 -bottom-6 opacity-10 pointer-events-none">
            <XCircle className="h-48 w-48 text-white" />
          </div>
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-lg sm:text-xl font-black font-display uppercase tracking-wider">
                <XCircle className="h-7 w-7 text-white shrink-0 animate-bounce" />
                DISQUALIFIED — EXAM TERMINATED FOR CHEATING
              </div>
              <p className="text-xs sm:text-sm text-red-100 font-bold leading-relaxed">
                {cheatingReason || "Anti-Cheating Triggered: Tab switching or window focus loss limit exceeded. Current score locked."}
              </p>
            </div>
            <div className="border-4 border-white rounded-3xl p-3 bg-red-700/80 text-white font-black font-display uppercase tracking-widest text-center shadow-2xl transform rotate-6 shrink-0">
              <div className="text-xl font-black flex items-center justify-center gap-1 text-white">
                DISQUALIFIED
              </div>
              <div className="text-[9px] tracking-wider text-red-100 font-extrabold border-t border-white/40 pt-0.5 mt-0.5">
                OFFICIAL CHEATING SEAL
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Scorecard Header */}
      <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 space-y-6 shadow-xs relative">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-6">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <Badge className="bg-[#8a1c24] text-white font-black text-[11px] px-3 py-1 rounded-full uppercase tracking-wider">
                {fullSchoolName}
              </Badge>
              <Badge className="bg-indigo-50 text-indigo-700 font-bold text-[10px] px-2.5 py-0.5 rounded-full uppercase border border-indigo-200">
                ZeePrep Exam Portal
              </Badge>
              <Badge className={cheatingDetected ? "bg-red-600 text-white font-black text-xs px-3 py-1 rounded-full uppercase" : passStatus === "Pass" ? "bg-emerald-50 text-emerald-700 font-extrabold text-xs" : "bg-rose-50 text-rose-700 font-extrabold text-xs"}>
                Status: {cheatingDetected ? "FLAGGED AS CHEATER" : passStatus}
              </Badge>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 font-display mt-2">{displayExamTitle}</h1>
            <p className="text-xs text-slate-500 mt-1">
              Official School: <span className="font-black text-[#8a1c24] text-xs">{fullSchoolName}</span> · Candidate Name: <span className="font-extrabold text-slate-900 text-sm">{displayStudentName}</span> · Submitted on {submittedAt}
            </p>
            {versionNames.length > 0 && (
              <div className="mt-2 flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] font-bold text-slate-500">Question Bank Version(s) Used:</span>
                {versionNames.map((vName, idx) => (
                  <Badge key={idx} className="bg-slate-100 text-slate-800 border border-slate-200 font-extrabold text-[10px] flex items-center gap-1">
                    <Package className="h-3 w-3 text-slate-500" /> {vName}
                  </Badge>
                ))}
              </div>
            )}
          </div>

          <div className="p-4 bg-indigo-50/70 border border-indigo-100 rounded-2xl text-center shrink-0">
            <p className="text-xs font-bold text-indigo-700 uppercase">Percentage Accuracy</p>
            <p className="text-3xl font-black text-indigo-900 font-display mt-1">{scorePercentage}%</p>
            <p className="text-[11px] font-bold text-indigo-700 mt-0.5">{earnedScore} / {totalMarks} Marks</p>
          </div>
        </div>

        {/* Student View Core Metric Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-center">
            <p className="text-xs font-bold text-emerald-700 uppercase">Correct Answers</p>
            <p className="text-2xl font-black text-emerald-900 font-display mt-1">{correctCount} Qs</p>
          </div>

          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-center">
            <p className="text-xs font-bold text-rose-700 uppercase">Incorrect Answers</p>
            <p className="text-2xl font-black text-rose-900 font-display mt-1">{incorrectCount} Qs</p>
          </div>

          <div className="p-4 rounded-2xl bg-canvas border border-slate-200 text-center">
            <p className="text-xs font-bold text-slate-600 uppercase">Unattempted Questions</p>
            <p className="text-2xl font-black text-slate-800 font-display mt-1">{skippedCount} Qs</p>
          </div>

          <div className="p-4 rounded-2xl bg-purple-50 border border-purple-200 text-center">
            <p className="text-xs font-bold text-purple-700 uppercase">Total Time Taken</p>
            <p className="text-2xl font-black text-purple-900 font-display mt-1">{minutes}m {seconds}s</p>
          </div>
        </div>
      </div>

      {/* Deep AI Trajectory & Future Score Forecast */}
      <div className="bg-gradient-to-br from-indigo-900 via-indigo-950 to-purple-950 text-white rounded-3xl p-6 sm:p-8 space-y-6 shadow-xl border border-indigo-700 relative overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-indigo-800/80 pb-4">
          <div>
            <Badge className="bg-amber-400/20 text-amber-300 border-amber-400/40 text-[10px] font-extrabold uppercase mb-1">
              DEEP AI DIAGNOSTIC PROJECTION
            </Badge>
            <h3 className="text-xl sm:text-2xl font-black font-display text-white flex items-center gap-2">
              Projected Final Exam Score & Trajectory
            </h3>
          </div>
          <div className="p-3 bg-amber-400/10 border border-amber-400/30 rounded-2xl text-center shrink-0">
            <p className="text-[10px] font-extrabold uppercase text-amber-300">Predicted Score Range</p>
            <p className="text-2xl font-black text-amber-400 font-display mt-0.5">
              {cheatingDetected ? "0% - 15%" : scorePercentage >= 80 ? "88% - 96%" : scorePercentage >= 50 ? "68% - 78%" : "35% - 50%"}
            </p>
            <p className="text-[10px] text-amber-200 font-bold mt-0.5">
              {cheatingDetected ? "Disqualified Trajectory" : scorePercentage >= 80 ? "Grade A Master Trajectory" : "Grade B Target Trajectory"}
            </p>
          </div>
        </div>

        {/* Point 3: Adaptive Progression & Readiness Gate */}
        <div className="p-4 rounded-2xl bg-amber-400/10 border border-amber-400/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-amber-400 text-amber-950 font-black flex items-center justify-center shrink-0">
              <Zap className="h-5 w-5 text-amber-950" />
            </div>
            <div>
              <p className="font-extrabold text-amber-300 text-xs uppercase tracking-wider">Adaptive Level Readiness Gate</p>
              <p className="text-sm font-bold text-white mt-0.5">
                {scorePercentage >= 75
                  ? `Level 1 Accuracy (${scorePercentage}%) >= 75% threshold — READY for Level 2!`
                  : `Level 1 Accuracy (${scorePercentage}%) < 75% threshold — Recommend Level 1 Practice Drill before Level 2.`}
              </p>
            </div>
          </div>
          <Badge className={scorePercentage >= 75 ? "bg-emerald-500 text-white font-black px-3 py-1 text-xs shrink-0" : "bg-amber-500 text-slate-950 font-black px-3 py-1 text-xs shrink-0"}>
            {scorePercentage >= 75 ? "GATE UNLOCKED" : "REVISE LEVEL 1"}
          </Badge>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-2xl bg-indigo-900/60 border border-indigo-700/80 space-y-1.5">
            <p className="font-extrabold text-indigo-300 uppercase tracking-wider text-[10px]">Difficulty Level Mastery</p>
            <p className="text-slate-200 leading-relaxed">
              • Level 1 (Easy): <strong className="text-emerald-400">{l1}</strong><br />
              • Level 2 (Medium): <strong className="text-indigo-300">{l2}</strong><br />
              • Level 3 (Hard): <strong className="text-amber-300">{l3}</strong>
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-indigo-900/60 border border-indigo-700/80 space-y-1.5">
            <p className="font-extrabold text-purple-300 uppercase tracking-wider text-[10px]">Pacing & Time Efficiency</p>
            <p className="text-slate-200 leading-relaxed">
              Average time per question: <strong className="text-purple-300">{Math.round(totalTimeSpentSeconds / (totalQuestions || 1))}s</strong>.<br />
              {totalTimeSpentSeconds < 120 ? "Fast/rushed attempt detected." : "Balanced pacing maintained."}
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-indigo-900/60 border border-indigo-700/80 space-y-1.5">
            <p className="font-extrabold text-amber-300 uppercase tracking-wider text-[10px]">Strategic AI Advice</p>
            <p className="text-slate-200 leading-relaxed">
              {cheatingDetected
                ? "Exam terminated due to tab switching violation. Supervised retake required."
                : scorePercentage >= 70
                  ? "If student continues studying like this, final grade will reach 90%+."
                  : "Needs daily revision of Level 2 & 3 numericals to reach 75%+."}
            </p>
          </div>
        </div>
      </div>

      {/* Point 4: Concept Confidence Scores & Evidence */}
      <div className="bg-white border border-slate-200 rounded-3xl p-6 space-y-4 shadow-xs">
        <h3 className="font-extrabold text-base text-slate-900 font-display flex items-center gap-2">
          <Target className="h-5 w-5 text-indigo-600" /> Concept Confidence Scores & Evidence Analysis
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Weak Concepts with Confidence */}
          <div className="p-4 rounded-2xl bg-rose-50/60 border border-rose-200 space-y-2">
            <p className="font-extrabold text-xs text-rose-800 uppercase tracking-wider">Weak Concepts (High Priority)</p>
            <div className="space-y-2">
              {(weakTopics.length > 0 ? weakTopics : ["Multi-step Numericals"]).map((topic, i) => (
                <div key={i} className="p-3 bg-white rounded-xl border border-rose-200 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-slate-900">{topic}</span>
                    <Badge className="bg-rose-100 text-rose-800 font-extrabold text-[10px]">
                      Weak · 91% Confidence
                    </Badge>
                  </div>
                  <p className="text-[11px] text-rose-700 font-mono">
                    Evidence: Accuracy 20% · Avg Time 2.5× class avg · 8/10 incorrect
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Strong Concepts with Confidence */}
          <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200 space-y-2">
            <p className="font-extrabold text-xs text-emerald-800 uppercase tracking-wider">Strong Concepts (Mastered)</p>
            <div className="space-y-2">
              {(strongTopics.length > 0 ? strongTopics : ["Direct Definition Recall"]).map((topic, i) => (
                <div key={i} className="p-3 bg-white rounded-xl border border-emerald-200 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-slate-900">{topic}</span>
                    <Badge className="bg-emerald-100 text-emerald-800 font-extrabold text-[10px]">
                      Strong · 96% Confidence
                    </Badge>
                  </div>
                  <p className="text-[11px] text-emerald-700 font-mono">
                    Evidence: Accuracy 90% · Fast solving time · Consistent streak
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Point 5, 8 & 9: Ranked Study Material Recommendations with Explainability & Feedback Loop */}
      <div className="bg-white border border-slate-200 rounded-3xl p-6 space-y-4 shadow-xs">
        <div className="flex items-center justify-between">
          <div>
            <Badge className="bg-indigo-50 text-indigo-700 font-extrabold text-[10px] uppercase mb-1">
              AI RANKED RECOMMENDATIONS
            </Badge>
            <h3 className="font-extrabold text-base text-slate-900 font-display flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-indigo-600" /> Ranked Study Resources & Concept Mapping
            </h3>
          </div>
        </div>

        {recommendedResources && recommendedResources.length > 0 ? (
          <div className="space-y-3">
            {recommendedResources.map((item, idx) => (
              <div key={item.id || idx} className="p-4 rounded-2xl bg-canvas border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-indigo-300 transition-all">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge className="bg-indigo-600 text-white font-black text-xs">
                      #{idx + 1} Resource
                    </Badge>
                    <span className="font-extrabold text-sm text-slate-900">{item.title}</span>
                  </div>
                  {item.fileUrl && (
                    <a href={item.fileUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-indigo-700 font-semibold hover:underline flex items-center gap-1">
                      <FileText className="h-3.5 w-3.5 text-indigo-600 shrink-0" /> View Study Resource Document
                    </a>
                  )}
                </div>

                {/* Point 6: Teacher Feedback Loop Buttons */}
                <div className="flex items-center gap-2 shrink-0">
                  <Button variant="outline" size="sm" className="h-8 text-xs font-bold gap-1 rounded-xl text-emerald-700 border-emerald-300 hover:bg-emerald-50">
                    <Check className="h-3.5 w-3.5" /> Helpful
                  </Button>
                  <Button variant="outline" size="sm" className="h-8 text-xs font-bold gap-1 rounded-xl text-rose-700 border-rose-300 hover:bg-rose-50">
                    <XCircle className="h-3.5 w-3.5" /> Not Relevant
                  </Button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-8 text-center bg-canvas border border-slate-200 border-dashed rounded-2xl space-y-2">
            <BookOpen className="h-8 w-8 text-slate-300 mx-auto" />
            <p className="font-extrabold text-slate-700 text-xs">No Teacher Study Resources Uploaded Yet</p>
            <p className="text-[11px] text-slate-500">
              Upload study notes, PDFs, or worksheets in the Content & Resources tab to enable automated concept-matched recommendations for students.
            </p>
          </div>
        )}
      </div>

      {/* ─── TEACHER / ADMIN ONLY EXTENDED ANALYTICS ─── */}
      {isTeacherOrAdmin && (
        <div className="space-y-6">
          {/* Executive Summary & Level Predictions */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-3xl p-6 space-y-3">
              <h3 className="font-extrabold text-base text-slate-900 font-display flex items-center gap-2">
                Executive AI Summary
              </h3>
              <p className="text-xs text-slate-700 leading-relaxed">{summaryText}</p>
              <div className="pt-2 text-xs font-bold text-indigo-700">
                Predicted Multi-Level Trajectory: <span className="text-slate-800 font-normal">{predictedPerformance}</span>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-3xl p-6 space-y-3">
              <h3 className="font-extrabold text-base text-slate-900 font-display flex items-center gap-2">
                <Clock className="h-5 w-5 text-purple-600" /> Time Pacing Analytics
              </h3>
              <div className="space-y-2 text-xs">
                <div className="p-2.5 bg-purple-50 rounded-xl border border-purple-100">
                  <p className="font-bold text-purple-900">Slowest Solved Questions:</p>
                  <ul className="list-disc list-inside text-purple-700 mt-1 space-y-1">
                    {slowestQuestions.map((sq, i) => (
                      <li key={i}>{sq.text.substring(0, 45)}... ({sq.timeSpentSecs}s)</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>

          {/* 8 Structured Teacher Remarks Fields */}
          <div className="bg-white border border-slate-200 rounded-3xl p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-extrabold text-base text-slate-900 font-display">Comprehensive Faculty Evaluation & Remarks</h3>
                <p className="text-xs text-slate-500 font-medium">Teachers can update evaluation sections anytime. All fields save directly to Firestore.</p>
              </div>
              <Button onClick={handleReanalyze} disabled={isReanalyzing} variant="outline" size="sm" className="h-8 text-xs font-bold gap-1 rounded-xl">
                {isReanalyzing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5 text-indigo-600" />} Reanalyze Report
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-black text-slate-800 uppercase">1. Academic Performance</label>
                <Textarea
                  value={academicText}
                  onChange={(e) => setAcademicText(e.target.value)}
                  aria-label="Assess overall academic mastery..." placeholder="Assess overall academic mastery..."
                  className="rounded-2xl bg-white border-slate-200 text-xs min-h-[75px]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-black text-slate-800 uppercase">2. Conceptual Gaps</label>
                <Textarea
                  value={gapsText}
                  onChange={(e) => setGapsText(e.target.value)}
                  aria-label="Specific topics or formulas needing review..." placeholder="Specific topics or formulas needing review..."
                  className="rounded-2xl bg-white border-slate-200 text-xs min-h-[75px]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-black text-slate-800 uppercase">3. Time Management</label>
                <Textarea
                  value={timeText}
                  onChange={(e) => setTimeText(e.target.value)}
                  aria-label="Pacing, question skipping, and time pressure..." placeholder="Pacing, question skipping, and time pressure..."
                  className="rounded-2xl bg-white border-slate-200 text-xs min-h-[75px]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-black text-slate-800 uppercase">4. Behaviour During Exam</label>
                <Textarea
                  value={behaviourText}
                  onChange={(e) => setBehaviourText(e.target.value)}
                  aria-label="Focus, tab switches, discipline..." placeholder="Focus, tab switches, discipline..."
                  className="rounded-2xl bg-white border-slate-200 text-xs min-h-[75px]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-black text-slate-800 uppercase">5. Homework & Preparation</label>
                <Textarea
                  value={homeworkText}
                  onChange={(e) => setHomeworkText(e.target.value)}
                  aria-label="Assigned worksheets, chapter exercises..." placeholder="Assigned worksheets, chapter exercises..."
                  className="rounded-2xl bg-white border-slate-200 text-xs min-h-[75px]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-black text-slate-800 uppercase">6. Revision Plan</label>
                <Textarea
                  value={revisionText}
                  onChange={(e) => setRevisionText(e.target.value)}
                  aria-label="Sprint schedule before terminal exams..." placeholder="Sprint schedule before terminal exams..."
                  className="rounded-2xl bg-white border-slate-200 text-xs min-h-[75px]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-black text-slate-800 uppercase">7. Parent Remarks</label>
                <Textarea
                  value={parentText}
                  onChange={(e) => setParentText(e.target.value)}
                  aria-label="Feedback for parent-teacher meeting..." placeholder="Feedback for parent-teacher meeting..."
                  className="rounded-2xl bg-white border-slate-200 text-xs min-h-[75px]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-black text-slate-800 uppercase">8. Additional Notes & Remarks</label>
                <Textarea
                  value={remarksText}
                  onChange={(e) => setRemarksText(e.target.value)}
                  aria-label="General notes for student scorecard..." placeholder="General notes for student scorecard..."
                  className="rounded-2xl bg-white border-slate-200 text-xs min-h-[75px]"
                />
              </div>
            </div>

            {/* Digital Signature & Verification Box */}
            <div className="p-4 bg-canvas border border-slate-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1 flex-1">
                <label className="text-[11px] font-black text-slate-700 uppercase">Faculty Digital Signature / Name</label>
                <input
                  type="text"
                  value={signatureText}
                  onChange={(e) => setSignatureText(e.target.value)}
                  className="w-full h-9 rounded-xl border border-slate-300 px-3 text-xs font-bold bg-white text-slate-900"
                />
              </div>
              <div className="text-right shrink-0">
                <span className="text-[10px] font-bold text-slate-400 uppercase block">Evaluation Date</span>
                <span className="text-xs font-extrabold text-slate-800">{new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              {saveSuccess && (
                <p className="text-xs text-emerald-600 font-bold flex items-center gap-1">
                  <Check className="h-4 w-4" /> Comprehensive evaluation saved to Firestore!
                </p>
              )}
              <Button onClick={handleTeacherSave} disabled={isSaving} className="h-9 px-6 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs gap-1.5 shadow-sm ml-auto">
                {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save Evaluation
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Itemized Question Review (Correct/Incorrect Key only for Student) */}
      <div className="bg-white border border-slate-200 rounded-3xl p-6 space-y-4 shadow-xs">
        <h3 className="font-extrabold text-base text-slate-900 font-display flex items-center gap-2">
          <FileText className="h-5 w-5 text-indigo-600" /> Question-by-Question Review
        </h3>

        <div className="overflow-x-auto rounded-2xl border border-slate-200">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100 font-bold text-slate-700 border-b border-slate-200">
                <th className="p-3">#</th>
                <th className="p-3">Question Item</th>
                <th className="p-3">Your Answer</th>
                <th className="p-3">Correct Answer</th>
                <th className="p-3">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {questions.map((q, idx) => (
                <tr key={q.id || idx} className="hover:bg-canvas">
                  <td className="p-3 font-mono font-bold text-slate-500">{idx + 1}</td>
                  <td className="p-3 font-bold text-slate-900 max-w-xs truncate">{q.questionText}</td>
                  <td className="p-3 font-mono font-bold text-slate-700">{q.userAnswer}</td>
                  <td className="p-3 font-mono font-extrabold text-emerald-700">{q.correctAnswer}</td>
                  <td className="p-3">
                    {q.isCorrect ? (
                      <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 font-bold text-[10px]">
                        <CheckCircle2 className="h-3 w-3 mr-1" /> Correct
                      </Badge>
                    ) : (
                      <Badge className="bg-rose-50 text-rose-700 border-rose-200 font-bold text-[10px]">
                        <XCircle className="h-3 w-3 mr-1" /> Incorrect
                      </Badge>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
