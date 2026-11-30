"use client";

import { motion } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BookOpen, Calculator, FlaskConical, Globe, Book, Laptop, Atom, Lightbulb, Languages, Variable } from "lucide-react";
import { useAuthStore } from "@/stores/auth-store";
import { getAssignedSubjectsForStudent, type StreamType } from "@/lib/streams";

const getSubjectIcon = (name: string) => {
  const n = name.toLowerCase();
  if (n.includes("math")) return Calculator;
  if (n.includes("science")) return FlaskConical;
  if (n.includes("social") || n.includes("history") || n.includes("geo")) return Globe;
  if (n.includes("english")) return Book;
  if (n.includes("hindi") || n.includes("language") || n.includes("sanskrit")) return Languages;
  if (n.includes("computer") || n.includes("it") || n.includes("information")) return Laptop;
  if (n.includes("physics")) return Atom;
  if (n.includes("chemistry")) return FlaskConical;
  if (n.includes("biology")) return Variable;
  if (n.includes("artificial intelligence")) return Lightbulb;
  return BookOpen;
};

const getSubjectTheme = (name: string) => {
  const n = name.toLowerCase();
  if (n.includes("math")) return {
    card: "bg-gradient-to-br from-blue-50 to-blue-100/80 border-blue-200 hover:border-blue-400 hover:shadow-blue-200 hover:shadow-lg",
    iconWrapper: "bg-blue-200 text-blue-700 shadow-sm shadow-blue-200",
    title: "text-blue-950",
    badge: "bg-blue-100/80 text-blue-800 border-blue-300",
    pattern: "radial-gradient(circle at 12px 12px, rgba(59, 130, 246, 0.15) 2px, transparent 0)",
    bgSize: "24px 24px"
  };
  if (n.includes("science") || n.includes("physics") || n.includes("chemistry") || n.includes("biology")) return {
    card: "bg-gradient-to-br from-emerald-50 to-teal-100/80 border-emerald-200 hover:border-emerald-400 hover:shadow-emerald-200 hover:shadow-lg",
    iconWrapper: "bg-emerald-200 text-emerald-700 shadow-sm shadow-emerald-200",
    title: "text-emerald-950",
    badge: "bg-emerald-100/80 text-emerald-800 border-emerald-300",
    pattern: "radial-gradient(circle at 10px 10px, rgba(16, 185, 129, 0.12) 2px, transparent 0)",
    bgSize: "20px 20px"
  };
  if (n.includes("social") || n.includes("history") || n.includes("geo")) return {
    card: "bg-gradient-to-br from-orange-50 to-amber-100/80 border-orange-200 hover:border-orange-400 hover:shadow-orange-200 hover:shadow-lg",
    iconWrapper: "bg-orange-200 text-orange-700 shadow-sm shadow-orange-200",
    title: "text-orange-950",
    badge: "bg-orange-100/80 text-orange-800 border-orange-300",
    pattern: "repeating-linear-gradient(45deg, rgba(249, 115, 22, 0.05) 0px, rgba(249, 115, 22, 0.05) 2px, transparent 2px, transparent 8px)",
    bgSize: "100% 100%"
  };
  if (n.includes("english") || n.includes("language") || n.includes("hindi") || n.includes("sanskrit")) return {
    card: "bg-gradient-to-br from-purple-50 to-fuchsia-100/80 border-purple-200 hover:border-purple-400 hover:shadow-purple-200 hover:shadow-lg",
    iconWrapper: "bg-purple-200 text-purple-700 shadow-sm shadow-purple-200",
    title: "text-purple-950",
    badge: "bg-purple-100/80 text-purple-800 border-purple-300",
    pattern: "radial-gradient(circle at 8px 8px, rgba(168, 85, 247, 0.1) 1.5px, transparent 0)",
    bgSize: "16px 16px"
  };
  if (n.includes("computer") || n.includes("it") || n.includes("information")) return {
    card: "bg-gradient-to-br from-slate-100 to-gray-200/80 border-slate-300 hover:border-slate-500 hover:shadow-slate-300 hover:shadow-lg",
    iconWrapper: "bg-slate-300 text-slate-700 shadow-sm shadow-slate-300",
    title: "text-slate-950",
    badge: "bg-slate-200/80 text-slate-800 border-slate-400",
    pattern: "linear-gradient(90deg, rgba(100, 116, 139, 0.05) 1px, transparent 1px), linear-gradient(0deg, rgba(100, 116, 139, 0.05) 1px, transparent 1px)",
    bgSize: "20px 20px"
  };
  
  return {
    card: "bg-gradient-to-br from-indigo-50 to-indigo-100/80 border-indigo-200 hover:border-indigo-400 hover:shadow-indigo-200 hover:shadow-lg",
    iconWrapper: "bg-indigo-200 text-indigo-700 shadow-sm shadow-indigo-200",
    title: "text-indigo-950",
    badge: "bg-indigo-100/80 text-indigo-800 border-indigo-300",
    pattern: "radial-gradient(circle at 10px 10px, rgba(99, 102, 241, 0.12) 2px, transparent 0)",
    bgSize: "20px 20px"
  };
};

export default function StudentSubjectsPage() {
  const { user } = useAuthStore();
  const studentGrade = (user as unknown as Record<string, unknown>)?.grade || "6";
  const studentStream = ((user as unknown as Record<string, unknown>)?.stream || "pcm") as StreamType;

  const assignedSubjects = getAssignedSubjectsForStudent(String(studentGrade), studentStream);

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-2xl font-black text-slate-900 font-display">My Assigned Subjects</h1>
        <p className="text-xs text-slate-500 mt-1">
          Grade {String(studentGrade)} · Stream: <span className="font-extrabold uppercase text-indigo-600">{String(studentStream)}</span>
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
        {assignedSubjects.map((sub, i) => {
          const Icon = getSubjectIcon(sub.name);
          const theme = getSubjectTheme(sub.name);
          
          return (
          <motion.div
            key={sub.code}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
          >
            <Card className={`figma-card p-0 border rounded-3xl transition-all flex flex-col justify-between h-36 overflow-hidden relative ${theme.card}`}>
              <div 
                className="absolute inset-0 z-0 pointer-events-none"
                style={{
                  backgroundImage: theme.pattern,
                  backgroundSize: theme.bgSize
                }}
              />
              <div className="relative z-10 p-5 h-full flex flex-col justify-between">
                <div className="flex items-center justify-between mb-2">
                  <div className={`h-10 w-10 rounded-2xl font-bold flex items-center justify-center ${theme.iconWrapper}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  {sub.isOptional ? (
                    <Badge variant="outline" className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-lg ${theme.badge}`}>
                      Optional
                    </Badge>
                  ) : (
                    <Badge className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-lg ${theme.badge}`}>
                      Core
                    </Badge>
                  )}
                </div>
                <h3 className={`font-extrabold text-lg font-display ${theme.title}`}>{sub.name}</h3>
              </div>
            </Card>
          </motion.div>
          );
        })}
      </div>
    </div>
  );
}
