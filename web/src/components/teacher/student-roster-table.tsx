"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import { queryDocuments, COLLECTIONS, where, inMySchool } from "@/lib/firestore";
import { fetchScopedAttempts } from "@/lib/scoped-data";
import { useAuthStore } from "@/stores/auth-store";
import type { User, ExamAttempt } from "@/types";
import { Users, Search, GraduationCap, Award, Clock, FileText, ArrowRight, ExternalLink, X } from "lucide-react";
import Link from "next/link";

export function StudentRosterTable() {
  const [search, setSearch] = useState("");
  const [selectedStudent, setSelectedStudent] = useState<User | null>(null);

  // 1. Fetch real students from Firestore
  const { data: students = [], isLoading: isStudentsLoading } = useQuery<User[]>({
    queryKey: ["teacher-roster-students"],
    queryFn: async () => {
      const docs = await queryDocuments<User>(COLLECTIONS.USERS, [
        where("role", "==", "student"),
        ...inMySchool(),
      ]);
      return docs;
    },
  });

  // 2. Attempts this teacher may see (own exams and assigned grades; rules-scoped)
  const { user } = useAuthStore();
  const { data: allAttempts = [] } = useQuery<ExamAttempt[]>({
    queryKey: ["teacher-roster-attempts", user?.uid],
    queryFn: async () => fetchScopedAttempts<ExamAttempt>(user),
    enabled: !!user?.uid,
  });

  const filteredStudents = students.filter((s) =>
    !search ||
    s.name?.toLowerCase().includes(search.toLowerCase()) ||
    s.email?.toLowerCase().includes(search.toLowerCase())
  );

  // Get attempts for selected student in drawer
  const selectedStudentAtts = selectedStudent
    ? allAttempts.filter((a) => a.studentId === selectedStudent.uid || a.studentId === selectedStudent.email)
    : [];

  return (
    <div className="space-y-4">
      {/* Search Input */}
      <Card className="figma-card bg-white border border-slate-200 rounded-3xl p-4">
        <CardContent className="p-0">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              aria-label="Search students by name or email..." placeholder="Search students by name or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10 h-10 rounded-2xl border-slate-200 text-xs bg-canvas focus:bg-white"
            />
          </div>
        </CardContent>
      </Card>

      {/* Main Roster Table */}
      <Card className="figma-card bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-xs">
        <CardHeader className="border-b border-slate-100 bg-canvas/50 px-6 py-4">
          <CardTitle className="flex items-center justify-between text-base font-extrabold text-slate-900 font-display">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-indigo-600" />
              Active Student Roster
              <Badge variant="secondary" className="ml-2 bg-indigo-50 text-indigo-700 font-bold border border-indigo-200">
                {filteredStudents.length} Students Registered
              </Badge>
            </div>
            <span className="text-xs font-medium text-slate-400">Click any row to open student profile & exam reports</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isStudentsLoading ? (
            <div className="p-8 text-center text-xs text-slate-500 font-bold">Loading real student roster...</div>
          ) : filteredStudents.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <GraduationCap className="h-10 w-10 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-700">No Registered Students Found</p>
              <p className="text-xs text-slate-500">Students who sign up or take exams will automatically appear in this roster.</p>
            </div>
          ) : (
            <Table>
              <TableHeader className="bg-canvas">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="font-black text-xs text-slate-700 uppercase pl-6">Student Profile</TableHead>
                  <TableHead className="font-black text-xs text-slate-700 uppercase">Class / Grade</TableHead>
                  <TableHead className="font-black text-xs text-slate-700 uppercase">Exams Attempted</TableHead>
                  <TableHead className="font-black text-xs text-slate-700 uppercase">Total Score Earned</TableHead>
                  <TableHead className="font-black text-xs text-slate-700 uppercase">Avg Accuracy</TableHead>
                  <TableHead className="font-black text-xs text-slate-700 uppercase">Last Login Telemetry</TableHead>
                  <TableHead className="font-black text-xs text-slate-700 uppercase text-right pr-6">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredStudents.map((student, i) => {
                  const studentAtts = allAttempts.filter(
                    (a) => a.studentId === student.uid || a.studentId === student.email
                  );
                  const attemptCount = studentAtts.length;
                  const totalScore = studentAtts.reduce((sum, a) => sum + (a.score || 0), 0);
                  const totalMaxMarks = studentAtts.reduce((sum, a) => sum + (a.totalMarks || 100), 0);
                  const avgAccuracy = attemptCount > 0
                    ? Math.round(studentAtts.reduce((sum, a) => sum + (a.accuracy || 0), 0) / attemptCount)
                    : 0;

                  const initials = student.name
                    ?.split(" ")
                    .map((n) => n[0])
                    .join("")
                    .toUpperCase()
                    .slice(0, 2) || "ST";

                  const lastLoginStr = student.lastLoginAt?.seconds
                    ? new Date(student.lastLoginAt.seconds * 1000).toLocaleDateString() + " " + new Date(student.lastLoginAt.seconds * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                    : "Never logged in";

                  return (
                    <motion.tr
                      key={student.uid}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.02 }}
                      onClick={() => setSelectedStudent(student)}
                      className="border-b border-slate-100 hover:bg-indigo-50/40 transition-colors cursor-pointer"
                    >
                      <TableCell className="pl-6 py-4">
                        <div className="flex items-center gap-3">
                          <Avatar className="h-9 w-9 border border-indigo-200">
                            <AvatarFallback className="text-xs bg-indigo-600 text-white font-black">{initials}</AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="font-extrabold text-slate-900 text-xs">{student.name}</p>
                            <p className="text-[11px] text-slate-500 font-medium">{student.email}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="bg-canvas font-extrabold text-xs">
                          Class {student.grade || "6"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <span className="font-black text-slate-900 text-xs">{attemptCount} Exam(s)</span>
                      </TableCell>
                      <TableCell>
                        <span className="font-black text-indigo-700 text-xs">
                          {totalScore} <span className="text-[10px] text-slate-400 font-bold">/ {totalMaxMarks || "N/A"} pts</span>
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className="font-black text-emerald-600 text-xs">{avgAccuracy}%</span>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5 text-xs text-slate-600 font-medium">
                          <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span>{lastLoginStr}</span>
                        </div>
                      </TableCell>
                      <TableCell className="pr-6 text-right">
                        <Button variant="outline" size="sm" className="h-8 px-3 text-xs font-bold border-indigo-200 text-indigo-700 hover:bg-indigo-50 rounded-xl gap-1">
                          View Profile <ArrowRight className="h-3.5 w-3.5" />
                        </Button>
                      </TableCell>
                    </motion.tr>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Student Profile Drawer / Modal */}
      {selectedStudent && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-2xl w-full border border-slate-200 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-4">
                <Avatar className="h-14 w-14 border-2 border-indigo-600">
                  <AvatarFallback className="text-base bg-indigo-600 text-white font-black">
                    {selectedStudent.name?.slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <Badge className="bg-indigo-50 text-indigo-700 border border-indigo-200 font-extrabold text-[10px] uppercase mb-1">
                    STUDENT PROFILE & EXAM TELEMETRY
                  </Badge>
                  <h2 className="text-xl font-black text-slate-900 font-display">{selectedStudent.name}</h2>
                  <p className="text-xs text-slate-500 font-medium">{selectedStudent.email}</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedStudent(null)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-full hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Quick Metadata Stats */}
            <div className="grid grid-cols-3 gap-4 text-center">
              <div className="p-3.5 rounded-2xl bg-canvas border border-slate-200">
                <p className="text-[10px] font-black text-slate-400 uppercase">Class & Stream</p>
                <p className="text-sm font-black text-slate-900 mt-0.5">Class {selectedStudent.grade || "6"} ({selectedStudent.stream || "General"})</p>
              </div>
              <div className="p-3.5 rounded-2xl bg-canvas border border-slate-200">
                <p className="text-[10px] font-black text-slate-400 uppercase">Last Login Telemetry</p>
                <p className="text-xs font-extrabold text-indigo-700 mt-1">
                  {selectedStudent.lastLoginAt?.seconds
                    ? new Date(selectedStudent.lastLoginAt.seconds * 1000).toLocaleDateString() + " " + new Date(selectedStudent.lastLoginAt.seconds * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                    : "Never"}
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-canvas border border-slate-200">
                <p className="text-[10px] font-black text-slate-400 uppercase">Total Exams Taken</p>
                <p className="text-base font-black text-emerald-600 mt-0.5">{selectedStudentAtts.length} Exam(s)</p>
              </div>
            </div>

            {/* Direct Action Link to Global Academic Report */}
            <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-200 flex items-center justify-between">
              <div>
                <p className="text-xs font-black text-indigo-900">Student Living Global Academic Report</p>
                <p className="text-[11px] text-indigo-700 font-medium">Aggregated performance profile across all curriculum subjects.</p>
              </div>
              <Link href="/student/global-report" target="_blank">
                <Button className="h-9 px-4 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl gap-1">
                  View Global Report <ExternalLink className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>

            {/* Exams History Table */}
            <div className="space-y-3">
              <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                <FileText className="h-4 w-4 text-indigo-600" /> Completed Examinations History
              </h3>

              {selectedStudentAtts.length === 0 ? (
                <p className="text-xs text-slate-400 font-medium py-4 text-center">No completed examinations recorded yet.</p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {selectedStudentAtts.map((att, idx) => (
                    <div key={att.id} className="p-3.5 rounded-2xl bg-canvas border border-slate-200 flex items-center justify-between">
                      <div>
                        <p className="text-xs font-extrabold text-slate-900">Exam Attempt #{idx + 1}</p>
                        <p className="text-[10px] text-slate-400 font-medium">
                          Submitted: {att.submittedAt?.seconds ? new Date(att.submittedAt.seconds * 1000).toLocaleDateString() : "Recent"}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-black text-indigo-600 text-xs">{att.accuracy}% Accuracy</span>
                        <a href={`/student/results/${att.id}`} target="_blank" className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-[11px] font-bold">
                          View Report →
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}