"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { queryDocuments, updateDocument, COLLECTIONS } from "@/lib/firestore";
import type { User, ExamAttempt } from "@/types";
import { ExamReportView } from "@/components/shared/exam-report-view";
import {
  Activity, ShieldAlert, Clock, Search, CheckCircle2, AlertTriangle, RefreshCw, StopCircle, Eye, Users
} from "lucide-react";

export default function LiveExamMonitorPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [inspectAttempt, setInspectAttempt] = useState<ExamAttempt | null>(null);

  // Fetch real-time attempts with 3-second auto-polling
  const { data: attempts = [], isLoading, isRefetching } = useQuery<ExamAttempt[]>({
    queryKey: ["live-supervisor-attempts"],
    queryFn: async () => {
      return queryDocuments<ExamAttempt>(COLLECTIONS.EXAM_ATTEMPTS, []);
    },
    refetchInterval: 3000,
  });

  // Fetch students for name mapping
  const { data: students = [] } = useQuery<User[]>({
    queryKey: ["supervisor-students"],
    queryFn: async () => {
      return queryDocuments<User>(COLLECTIONS.USERS, []);
    },
  });

  const getStudent = (studentId: string) => {
    return students.find((s) => s.uid === studentId || s.email === studentId);
  };

  const filteredAttempts = attempts.filter((att) => {
    const student = getStudent(att.studentId);
    const matchesSearch =
      !search ||
      att.studentId.toLowerCase().includes(search.toLowerCase()) ||
      (student && student.name?.toLowerCase().includes(search.toLowerCase())) ||
      (att.examId && att.examId.toLowerCase().includes(search.toLowerCase()));

    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "in_progress" && att.status === "in_progress") ||
      (statusFilter === "submitted" && att.status !== "in_progress") ||
      (statusFilter === "flagged" && att.cheatingDetected);

    return matchesSearch && matchesStatus;
  });

  // Force Terminate Student Attempt
  const handleForceTerminate = async (attemptId: string, studentName: string) => {
    if (!confirm(`Are you sure you want to force terminate & submit exam for ${studentName}?`)) return;

    try {
      await updateDocument(COLLECTIONS.EXAM_ATTEMPTS, attemptId, {
        status: "submitted",
        cheatingDetected: true,
        cheatingReason: "Force terminated by Supervisor Teacher",
      });
      queryClient.invalidateQueries({ queryKey: ["live-supervisor-attempts"] });
    } catch (err: unknown) {
      alert("Failed to force terminate exam.");
    }
  };

  const activeCount = attempts.filter((a) => a.status === "in_progress").length;
  const flaggedCount = attempts.filter((a) => a.cheatingDetected).length;

  return (
    <div className="space-y-6 pb-12">
      {/* Header Banner */}
      <div className="banner-gradient-blue p-8 rounded-3xl relative overflow-hidden shadow-xl border border-blue-400/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Badge className="bg-white/20 text-white border border-white/40 font-black text-[10px] uppercase tracking-wider px-3 py-1 mb-2">
            TEACHER LIVE EXAM SUPERVISOR DASHBOARD
          </Badge>
          <h1 className="text-3xl font-black text-white font-display tracking-tight flex items-center gap-3">
            <Activity className="h-8 w-8 text-amber-300 animate-pulse" /> Live Candidate Examination Monitoring
          </h1>
          <p className="text-sm text-blue-100 font-medium mt-1">
            Real-time status feed of active test takers, remaining duration, question progress, and tab-switch warning alerts.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            onClick={() => queryClient.invalidateQueries({ queryKey: ["live-supervisor-attempts"] })}
            variant="outline"
            className="h-10 px-4 rounded-2xl bg-white/10 text-white border-white/30 hover:bg-white/20 font-bold text-xs gap-1.5"
          >
            <RefreshCw className={`h-4 w-4 ${isRefetching ? "animate-spin" : ""}`} /> Auto-Sync Active (3s)
          </Button>
        </div>
      </div>

      {/* Realtime Stats Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <Card className="figma-card p-6 bg-white border border-slate-200 rounded-3xl space-y-1">
          <p className="text-[11px] font-black text-slate-400 uppercase">Live Active Candidates</p>
          <p className="text-3xl font-black text-indigo-600 flex items-center gap-2">
            {activeCount} <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-lg">Active Now</span>
          </p>
        </Card>

        <Card className="figma-card p-6 bg-white border border-slate-200 rounded-3xl space-y-1">
          <p className="text-[11px] font-black text-slate-400 uppercase">Cheating / Flagged Alerts</p>
          <p className="text-3xl font-black text-rose-600 flex items-center gap-2">
            {flaggedCount} <span className="text-xs font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-lg">Violations</span>
          </p>
        </Card>

        <Card className="figma-card p-6 bg-white border border-slate-200 rounded-3xl space-y-1">
          <p className="text-[11px] font-black text-slate-400 uppercase">Total Submissions Tracked</p>
          <p className="text-3xl font-black text-slate-900">{attempts.length} Attempt(s)</p>
        </Card>
      </div>

      {/* Filter & Search Bar */}
      <Card className="figma-card bg-white border border-slate-200 rounded-3xl p-4">
        <CardContent className="p-0 flex flex-col sm:flex-row gap-4 items-center justify-between">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Search by student name, email or exam ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10 h-10 rounded-2xl border-slate-200 text-xs bg-slate-50 focus:bg-white"
            />
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <span className="text-xs font-bold text-slate-600">Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-10 px-4 rounded-2xl border border-slate-200 text-xs font-bold bg-slate-50 text-slate-800"
            >
              <option value="all">All Candidates ({attempts.length})</option>
              <option value="in_progress">Active Now ({activeCount})</option>
              <option value="submitted">Completed Submissions</option>
              <option value="flagged">Flagged Violations ({flaggedCount})</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Live Table */}
      <Card className="figma-card bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-xs">
        <CardHeader className="border-b border-slate-100 bg-slate-50/50 px-6 py-4">
          <CardTitle className="flex items-center justify-between text-base font-extrabold text-slate-900 font-display">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-indigo-600" />
              Live Candidate Examination Feed
              <Badge className="bg-emerald-50 text-emerald-700 font-bold border border-emerald-200">
                Live Auto-Sync
              </Badge>
            </div>
          </CardTitle>
        </CardHeader>

        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-xs text-slate-500 font-bold">Connecting to live examination feed...</div>
          ) : filteredAttempts.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <Activity className="h-10 w-10 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-700">No Candidates Currently Active</p>
              <p className="text-xs text-slate-500">Students taking active exams will appear here in real-time.</p>
            </div>
          ) : (
            <Table>
              <TableHeader className="bg-slate-50">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="font-black text-xs text-slate-700 uppercase pl-6">Student Candidate</TableHead>
                  <TableHead className="font-black text-xs text-slate-700 uppercase">Exam ID / Title</TableHead>
                  <TableHead className="font-black text-xs text-slate-700 uppercase">Exam Status</TableHead>
                  <TableHead className="font-black text-xs text-slate-700 uppercase">Questions Progress</TableHead>
                  <TableHead className="font-black text-xs text-slate-700 uppercase">Anti-Cheat Alert Status</TableHead>
                  <TableHead className="font-black text-xs text-slate-700 uppercase text-right pr-6">Supervisor Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredAttempts.map((att, i) => {
                  const student = getStudent(att.studentId);
                  const name = student?.name || att.studentId;
                  const email = student?.email || att.studentId;
                  const initials = name.slice(0, 2).toUpperCase();
                  const answeredCount = att.answers ? att.answers.length : 0;

                  return (
                    <motion.tr
                      key={att.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.02 }}
                      className="border-b border-slate-100 hover:bg-indigo-50/20 transition-colors"
                    >
                      <TableCell className="pl-6 py-4">
                        <div className="flex items-center gap-3">
                          <Avatar className="h-9 w-9 border border-indigo-200">
                            <AvatarFallback className="text-xs bg-indigo-600 text-white font-black">{initials}</AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="font-extrabold text-slate-900 text-xs">{name}</p>
                            <p className="text-[11px] text-slate-500 font-mono">{email}</p>
                          </div>
                        </div>
                      </TableCell>

                      <TableCell>
                        <Badge variant="outline" className="bg-slate-50 font-mono text-xs font-bold">
                          {att.examId || "Science-Grade-6"}
                        </Badge>
                      </TableCell>

                      <TableCell>
                        {att.status === "in_progress" ? (
                          <Badge className="bg-emerald-100 text-emerald-800 border border-emerald-300 font-extrabold text-[10px] animate-pulse">
                            ACTIVE NOW
                          </Badge>
                        ) : (
                          <Badge className="bg-slate-100 text-slate-700 border border-slate-300 font-bold text-[10px]">
                            SUBMITTED
                          </Badge>
                        )}
                      </TableCell>

                      <TableCell>
                        <span className="font-black text-indigo-700 text-xs">{answeredCount} Questions Answered</span>
                      </TableCell>

                      <TableCell>
                        {att.cheatingDetected ? (
                          <Badge className="bg-rose-100 text-rose-800 border border-rose-300 font-black text-[10px] gap-1">
                            <ShieldAlert className="h-3 w-3 text-rose-600" /> FLAGGED (Tab Switch)
                          </Badge>
                        ) : (
                          <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[10px] gap-1">
                            <CheckCircle2 className="h-3 w-3 text-emerald-600" /> Clean Session
                          </Badge>
                        )}
                      </TableCell>

                      <TableCell className="text-right pr-6">
                        <div className="flex items-center justify-end gap-2">
                          {att.status === "in_progress" && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleForceTerminate(att.id, name)}
                              className="h-8 px-2.5 text-xs font-bold border-rose-200 text-rose-700 hover:bg-rose-50 gap-1 rounded-xl"
                            >
                              <StopCircle className="h-3.5 w-3.5" /> Force Submit
                            </Button>
                          )}
                          <Button
                            onClick={() => setInspectAttempt(att)}
                            variant="ghost"
                            size="sm"
                            className="h-8 px-2.5 text-xs font-bold text-indigo-600 hover:bg-indigo-50 rounded-xl gap-1"
                          >
                            <Eye className="h-3.5 w-3.5" /> Inspect
                          </Button>
                        </div>
                      </TableCell>
                    </motion.tr>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Live Inspection Modal */}
      {inspectAttempt && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-4xl w-full max-h-[90vh] overflow-y-auto shadow-2xl relative space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <Badge className="bg-indigo-100 text-indigo-800 font-extrabold text-[10px] uppercase">LIVE CANDIDATE INSPECTOR</Badge>
                <h2 className="text-xl font-black text-slate-900 mt-1">
                  Candidate Attempt: {getStudent(inspectAttempt.studentId)?.name || inspectAttempt.studentId}
                </h2>
                <p className="text-xs text-slate-500">
                  Email: {inspectAttempt.studentId} · Exam ID: {inspectAttempt.examId}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setInspectAttempt(null)}
                className="h-9 px-3 font-extrabold text-xs rounded-xl"
              >
                Close Inspector
              </Button>
            </div>

            <ExamReportView
              assessmentId={inspectAttempt.id}
              studentName={getStudent(inspectAttempt.studentId)?.name || inspectAttempt.studentId}
              studentRole="teacher"
              examTitle={`Exam ID: ${inspectAttempt.examId}`}
              totalQuestions={inspectAttempt.answers?.length || 25}
              correctCount={inspectAttempt.correctCount || inspectAttempt.score || 0}
              incorrectCount={inspectAttempt.incorrectCount || 0}
              skippedCount={inspectAttempt.skippedCount || 0}
              totalTimeSpentSeconds={Math.round((inspectAttempt.totalTimeMs || 600000) / 1000)}
              cheatingDetected={inspectAttempt.cheatingDetected}
              cheatingReason={inspectAttempt.cheatingReason}
            />
          </div>
        </div>
      )}
    </div>
  );
}
