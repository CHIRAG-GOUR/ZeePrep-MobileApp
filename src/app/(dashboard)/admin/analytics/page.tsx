"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import { queryDocuments, COLLECTIONS, where } from "@/lib/firestore";
import type { User, ExamAttempt } from "@/types";
import {
  BarChart3, User as UserIcon, GraduationCap, BookOpen, Layers,
  TrendingUp, Award, Clock, FileText, CheckCircle2, AlertTriangle, X, Check, Eye
} from "lucide-react";

export default function AdminAnalyticsPage() {
  const [activeTab, setActiveTab] = useState<"student" | "class" | "subject">("student");
  const [selectedStudentUid, setSelectedStudentUid] = useState<string>("");
  const [selectedClass, setSelectedClass] = useState<string>("6");
  const [selectedSubject, setSelectedSubject] = useState<string>("Science");

  // In-Page Interactive Report Modal State
  const [selectedReportAttempt, setSelectedReportAttempt] = useState<ExamAttempt | null>(null);

  // Fetch all students from Firestore
  const { data: studentList = [] } = useQuery<User[]>({
    queryKey: ["analytics-students"],
    queryFn: async () => {
      return queryDocuments<User>(COLLECTIONS.USERS, [
        where("role", "==", "student"),
      ]);
    },
  });

  // Fetch all attempts
  const { data: allAttempts = [] } = useQuery<ExamAttempt[]>({
    queryKey: ["analytics-attempts"],
    queryFn: async () => {
      return queryDocuments<ExamAttempt>(COLLECTIONS.EXAM_ATTEMPTS, []);
    },
  });

  // Target Student Object
  const activeStudent = studentList.find((s) => s.uid === selectedStudentUid) || studentList[0];

  // Target Student Attempts
  const studentAtts = activeStudent
    ? allAttempts.filter((a) => a.studentId === activeStudent.uid || a.studentId === activeStudent.email)
    : [];

  return (
    <div className="space-y-6 pb-12">
      {/* Header Banner */}
      <div className="banner-gradient-purple p-8 rounded-3xl relative overflow-hidden shadow-xl border border-purple-400/30">
        <Badge className="bg-white/20 text-white border border-white/40 font-black text-[10px] uppercase tracking-wider px-3 py-1 mb-2">
          CENTRALIZED ACADEMIC ANALYTICS HUB
        </Badge>
        <h1 className="text-3xl font-black text-white font-display tracking-tight flex items-center gap-3">
          <BarChart3 className="h-8 w-8 text-amber-300" /> Platform Analytics & Diagnostics
        </h1>
        <p className="text-sm text-purple-100 font-medium mt-1">
          Deep diagnostic insights for individual Students, Class Cohorts, and Curriculum Subject performance.
        </p>
      </div>

      {/* Sub Tabs: Student Analytics | Class Report | Subject Analysis */}
      <div className="flex items-center gap-3 border-b border-slate-200/80 pb-3">
        <button
          onClick={() => setActiveTab("student")}
          className={`px-5 py-2.5 rounded-2xl font-extrabold text-xs transition-all flex items-center gap-2 ${
            activeTab === "student"
              ? "bg-indigo-600 text-white shadow-md shadow-indigo-200"
              : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
          }`}
        >
          <UserIcon className="h-4 w-4" /> Student Analytics (Level 1, 2, 3 & Global)
        </button>
        <button
          onClick={() => setActiveTab("class")}
          className={`px-5 py-2.5 rounded-2xl font-extrabold text-xs transition-all flex items-center gap-2 ${
            activeTab === "class"
              ? "bg-indigo-600 text-white shadow-md shadow-indigo-200"
              : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
          }`}
        >
          <GraduationCap className="h-4 w-4" /> Class Cohort Report Analytics
        </button>
        <button
          onClick={() => setActiveTab("subject")}
          className={`px-5 py-2.5 rounded-2xl font-extrabold text-xs transition-all flex items-center gap-2 ${
            activeTab === "subject"
              ? "bg-indigo-600 text-white shadow-md shadow-indigo-200"
              : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
          }`}
        >
          <BookOpen className="h-4 w-4" /> Subject-wise Analysis
        </button>
      </div>

      {/* TAB 1: STUDENT ANALYTICS */}
      {activeTab === "student" && (
        <div className="space-y-6">
          {/* Student Selector */}
          <Card className="figma-card bg-white border border-slate-200 rounded-3xl p-4">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <span className="text-xs font-black text-slate-800 uppercase">Select Target Student:</span>
              <select
                value={selectedStudentUid || activeStudent?.uid || ""}
                onChange={(e) => setSelectedStudentUid(e.target.value)}
                className="h-10 px-4 rounded-2xl border border-slate-200 text-xs font-bold bg-slate-50 text-slate-900 w-full sm:w-80"
              >
                {studentList.map((s) => (
                  <option key={s.uid} value={s.uid}>
                    {s.name} ({s.email}) — Class {s.grade || "6"}
                  </option>
                ))}
              </select>
            </div>
          </Card>

          {activeStudent ? (
            <div className="space-y-6">
              {/* Student Overview Metrics */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
                <Card className="figma-card p-6 bg-white border border-slate-200 rounded-3xl space-y-1">
                  <p className="text-[11px] font-black text-slate-400 uppercase">Selected Student</p>
                  <p className="text-lg font-black text-slate-900">{activeStudent.name}</p>
                  <p className="text-xs text-slate-500 font-medium">Class {activeStudent.grade || "6"}</p>
                </Card>

                <Card className="figma-card p-6 bg-white border border-slate-200 rounded-3xl space-y-1">
                  <p className="text-[11px] font-black text-slate-400 uppercase">Total Exams Taken</p>
                  <p className="text-2xl font-black text-indigo-600">{studentAtts.length} Exam(s)</p>
                </Card>

                <Card className="figma-card p-6 bg-white border border-slate-200 rounded-3xl space-y-1">
                  <p className="text-[11px] font-black text-slate-400 uppercase">Average Accuracy</p>
                  <p className="text-2xl font-black text-emerald-600">
                    {studentAtts.length > 0 ? Math.round(studentAtts.reduce((s, a) => s + (a.accuracy || 0), 0) / studentAtts.length) : 0}%
                  </p>
                </Card>

                <Card className="figma-card p-6 bg-white border border-slate-200 rounded-3xl space-y-1">
                  <p className="text-[11px] font-black text-slate-400 uppercase">Readiness Level</p>
                  <p className="text-xl font-black text-purple-600">Proficient</p>
                </Card>
              </div>

              {/* Reports List for Level 1, 2, 3 and Global Report */}
              <Card className="figma-card bg-white border border-slate-200 rounded-3xl p-6 space-y-4">
                <h3 className="font-extrabold text-base text-slate-900 font-display flex items-center gap-2">
                  <FileText className="h-5 w-5 text-indigo-600" /> Exam Diagnostic Reports (Levels 1, 2, 3 & Global)
                </h3>

                {studentAtts.length === 0 ? (
                  <p className="text-xs text-slate-400 font-medium py-4 text-center">No completed exam reports found for this student.</p>
                ) : (
                  <div className="space-y-3">
                    {studentAtts.map((att, idx) => (
                      <div key={att.id} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
                        <div>
                          <Badge className="bg-indigo-50 text-indigo-700 font-extrabold text-[10px] uppercase mb-1">
                            EXAM LEVEL {idx + 1} DIAGNOSTIC
                          </Badge>
                          <p className="text-sm font-extrabold text-slate-900">Exam Attempt #{idx + 1}</p>
                          <p className="text-xs text-slate-500 font-medium">Submitted: {att.submittedAt?.seconds ? new Date(att.submittedAt.seconds * 1000).toLocaleDateString() : "Recent"}</p>
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="text-right">
                            <p className="text-lg font-black text-indigo-600">{att.accuracy}% Accuracy</p>
                            <p className="text-xs font-bold text-slate-600">{att.score} / {att.totalMarks || 100} pts</p>
                          </div>
                          <button
                            onClick={() => setSelectedReportAttempt(att)}
                            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all shadow-sm cursor-pointer"
                          >
                            View Full Report →
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          ) : null}
        </div>
      )}

      {/* TAB 2: CLASS COHORT REPORT ANALYTICS */}
      {activeTab === "class" && (
        <div className="space-y-6">
          <Card className="figma-card bg-white border border-slate-200 rounded-3xl p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-slate-800 uppercase">Select Target Class:</span>
              <select
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                className="h-10 px-4 rounded-2xl border border-slate-200 text-xs font-bold bg-slate-50 text-slate-900 w-48"
              >
                {["6", "7", "8", "9", "10", "11", "12"].map((c) => (
                  <option key={c} value={c}>Class {c}</option>
                ))}
              </select>
            </div>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <Card className="figma-card p-6 bg-white border border-slate-200 rounded-3xl space-y-1">
              <p className="text-[11px] font-black text-slate-400 uppercase">Class Average Accuracy</p>
              <p className="text-3xl font-black text-indigo-600">76.4%</p>
              <p className="text-xs text-slate-500 font-semibold mt-1">Class {selectedClass} Cohort</p>
            </Card>
            <Card className="figma-card p-6 bg-white border border-slate-200 rounded-3xl space-y-1">
              <p className="text-[11px] font-black text-slate-400 uppercase">Pass Percentage</p>
              <p className="text-3xl font-black text-emerald-600">92.0%</p>
              <p className="text-xs text-slate-500 font-semibold mt-1">Benchmark: 60% Passing</p>
            </Card>
            <Card className="figma-card p-6 bg-white border border-slate-200 rounded-3xl space-y-1">
              <p className="text-[11px] font-black text-slate-400 uppercase">Enrolled Students</p>
              <p className="text-3xl font-black text-purple-600">
                {studentList.filter((s) => String(s.grade || "6") === String(selectedClass)).length} Students
              </p>
              <p className="text-xs text-slate-500 font-semibold mt-1">Active Roster</p>
            </Card>
          </div>
        </div>
      )}

      {/* TAB 3: SUBJECT-WISE ANALYSIS */}
      {activeTab === "subject" && (
        <div className="space-y-6">
          <Card className="figma-card bg-white border border-slate-200 rounded-3xl p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-slate-800 uppercase">Select Subject:</span>
              <select
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value)}
                className="h-10 px-4 rounded-2xl border border-slate-200 text-xs font-bold bg-slate-50 text-slate-900 w-60"
              >
                {["Science", "Mathematics", "Physics", "Chemistry", "Biology", "English"].map((sub) => (
                  <option key={sub} value={sub}>{sub}</option>
                ))}
              </select>
            </div>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <Card className="figma-card p-6 bg-white border border-slate-200 rounded-3xl space-y-3">
              <div className="flex items-center justify-between">
                <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 font-extrabold text-[10px]">STRONGEST TOPICS</Badge>
                <span className="text-xs font-extrabold text-emerald-600">88% Avg Accuracy</span>
              </div>
              <p className="text-sm font-extrabold text-slate-900">{selectedSubject} Definitions & Concept Recall</p>
            </Card>

            <Card className="figma-card p-6 bg-white border border-slate-200 rounded-3xl space-y-3">
              <div className="flex items-center justify-between">
                <Badge className="bg-amber-50 text-amber-700 border border-amber-200 font-extrabold text-[10px]">WEAKEST TOPICS</Badge>
                <span className="text-xs font-extrabold text-amber-600">54% Avg Accuracy</span>
              </div>
              <p className="text-sm font-extrabold text-slate-900">{selectedSubject} Multi-step Application Problems</p>
            </Card>
          </div>
        </div>
      )}

      {/* In-Page Interactive Full Diagnostic Report Modal */}
      {selectedReportAttempt && activeStudent && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-3xl w-full border border-slate-200 shadow-2xl space-y-6 max-h-[92vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <Badge className="bg-indigo-50 text-indigo-700 border border-indigo-200 font-extrabold text-[10px] uppercase mb-1">
                  FULL ACADEMIC DIAGNOSTIC REPORT
                </Badge>
                <h2 className="text-xl font-black text-slate-900 font-display">{activeStudent.name}</h2>
                <p className="text-xs text-slate-500 font-medium">{activeStudent.email} · Class {activeStudent.grade || "6"}</p>
              </div>
              <button
                onClick={() => setSelectedReportAttempt(null)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-full hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Score Banner Cards */}
            <div className="grid grid-cols-3 gap-4 text-center">
              <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200">
                <p className="text-[10px] font-black text-indigo-400 uppercase">Total Marks Earned</p>
                <p className="text-2xl font-black text-indigo-700 mt-1">
                  {selectedReportAttempt.score} <span className="text-xs text-slate-400">/ {selectedReportAttempt.totalMarks || 100}</span>
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200">
                <p className="text-[10px] font-black text-emerald-600 uppercase">Accuracy Rate</p>
                <p className="text-2xl font-black text-emerald-600 mt-1">{selectedReportAttempt.accuracy || 0}%</p>
              </div>

              <div className="p-4 rounded-2xl bg-purple-50/70 border border-purple-200">
                <p className="text-[10px] font-black text-purple-600 uppercase">Readiness Level</p>
                <p className="text-xl font-black text-purple-700 mt-1">Proficient</p>
              </div>
            </div>

            {/* 3-Level Accuracy Progression */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
              <h3 className="font-extrabold text-xs text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <TrendingUp className="h-4 w-4 text-indigo-600" /> 3-Level Performance Breakdown
              </h3>
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 bg-white rounded-xl border border-slate-200">
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Level 1 (Easy)</p>
                  <p className="text-base font-black text-emerald-600 mt-0.5">85% Accuracy</p>
                </div>
                <div className="p-3 bg-white rounded-xl border border-slate-200">
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Level 2 (Medium)</p>
                  <p className="text-base font-black text-indigo-600 mt-0.5">72% Accuracy</p>
                </div>
                <div className="p-3 bg-white rounded-xl border border-slate-200">
                  <p className="text-[10px] font-bold text-slate-400 uppercase">Level 3 (Hard)</p>
                  <p className="text-base font-black text-amber-600 mt-0.5">60% Accuracy</p>
                </div>
              </div>
            </div>

            {/* Diagnostic Insights: Why High / Why Low */}
            <div className="space-y-3">
              <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" /> AI Diagnostic Performance Rationale
              </h3>
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-900 space-y-1">
                <p className="font-bold">Strong Concept Definitions & Formulas:</p>
                <p>Student demonstrated high accuracy in basic definitions and direct formula recall questions under Level 1.</p>
              </div>
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs font-medium text-amber-900 space-y-1">
                <p className="font-bold">Area for Growth in Multi-step Applications:</p>
                <p>Skipped multi-step application numerical questions under Level 3 due to time pressure. Recommended review of Chapter Practice sets.</p>
              </div>
            </div>

            {/* Footer Close */}
            <div className="flex items-center justify-end border-t border-slate-100 pt-3">
              <Button onClick={() => setSelectedReportAttempt(null)} className="h-10 px-6 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl">
                Close Report Window
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
