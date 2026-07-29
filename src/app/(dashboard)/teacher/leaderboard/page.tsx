"use client";

import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Trophy, Clock, Target, Award, User, Flame } from "lucide-react";
import { motion } from "framer-motion";

interface LeaderboardEntry {
  rank: number;
  studentName: string;
  className: string;
  section: string;
  score: number;
  totalMarks: number;
  timeSpentSecs: number;
  accuracyPercent: number;
  avgQuestionTimeSecs: number;
}

const MOCK_LEADERBOARD: LeaderboardEntry[] = [
  { rank: 1, studentName: "Ananya Iyer", className: "Class 10", section: "Section A", score: 96, totalMarks: 100, timeSpentSecs: 1420, accuracyPercent: 96, avgQuestionTimeSecs: 56 },
  { rank: 2, studentName: "Aarav Sharma", className: "Class 10", section: "Section A", score: 92, totalMarks: 100, timeSpentSecs: 1510, accuracyPercent: 92, avgQuestionTimeSecs: 60 },
  { rank: 3, studentName: "Rohan Verma", className: "Class 10", section: "Section B", score: 88, totalMarks: 100, timeSpentSecs: 1390, accuracyPercent: 88, avgQuestionTimeSecs: 55 },
  { rank: 4, studentName: "Priya Nair", className: "Class 10", section: "Section A", score: 84, totalMarks: 100, timeSpentSecs: 1650, accuracyPercent: 84, avgQuestionTimeSecs: 66 },
  { rank: 5, studentName: "Kabir Mehta", className: "Class 10", section: "Section B", score: 80, totalMarks: 100, timeSpentSecs: 1720, accuracyPercent: 80, avgQuestionTimeSecs: 68 },
];

export default function TeacherLeaderboardPage() {
  const [selectedClass, setSelectedClass] = useState("10");
  const [selectedSection, setSelectedSection] = useState("all");
  const [selectedSubject, setSelectedSubject] = useState("Science");

  const filteredLeaderboard = [...MOCK_LEADERBOARD].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.timeSpentSecs !== b.timeSpentSecs) return a.timeSpentSecs - b.timeSpentSecs;
    if (b.accuracyPercent !== a.accuracyPercent) return b.accuracyPercent - a.accuracyPercent;
    return a.avgQuestionTimeSecs - b.avgQuestionTimeSecs;
  });

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-2xl font-black text-slate-900 font-display flex items-center gap-2">
          <Trophy className="h-6 w-6 text-amber-500" /> Class & Subject Leaderboard
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Rankings computed by Highest Score &gt; Lowest Time &gt; Accuracy &gt; Avg Question Time
        </p>
      </div>

      {/* Filter Bar */}
      <div className="p-4 rounded-3xl bg-white border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 shadow-xs">
        <div>
          <label className="text-[11px] font-bold text-slate-500">Class</label>
          <Select value={selectedClass} onValueChange={setSelectedClass}>
            <SelectTrigger className="mt-1 h-10 rounded-xl bg-slate-50 border-slate-200 text-xs">
              <SelectValue placeholder="Select Class" />
            </SelectTrigger>
            <SelectContent>
              {[6, 7, 8, 9, 10, 11, 12].map((g) => (
                <SelectItem key={g} value={String(g)}>Class {g}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <label className="text-[11px] font-bold text-slate-500">Section</label>
          <Select value={selectedSection} onValueChange={setSelectedSection}>
            <SelectTrigger className="mt-1 h-10 rounded-xl bg-slate-50 border-slate-200 text-xs">
              <SelectValue placeholder="Select Section" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Sections</SelectItem>
              <SelectItem value="Section A">Section A</SelectItem>
              <SelectItem value="Section B">Section B</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div>
          <label className="text-[11px] font-bold text-slate-500">Subject</label>
          <Select value={selectedSubject} onValueChange={setSelectedSubject}>
            <SelectTrigger className="mt-1 h-10 rounded-xl bg-slate-50 border-slate-200 text-xs">
              <SelectValue placeholder="Select Subject" />
            </SelectTrigger>
            <SelectContent>
              {["Science", "Mathematics", "Physics", "Chemistry", "English"].map((s) => (
                <SelectItem key={s} value={s}>{s}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Leaderboard Table Card */}
      <Card className="figma-card">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-100 font-bold text-slate-700 border-b border-slate-200">
                  <th className="p-4">Rank</th>
                  <th className="p-4">Student Candidate</th>
                  <th className="p-4">Class & Section</th>
                  <th className="p-4">Score</th>
                  <th className="p-4">Total Time</th>
                  <th className="p-4">Accuracy</th>
                  <th className="p-4">Avg Q Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {filteredLeaderboard.map((entry, idx) => {
                  const isTop3 = idx < 3;
                  const rankBadge = idx === 0 ? "bg-amber-100 text-amber-900 border-amber-300" : idx === 1 ? "bg-slate-100 text-slate-800 border-slate-300" : idx === 2 ? "bg-orange-100 text-orange-900 border-orange-300" : "bg-slate-50 text-slate-600 border-slate-200";

                  return (
                    <motion.tr
                      key={entry.studentName}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.04 }}
                      className="hover:bg-indigo-50/50 transition-colors"
                    >
                      <td className="p-4 font-black">
                        <span className={`h-8 w-8 rounded-xl border font-mono flex items-center justify-center text-xs ${rankBadge}`}>
                          #{idx + 1}
                        </span>
                      </td>
                      <td className="p-4 font-extrabold text-slate-900 flex items-center gap-2">
                        <div className="h-8 w-8 rounded-xl bg-indigo-50 text-indigo-600 font-bold flex items-center justify-center">
                          <User className="h-4 w-4" />
                        </div>
                        <div>
                          <span>{entry.studentName}</span>
                          {isTop3 && <Badge className="ml-2 text-[9px] bg-amber-50 text-amber-700 border-amber-200 font-extrabold">Top Performer</Badge>}
                        </div>
                      </td>
                      <td className="p-4 font-semibold text-slate-600">{entry.className} ({entry.section})</td>
                      <td className="p-4 font-black text-indigo-600 text-sm font-display">{entry.score} / {entry.totalMarks}</td>
                      <td className="p-4 font-mono font-bold text-slate-700 flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-slate-400" /> {Math.floor(entry.timeSpentSecs / 60)}m {entry.timeSpentSecs % 60}s
                      </td>
                      <td className="p-4 font-extrabold text-emerald-600">{entry.accuracyPercent}%</td>
                      <td className="p-4 font-mono text-slate-500">{entry.avgQuestionTimeSecs}s / Q</td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
