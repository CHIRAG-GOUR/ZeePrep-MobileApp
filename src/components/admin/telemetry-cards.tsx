"use client";

import { motion, type Variants } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { AnimatedCounter } from "@/components/shared/animated-counter";
import { useAdminTelemetry } from "@/hooks/use-admin-telemetry";
import { DashboardSkeleton } from "@/components/shared/loading-skeleton";
import { Users, UserCheck, HelpCircle, BookOpen, ClipboardList, Shield, Building2, FileCheck, Award, Zap } from "lucide-react";

const cardMotion: Variants = {
  hidden: { opacity: 0, y: 20 },
  visible: (i: number) => ({ opacity: 1, y: 0, transition: { delay: i * 0.05, duration: 0.3 } }),
};

export function TelemetryCards() {
  const { data, isLoading } = useAdminTelemetry();

  if (isLoading || !data) return <DashboardSkeleton />;

  const cards = [
    { label: "Total Schools", value: data.totalSchools, icon: Building2, color: "text-blue-600", bg: "bg-blue-50 border-blue-200" },
    { label: "Total Teachers", value: data.totalTeachers, icon: UserCheck, color: "text-emerald-600", bg: "bg-emerald-50 border-emerald-200" },
    { label: "Total Students", value: data.totalStudents, icon: Users, color: "text-purple-600", bg: "bg-purple-50 border-purple-200" },
    { label: "Total Exams", value: data.totalExams, icon: ClipboardList, color: "text-indigo-600", bg: "bg-indigo-50 border-indigo-200" },
    { label: "Active Exams", value: data.activeExams, icon: Zap, color: "text-amber-600", bg: "bg-amber-50 border-amber-200" },
    { label: "Question Banks", value: data.totalQuestions, icon: HelpCircle, color: "text-rose-600", bg: "bg-rose-50 border-rose-200" },
    { label: "Reports Generated", value: data.reportsGenerated, icon: FileCheck, color: "text-teal-600", bg: "bg-teal-50 border-teal-200" },
    { label: "Pass Percentage", value: data.passPercentage, icon: Award, color: "text-sky-600", bg: "bg-sky-50 border-sky-200", suffix: "%" },
  ];

  return (
    <motion.div initial="hidden" animate="visible" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card, i) => (
        <motion.div key={card.label} custom={i} variants={cardMotion}>
          <Card className="hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300 border border-slate-200 rounded-3xl bg-white">
            <CardContent className="p-5">
              <div className="flex items-center gap-4">
                <div className={`h-12 w-12 rounded-2xl ${card.bg} border flex items-center justify-center shrink-0`}>
                  <card.icon className={`h-6 w-6 ${card.color}`} />
                </div>
                <div>
                  <div className="text-2xl font-black text-slate-900 font-display">
                    <AnimatedCounter value={card.value} />{card.suffix || ""}
                  </div>
                  <p className="text-xs font-extrabold text-slate-500 uppercase tracking-wider">{card.label}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      ))}
    </motion.div>
  );
}