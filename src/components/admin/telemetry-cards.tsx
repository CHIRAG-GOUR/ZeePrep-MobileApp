"use client";

import { motion, type Variants } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { AnimatedCounter } from "@/components/shared/animated-counter";
import { useAdminTelemetry } from "@/hooks/use-admin-telemetry";
import { DashboardSkeleton } from "@/components/shared/loading-skeleton";
import { Users, UserCheck, HelpCircle, BookOpen, Layers, ClipboardList } from "lucide-react";

const cardMotion: Variants = {
  hidden: { opacity: 0, y: 20 },
  visible: (i: number) => ({ opacity: 1, y: 0, transition: { delay: i * 0.08, duration: 0.4 } }),
};

export function TelemetryCards() {
  const { data, isLoading } = useAdminTelemetry();

  if (isLoading || !data) return <DashboardSkeleton />;

  const cards = [
    { label: "Total Students", value: data.totalStudents, icon: Users, color: "text-blue-500", bg: "bg-blue-50" },
    { label: "Total Teachers", value: data.totalTeachers, icon: UserCheck, color: "text-emerald-500", bg: "bg-emerald-50" },
    { label: "Questions Bank", value: data.totalQuestions, icon: HelpCircle, color: "text-purple-500", bg: "bg-purple-50" },
    { label: "Subjects", value: data.totalSubjects, icon: BookOpen, color: "text-amber-500", bg: "bg-amber-50" },
    { label: "Cohorts", value: data.totalCohorts, icon: Layers, color: "text-indigo-500", bg: "bg-indigo-50" },
    { label: "Assessments", value: data.totalAssessments, icon: ClipboardList, color: "text-rose-500", bg: "bg-rose-50" },
  ];

  return (
    <motion.div initial="hidden" animate="visible" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {cards.map((card, i) => (
        <motion.div key={card.label} custom={i} variants={cardMotion}>
          <Card className="hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300">
            <CardContent className="p-5">
              <div className="flex items-center gap-4">
                <div className={`h-12 w-12 rounded-xl ${card.bg} flex items-center justify-center`}>
                  <card.icon className={`h-6 w-6 ${card.color}`} />
                </div>
                <div>
                  <div className="text-2xl font-extrabold text-slate-800">
                    <AnimatedCounter value={card.value} />
                  </div>
                  <p className="text-xs text-slate-500">{card.label}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      ))}
    </motion.div>
  );
}