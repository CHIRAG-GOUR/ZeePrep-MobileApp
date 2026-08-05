"use client";

import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useQuery } from "@tanstack/react-query";
import { queryDocuments, COLLECTIONS } from "@/lib/firestore";
import { useAuthStore } from "@/stores/auth-store";
import {
  Trophy, Crown, Medal, Flame, Zap, Target, Clock, Sparkles, User, ThumbsUp, Loader2,
} from "lucide-react";
import type { ExamAttempt } from "@/types";

export type LeaderboardSortMode = "score" | "accuracy" | "speed" | "consistency";

export function StudentLeaderboardView() {
  const { user } = useAuthStore();
  const studentGrade = user?.grade || "6";

  const [selectedGrade, setSelectedGrade] = useState<string>(studentGrade);
  const [sortMode, setSortMode] = useState<LeaderboardSortMode>("score");
  const [highFiveCounts, setHighFiveCounts] = useState<Record<string, number>>({});
  const [celebratingId, setCelebratingId] = useState<string | null>(null);

  // Fetch real exam attempts from Firestore
  const { data: attempts = [], isLoading } = useQuery<ExamAttempt[]>({
    queryKey: ["leaderboard-attempts"],
    queryFn: async () => {
      try {
        return await queryDocuments<ExamAttempt>(COLLECTIONS.EXAM_ATTEMPTS);
      } catch {
        return [];
      }
    },
  });

  // Compute aggregated leaderboard entries per student
  const leaderboardList = useMemo(() => {
    if (attempts.length === 0) return [];

    const studentMap: Record<string, {
      studentId: string;
      totalScore: number;
      totalMaxScore: number;
      sumAccuracy: number;
      attemptCount: number;
      totalTimeMs: number;
    }> = {};

    attempts.forEach(att => {
      const id = att.studentId || "Student Candidate";
      if (!studentMap[id]) {
        studentMap[id] = {
          studentId: id,
          totalScore: 0,
          totalMaxScore: 0,
          sumAccuracy: 0,
          attemptCount: 0,
          totalTimeMs: 0,
        };
      }
      studentMap[id].totalScore += att.score || 0;
      studentMap[id].totalMaxScore += att.totalMarks || 100;
      studentMap[id].sumAccuracy += att.accuracy || 0;
      studentMap[id].attemptCount += 1;
      studentMap[id].totalTimeMs += att.totalTimeMs || 60000;
    });

    const entries = Object.values(studentMap).map(s => {
      const avgAccuracy = Math.round(s.sumAccuracy / s.attemptCount);
      const avgTimeSecs = Math.round((s.totalTimeMs / s.attemptCount) / 1000);
      const xp = s.totalScore * 10 + s.attemptCount * 50;
      const consistency = Math.min(100, s.attemptCount * 25 + avgAccuracy / 2);

      return {
        studentId: s.studentId,
        studentName: s.studentId,
        totalScore: s.totalScore,
        accuracy: avgAccuracy,
        avgTimeSecs,
        attemptCount: s.attemptCount,
        xp,
        consistency,
      };
    });

    // Sort based on selected ranking mode
    entries.sort((a, b) => {
      if (sortMode === "score") return b.totalScore - a.totalScore;
      if (sortMode === "accuracy") return b.accuracy - a.accuracy;
      if (sortMode === "speed") return a.avgTimeSecs - b.avgTimeSecs;
      if (sortMode === "consistency") return b.consistency - a.consistency;
      return b.xp - a.xp;
    });

    return entries.map((entry, index) => ({
      ...entry,
      rank: index + 1,
    }));
  }, [attempts, sortMode]);

  const top1 = leaderboardList[0];
  const top2 = leaderboardList[1];
  const top3 = leaderboardList[2];
  const restList = leaderboardList.slice(3);

  const handleHighFive = (id: string) => {
    setHighFiveCounts(prev => ({ ...prev, [id]: (prev[id] || 0) + 1 }));
    setCelebratingId(id);
    setTimeout(() => setCelebratingId(null), 1200);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <Loader2 className="h-8 w-8 text-indigo-600 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-6xl">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-indigo-600 via-purple-600 to-amber-500 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
        <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/20 text-amber-200 font-black text-xs backdrop-blur-md">
              <Sparkles className="h-4 w-4 text-amber-300" /> Class {selectedGrade} Multi-Criteria Ranking
            </div>
            <h1 className="text-3xl sm:text-4xl font-black font-display tracking-tight flex items-center gap-3">
              <Trophy className="h-9 w-9 text-amber-300 drop-shadow-md animate-bounce" />
              Class Leaderboard
            </h1>
            <p className="text-white/80 text-xs sm:text-sm font-medium max-w-lg">
              Real-time student rankings calculated from Cloud Firestore exam attempts.
            </p>
          </div>

          <div className="flex gap-2">
            <Select value={sortMode} onValueChange={(v) => setSortMode(v as LeaderboardSortMode)}>
              <SelectTrigger className="h-10 bg-white/10 text-white border-white/20 rounded-xl text-xs font-bold w-44">
                <SelectValue placeholder="Ranking Mode" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="score">Highest Total Score</SelectItem>
                <SelectItem value="accuracy">Highest Accuracy %</SelectItem>
                <SelectItem value="speed">Fastest Completion</SelectItem>
                <SelectItem value="consistency">Consistency Score</SelectItem>
              </SelectContent>
            </Select>

            <Select value={selectedGrade} onValueChange={setSelectedGrade}>
              <SelectTrigger className="h-10 bg-white/10 text-white border-white/20 rounded-xl text-xs font-bold w-32">
                <SelectValue placeholder="Class" />
              </SelectTrigger>
              <SelectContent>
                {["6", "7", "8", "9", "10", "11", "12"].map(g => (
                  <SelectItem key={g} value={g}>Class {g}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {leaderboardList.length === 0 ? (
        <Card className="figma-card p-10 bg-white border border-slate-200 rounded-3xl text-center">
          <Trophy className="h-12 w-12 text-slate-300 mx-auto mb-3" />
          <p className="text-sm font-bold text-slate-700">No Exam Submissions Recorded</p>
          <p className="text-xs text-slate-500 mt-1">
            Student rankings will appear automatically as candidates complete Class {selectedGrade} examinations.
          </p>
        </Card>
      ) : (
        <>
          {/* Top 3 Podium */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 pt-4">
            {/* Rank #2 */}
            {top2 && (
              <Card className="figma-card p-6 bg-white border border-slate-200 rounded-3xl text-center space-y-3 relative">
                <div className="h-12 w-12 rounded-2xl bg-slate-100 text-slate-700 flex items-center justify-center mx-auto font-black text-lg">
                  #2
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-slate-900">{top2.studentName}</h3>
                  <p className="text-xs font-mono text-indigo-600 font-bold mt-0.5">{top2.totalScore} Points ({top2.accuracy}% Acc)</p>
                </div>
                <Badge className="bg-slate-100 text-slate-700 text-[10px]">Silver Champion</Badge>
              </Card>
            )}

            {/* Rank #1 */}
            {top1 && (
              <Card className="figma-card p-6 bg-gradient-to-b from-amber-50 to-white border-2 border-amber-300 rounded-3xl text-center space-y-3 relative shadow-md -translate-y-2">
                <Crown className="h-8 w-8 text-amber-500 mx-auto animate-pulse" />
                <div>
                  <h3 className="font-extrabold text-lg text-slate-900">{top1.studentName}</h3>
                  <p className="text-xs font-mono text-amber-700 font-black mt-0.5">{top1.totalScore} Points ({top1.accuracy}% Acc)</p>
                </div>
                <Badge className="bg-amber-500 text-white font-black text-[10px]">Gold #1 Leader</Badge>
              </Card>
            )}

            {/* Rank #3 */}
            {top3 && (
              <Card className="figma-card p-6 bg-white border border-slate-200 rounded-3xl text-center space-y-3 relative">
                <div className="h-12 w-12 rounded-2xl bg-amber-100/60 text-amber-800 flex items-center justify-center mx-auto font-black text-lg">
                  #3
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-slate-900">{top3.studentName}</h3>
                  <p className="text-xs font-mono text-purple-600 font-bold mt-0.5">{top3.totalScore} Points ({top3.accuracy}% Acc)</p>
                </div>
                <Badge className="bg-amber-100 text-amber-800 text-[10px]">Bronze Champion</Badge>
              </Card>
            )}
          </div>

          {/* Full Ranking Table */}
          <Card className="figma-card bg-white border border-slate-200 rounded-3xl p-6 space-y-4">
            <h3 className="font-extrabold text-base text-slate-900 font-display flex items-center gap-2">
              <Medal className="h-5 w-5 text-indigo-600" /> Full Class Standings
            </h3>
            <div className="overflow-x-auto rounded-2xl border border-slate-200">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 font-bold text-slate-700 border-b border-slate-200">
                    <th className="p-3">Rank</th>
                    <th className="p-3">Candidate</th>
                    <th className="p-3">Total Score</th>
                    <th className="p-3">Accuracy</th>
                    <th className="p-3">Avg Pacing</th>
                    <th className="p-3">Attempts</th>
                    <th className="p-3">Encourage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {leaderboardList.map((e) => (
                    <tr key={e.studentId} className="hover:bg-slate-50">
                      <td className="p-3 font-mono font-black text-slate-900">#{e.rank}</td>
                      <td className="p-3 font-extrabold text-slate-900 flex items-center gap-2">
                        <div className="h-7 w-7 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
                          <User className="h-4 w-4" />
                        </div>
                        <span>{e.studentName}</span>
                      </td>
                      <td className="p-3 font-black text-indigo-600 font-display">{e.totalScore} pts</td>
                      <td className="p-3 font-bold text-emerald-600">{e.accuracy}%</td>
                      <td className="p-3 font-mono text-slate-600">{e.avgTimeSecs}s / Q</td>
                      <td className="p-3 font-bold text-purple-600">{e.attemptCount} exams</td>
                      <td className="p-3">
                        <Button
                          onClick={() => handleHighFive(e.studentId)}
                          size="sm"
                          variant="ghost"
                          className="h-7 rounded-lg text-[11px] gap-1 font-bold text-slate-600 hover:text-indigo-600"
                        >
                          <ThumbsUp className="h-3 w-3" /> {(highFiveCounts[e.studentId] || 0) > 0 ? highFiveCounts[e.studentId] : "Give Kudos"}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
