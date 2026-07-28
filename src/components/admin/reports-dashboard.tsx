"use client";

import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useAdminTelemetry } from "@/hooks/use-admin-telemetry";
import { useCohorts } from "@/hooks/use-cohorts";
import { useSubjectsQuery } from "@/hooks/use-subjects";
import { GRADES } from "@/lib/constants";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, AreaChart, Area, Legend,
} from "recharts";
import { BarChart3, PieChartIcon, TrendingUp, Activity, Filter, Users, BookOpen } from "lucide-react";

const spring = { type: "spring" as const, stiffness: 220, damping: 26 };
const CHART_COLORS = ["#064E3B", "#0A6B52", "#1A8068", "#38A3D4", "#7C5CBF", "#D4A017", "#E05C4B", "#4A6B5C"];

// Generate mock time-series data
function generateTimeSeriesData() {
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  return days.map((day) => ({
    day,
    tests: Math.floor(Math.random() * 80) + 20,
    avgScore: Math.floor(Math.random() * 30) + 55,
  }));
}

function generateSubjectDistribution() {
  return [
    { name: "Mathematics", value: 320, color: "#064E3B" },
    { name: "Physics", value: 240, color: "#0A6B52" },
    { name: "Chemistry", value: 200, color: "#38A3D4" },
    { name: "Biology", value: 180, color: "#7C5CBF" },
    { name: "English", value: 140, color: "#D4A017" },
  ];
}

function generateGradePerformance() {
  return GRADES.map((grade) => ({
    grade: `Grade ${grade}`,
    avgScore: Math.floor(Math.random() * 25) + 55,
    testsCompleted: Math.floor(Math.random() * 150) + 50,
  }));
}

function generateDifficultyDistribution() {
  return [
    { range: "-3 to -2", count: 45, label: "Very Easy" },
    { range: "-2 to -1", count: 120, label: "Easy" },
    { range: "-1 to 0", count: 280, label: "Medium" },
    { range: "0 to 1", count: 220, label: "Hard" },
    { range: "1 to 2", count: 95, label: "Very Hard" },
    { range: "2 to 3", count: 35, label: "Expert" },
  ];
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload) return null;
  return (
    <div className="glass-warm p-3 !rounded-[12px] text-sm">
      <p className="font-semibold text-ink-deep mb-1">{label}</p>
      {payload.map((entry: any, idx: number) => (
        <p key={idx} className="text-text-on-light-muted">
          <span className="inline-block w-2 h-2 rounded-full mr-2" style={{ background: entry.color }} />
          {entry.name}: <span className="font-mono font-semibold text-text-on-light">{entry.value}</span>
        </p>
      ))}
    </div>
  );
};

