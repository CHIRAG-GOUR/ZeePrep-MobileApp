"use client";

import { motion, type Variants } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { AnimatedCounter } from "@/components/shared/animated-counter";
import { useStudentAnalytics } from "@/hooks/use-student-analytics";
import { useScorePrediction } from "@/hooks/use-score-prediction";
import { DashboardSkeleton } from "@/components/shared/loading-skeleton";
import { SUBJECT_COLORS, getSubjectColor } from "@/lib/constants";
import { formatDuration } from "@/lib/utils";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, AreaChart, Area, PieChart, Pie, Cell,
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
} from "recharts";
import {
  Flame, Clock, BookOpen, Target, TrendingUp, TrendingDown,
  Minus, Award, Zap, Brain, AlertTriangle, ArrowRight, CheckCircle2,
} from "lucide-react";

const cardMotion: Variants = {
  hidden: { opacity: 0, y: 20 },
  visible: (i: number) => ({
    opacity: 1, y: 0,
    transition: { delay: i * 0.08, duration: 0.4, ease: "easeOut" },
  }),
};

export function AnalyticsDashboard() {
  const { data: analytics, isLoading } = useStudentAnalytics();
  const { canPredict, prediction, trend, testsRemaining } = useScorePrediction(analytics?.testHistory || []);

  if (isLoading || !analytics) return <DashboardSkeleton />;

  const trendIcon = trend === "up" ? <TrendingUp className="h-4 w-4 text-emerald-500" /> : trend === "down" ? <TrendingDown className="h-4 w-4 text-red-500" /> : <Minus className="h-4 w-4 text-text-on-light-muted/60" />;

  const masteryData = Object.entries(analytics.subjectMastery).map(([key, value]) => {
    const name = key.replace(/-\d+/, "").replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    return { name, mastery: value, fill: getSubjectColor(name) };
  });

  const historyData = analytics.testHistory.map((t, i) => ({
    test: `Test ${i + 1}`,
    score: t.score,
  }));

  const radarData = Object.entries(analytics.topicMastery).slice(0, 6).map(([key, value]) => ({
    topic: key.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
    mastery: value,
    fullMark: 100,
  }));

  // Identify weak topics (mastery < 70% or lowest 3)
  const weakTopics = Object.entries(analytics.topicMastery)
    .map(([topic, mastery]) => ({ topic, mastery }))
    .filter(t => t.mastery < 75)
    .sort((a, b) => a.mastery - b.mastery)
    .slice(0, 3);

  const stats = [
    { label: "Study Streak", value: analytics.studyStreak, suffix: " days", icon: Flame, color: "text-accent-coral", bg: "bg-accent-coral/10" },
    { label: "Total Sessions", value: analytics.totalSessions, icon: BookOpen, color: "text-ink-mid", bg: "bg-ink-mid/10" },
    { label: "Study Time", value: Math.round(analytics.totalTimeSpent / 3600), suffix: " hrs", icon: Clock, color: "text-accent-violet", bg: "bg-accent-violet/10" },
    { label: "Predicted Score", value: prediction?.predictedScore || 0, suffix: "%", icon: Target, color: "text-ink-deep", bg: "bg-ink-deep/10" },
  ];

  return (
    <motion.div initial="hidden" animate="visible" className="space-y-6">
      {/* Stats Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, i) => (
          <motion.div key={stat.label} custom={i} variants={cardMotion}>
            <Card className="glass-warm card-hover cursor-default">
              <CardContent className="p-5">
                <div className="flex items-center justify-between mb-3">
                  <div className={`h-10 w-10 rounded-xl ${stat.bg} flex items-center justify-center`}>
                    <stat.icon className={`h-5 w-5 ${stat.color}`} />
                  </div>
                  {stat.label === "Predicted Score" && trendIcon}
                </div>
                <div className="text-2xl font-extrabold text-text-on-light">
                  <AnimatedCounter value={stat.value} suffix={stat.suffix || ""} />
                </div>
                <p className="text-xs text-text-on-light-muted mt-1">{stat.label}</p>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Score History */}
        <motion.div custom={4} variants={cardMotion}>
          <Card className="glass-warm">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <Zap className="h-5 w-5 text-accent-sky" />
                  Score Progression
                </CardTitle>
                <Badge variant={trend === "up" ? "success" : trend === "down" ? "destructive" : "secondary"}>
                  {trend === "up" ? "Improving" : trend === "down" ? "Needs Focus" : "Stable"}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={historyData}>
                  <defs>
                    <linearGradient id="scoreGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0A6B52" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#0A6B52" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(6,78,59,0.05)" />
                  <XAxis dataKey="test" tick={{ fontSize: 12, fill: "#4A6B5C" }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: "#4A6B5C" }} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid rgba(6,78,59,0.1)", boxShadow: "0 4px 24px rgba(6,78,59,0.08)", background: "rgba(255,255,255,0.9)", backdropFilter: "blur(16px)" }} />
                  <Area type="monotone" dataKey="score" stroke="#0A6B52" strokeWidth={2.5} fill="url(#scoreGrad)" dot={{ r: 4, fill: "#0A6B52" }} />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </motion.div>

        {/* Subject Mastery */}
        <motion.div custom={5} variants={cardMotion}>
          <Card className="glass-warm">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2">
                <Award className="h-5 w-5 text-accent-gold" />
                Subject Mastery
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={masteryData} layout="vertical" barCategoryGap="25%">
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(6,78,59,0.05)" horizontal={false} />
                  <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 12, fill: "#4A6B5C" }} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 12, fill: "#1C3A2F" }} width={100} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid rgba(6,78,59,0.1)", background: "rgba(255,255,255,0.9)", backdropFilter: "blur(16px)" }} />
                  <Bar dataKey="mastery" radius={[0, 6, 6, 0]} barSize={20}>
                    {masteryData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Radar Chart + Prediction Card */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <motion.div custom={6} variants={cardMotion}>
          <Card className="glass-warm">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2">
                <Brain className="h-5 w-5 text-accent-violet" />
                Topic Proficiency Radar
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={280}>
                <RadarChart data={radarData}>
                  <PolarGrid stroke="rgba(6,78,59,0.1)" />
                  <PolarAngleAxis dataKey="topic" tick={{ fontSize: 11, fill: "#1C3A2F" }} />
                  <PolarRadiusAxis angle={90} domain={[0, 100]} tick={{ fontSize: 10, fill: "#4A6B5C" }} />
                  <Radar name="Mastery" dataKey="mastery" stroke="#7C5CBF" fill="#7C5CBF" fillOpacity={0.25} strokeWidth={2} />
                </RadarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </motion.div>

        {/* Score Prediction */}
        <motion.div custom={7} variants={cardMotion}>
          <Card className="bg-gradient-to-br from-ink-muted to-ink-deep border-0 text-white shadow-lg shadow-ink-deep/20">
            <CardHeader>
              <CardTitle className="text-white flex items-center gap-2">
                <Target className="h-5 w-5" />
                Exam Score Prediction
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {canPredict ? (
                <>
                  <div className="text-center">
                    <div className="text-6xl font-extrabold">
                      <AnimatedCounter value={prediction!.predictedScore} suffix="%" />
                    </div>
                    <p className="text-champagne-deep/80 text-sm mt-2">
                      Margin of error: ±{prediction!.marginOfError}%
                    </p>
                  </div>
                  <div className="space-y-3">
                    <div className="flex justify-between text-sm">
                      <span className="text-champagne-deep/80">Confidence Level</span>
                      <span className="font-semibold text-champagne-deep">High</span>
                    </div>
                    <Progress value={85} className="h-2 bg-black/20" indicatorClassName="bg-champagne-deep" />
                    <div className="flex justify-between text-sm">
                      <span className="text-champagne-deep/80">Based on</span>
                      <span className="font-semibold text-champagne-deep">{analytics.testHistory.length} completed tests</span>
                    </div>
                  </div>
                </>
              ) : (
                <div className="text-center py-8">
                  <div className="text-5xl font-extrabold mb-3 text-champagne-deep">?</div>
                  <p className="text-champagne-deep/80">
                    Complete {testsRemaining} more test{testsRemaining > 1 ? "s" : ""} to unlock your prediction
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>

{/* Bottom Row: Mastery & Focus Areas */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Mastery Progress Bars */}
        <motion.div custom={8} variants={cardMotion} className="h-full">
          <Card className="h-full glass-warm">
            <CardHeader className="pb-2">
              <CardTitle>Topic Mastery Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {Object.keys(analytics.topicMastery).length === 0 && (
                <p className="text-sm text-text-on-light-muted py-4 text-center bg-white/40 rounded-xl border border-glass-border-light border-dashed">Complete a test to see your topic mastery.</p>
              )}
              {Object.entries(analytics.topicMastery).map(([topic, mastery]) => (
                <div key={topic} className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-text-on-light capitalize">{topic.replace(/-/g, " ")}</span>
                    <span className="text-sm font-bold text-text-on-light">{mastery}%</span>
                  </div>
                  <Progress
                    value={mastery}
                    className="h-2 bg-black/5"
                    indicatorClassName={mastery >= 80 ? "bg-ink-mid" : mastery >= 60 ? "bg-accent-gold" : "bg-accent-coral"}
                  />
                </div>
              ))}
            </CardContent>
          </Card>
        </motion.div>

        {/* Focus Areas */}
        <motion.div custom={9} variants={cardMotion} className="h-full">
          <Card className="h-full glass-warm border-accent-coral/20 shadow-sm shadow-accent-coral/10">
            <CardHeader className="pb-2 bg-accent-coral/5 rounded-t-xl">
              <CardTitle className="flex items-center gap-2 text-accent-coral">
                <AlertTriangle className="h-5 w-5 text-accent-coral" />
                Focus Areas & Practice
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-4">
              {weakTopics.length === 0 ? (
                <div className="text-center py-6">
                  <div className="w-12 h-12 bg-ink-mid/10 rounded-full flex items-center justify-center mx-auto mb-3">
                    <CheckCircle2 className="h-6 w-6 text-ink-mid" />
                  </div>
                  <p className="text-sm font-medium text-text-on-light">You're doing great!</p>
                  <p className="text-xs text-text-on-light-muted mt-1">Keep taking tests to identify any blind spots.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  <p className="text-sm text-text-on-light-muted">Based on your recent tests, we recommend reviewing these topics:</p>
                  {weakTopics.map((item, idx) => (
                    <div key={item.topic} className="flex items-start gap-3 p-3 rounded-xl border border-accent-coral/10 bg-accent-coral/5">
                      <div className="w-8 h-8 rounded-lg bg-accent-coral/10 text-accent-coral flex items-center justify-center font-bold text-sm shrink-0">
                        {idx + 1}
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-bold text-text-on-light capitalize">{item.topic.replace(/-/g, " ")}</p>
                        <p className="text-xs text-text-on-light-muted mt-0.5">Mastery: {item.mastery}%</p>
                      </div>
                      <button className="h-8 w-8 rounded-lg hover:bg-accent-coral/10 flex items-center justify-center text-accent-coral transition-colors">
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </motion.div>
  );
}