export function ReportsDashboard() {
  const { data: telemetry } = useAdminTelemetry();
  const { data: cohorts } = useCohorts();
  const { data: subjects } = useSubjectsQuery();

  const [selectedGrade, setSelectedGrade] = useState<string>("all");
  const [selectedSubject, setSelectedSubject] = useState<string>("all");

  const timeSeriesData = useMemo(() => generateTimeSeriesData(), [selectedGrade, selectedSubject]);
  const subjectData = useMemo(() => generateSubjectDistribution(), []);
  const gradeData = useMemo(() => generateGradePerformance(), [selectedSubject]);
  const difficultyData = useMemo(() => generateDifficultyDistribution(), [selectedSubject]);

  const statCards = [
    { label: "Total Students", value: telemetry?.totalStudents ?? 0, icon: Users },
    { label: "Total Questions", value: telemetry?.totalQuestions ?? 0, icon: BookOpen },
    { label: "Total Assessments", value: telemetry?.totalAssessments ?? 0, icon: Activity },
    { label: "Active Cohorts", value: telemetry?.totalCohorts ?? 0, icon: BarChart3 },
  ];

  return (
    <div className="space-y-6 max-w-[1200px] mx-auto">
      {/* Hero banner */}
      <motion.div
        initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={spring}
        className="w-full rounded-[20px] bg-gradient-to-br from-ink-deep to-ink-mid p-8 text-white"
      >
        <h1 className="font-display text-3xl font-bold mb-1">Reports & Analytics</h1>
        <p className="text-white/70 mb-6">Platform-wide telemetry, student performance, and question bank insights</p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {statCards.map((stat) => (
            <div key={stat.label} className="glass-dark p-4 !rounded-[14px]">
              <div className="flex items-center gap-2 mb-2">
                <stat.icon size={16} className="text-white/70" />
                <span className="text-xs text-white/60">{stat.label}</span>
              </div>
              <p className="font-mono text-2xl font-bold">{stat.value.toLocaleString()}</p>
            </div>
          ))}
        </div>
      </motion.div>

      {/* Filters */}
      <motion.div
        initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: 0.05 }}
        className="flex flex-wrap items-center gap-3"
      >
        <div className="flex items-center gap-2 text-sm text-text-on-light-muted">
          <Filter size={16} />
          <span className="font-semibold">Filters:</span>
        </div>
        <select
          value={selectedGrade}
          onChange={(e) => setSelectedGrade(e.target.value)}
          className="h-9 rounded-full border-2 border-ink-mid/20 bg-[rgba(255,255,255,0.7)] px-4 text-sm text-text-on-light focus:border-ink-mid focus:outline-none"
        >
          <option value="all">All Grades</option>
          {GRADES.map((g) => <option key={g} value={g}>Grade {g}</option>)}
        </select>
        <select
          value={selectedSubject}
          onChange={(e) => setSelectedSubject(e.target.value)}
          className="h-9 rounded-full border-2 border-ink-mid/20 bg-[rgba(255,255,255,0.7)] px-4 text-sm text-text-on-light focus:border-ink-mid focus:outline-none"
        >
          <option value="all">All Subjects</option>
          {subjects?.map((s) => <option key={s.subjectId} value={s.subjectId}>{s.name}</option>)}
        </select>
        {(selectedGrade !== "all" || selectedSubject !== "all") && (
          <button
            onClick={() => { setSelectedGrade("all"); setSelectedSubject("all"); }}
            className="text-xs text-ink-mid hover:underline"
          >
            Clear filters
          </button>
        )}
      </motion.div>

      {/* Charts grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Tests Over Time */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: 0.1 }}>
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <TrendingUp size={18} className="text-ink-mid" />
                <CardTitle className="text-base">Tests Completed This Week</CardTitle>
              </div>
              <CardDescription>Daily test volume and average scores</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={280}>
                <AreaChart data={timeSeriesData}>
                  <defs>
                    <linearGradient id="colorTests" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#064E3B" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#064E3B" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(6,78,59,0.08)" />
                  <XAxis dataKey="day" tick={{ fontSize: 12, fill: "#4A6B5C" }} />
                  <YAxis tick={{ fontSize: 12, fill: "#4A6B5C" }} />
                  <Tooltip content={<CustomTooltip />} />
                  <Area type="monotone" dataKey="tests" stroke="#064E3B" fill="url(#colorTests)" strokeWidth={2} name="Tests" />
                  <Area type="monotone" dataKey="avgScore" stroke="#D4A017" fill="none" strokeWidth={2} strokeDasharray="4 4" name="Avg Score" />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </motion.div>

        {/* Subject Distribution */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: 0.15 }}>
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <PieChartIcon size={18} className="text-ink-mid" />
                <CardTitle className="text-base">Questions by Subject</CardTitle>
              </div>
              <CardDescription>Distribution across the question bank</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie
                    data={subjectData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {subjectData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                  <Legend
                    formatter={(value) => <span className="text-xs text-text-on-light-muted">{value}</span>}
                  />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </motion.div>

        {/* Grade Performance */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: 0.2 }}>
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <BarChart3 size={18} className="text-ink-mid" />
                <CardTitle className="text-base">Performance by Grade</CardTitle>
              </div>
              <CardDescription>Average scores across grade levels</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={gradeData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(6,78,59,0.08)" />
                  <XAxis dataKey="grade" tick={{ fontSize: 11, fill: "#4A6B5C" }} />
                  <YAxis tick={{ fontSize: 12, fill: "#4A6B5C" }} domain={[0, 100]} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="avgScore" fill="#064E3B" radius={[6, 6, 0, 0]} name="Avg Score" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </motion.div>

        {/* Difficulty Distribution */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: 0.25 }}>
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Activity size={18} className="text-ink-mid" />
                <CardTitle className="text-base">Question Difficulty Spread</CardTitle>
              </div>
              <CardDescription>IRT difficulty parameter distribution</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={difficultyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(6,78,59,0.08)" />
                  <XAxis dataKey="range" tick={{ fontSize: 10, fill: "#4A6B5C" }} />
                  <YAxis tick={{ fontSize: 12, fill: "#4A6B5C" }} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="count" name="Questions" radius={[6, 6, 0, 0]}>
                    {difficultyData.map((_, idx) => (
                      <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
