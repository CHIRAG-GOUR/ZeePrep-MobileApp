"use client";

import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useQuery } from "@tanstack/react-query";
import { queryDocuments, getCollectionCount, COLLECTIONS, inMySchool, where, orderBy, limit } from "@/lib/firestore";
import type { User } from "@/types";
import { Layers, GraduationCap, Users, Shield, BookOpen, Clock } from "lucide-react";

export default function HierarchyPage() {
  const [activeTab, setActiveTab] = useState<"students" | "teachers" | "admins">("students");

  // Staff in full (small); students as a per-class count plus the first names of each class,
  // so a school with tens of thousands of students never downloads them all.
  const PER_CLASS = 50;
  const grades = ["6", "7", "8", "9", "10", "11", "12"];
  const { data: staff = [], isLoading } = useQuery<User[]>({
    queryKey: ["hierarchy-staff"],
    queryFn: () => queryDocuments<User>(COLLECTIONS.USERS, [where("role", "in", ["teacher", "admin", "superadmin"]), ...inMySchool()]),
  });
  const { data: classes = [] } = useQuery<{ grade: string; count: number; students: User[] }[]>({
    queryKey: ["hierarchy-classes"],
    queryFn: () => Promise.all(grades.map(async (g) => {
      const c = [where("role", "==", "student"), where("grade", "==", g), ...inMySchool()];
      const [count, students] = await Promise.all([
        getCollectionCount(COLLECTIONS.USERS, c),
        queryDocuments<User>(COLLECTIONS.USERS, [...c, orderBy("email"), limit(PER_CLASS)]),
      ]);
      return { grade: g, count, students };
    })),
  });
  const teachers = staff.filter((u) => u.role === "teacher");
  const admins = staff.filter((u) => u.role === "admin" || u.role === "superadmin");
  const studentsByGrade: Record<string, User[]> = Object.fromEntries(classes.map((c) => [c.grade, c.students]));
  const countByGrade: Record<string, number> = Object.fromEntries(classes.map((c) => [c.grade, c.count]));
  const studentTotal = classes.reduce((n, c) => n + c.count, 0);

  return (
    <div className="space-y-6 pb-12">
      {/* Header Banner */}
      <div className="banner-gradient-blue p-8 rounded-3xl relative overflow-hidden shadow-xl border border-blue-400/30">
        <Badge className="bg-white/20 text-white border border-white/40 font-black text-[10px] uppercase tracking-wider px-3 py-1 mb-2">
          ACADEMIC HIERARCHY & ORGANIZATIONAL ROSTER
        </Badge>
        <h1 className="text-3xl font-black text-white font-display tracking-tight flex items-center gap-3">
          <Layers className="h-8 w-8 text-amber-300" /> Platform Role Hierarchy
        </h1>
        <p className="text-sm text-blue-100 font-medium mt-1">
          Separated academic view for Students by Class, Teachers by Faculty, and Super Admin System Control.
        </p>
      </div>

      {/* Tabs Bar */}
      <div className="flex items-center gap-2 bg-slate-100/80 p-1.5 rounded-2xl border border-slate-200/80 overflow-x-auto">
        <button
          onClick={() => setActiveTab("students")}
          className={`px-4 py-2 rounded-xl font-extrabold text-xs transition-all flex items-center gap-2 shrink-0 ${
            activeTab === "students"
              ? "bg-indigo-600 text-white shadow-xs"
              : "bg-transparent text-slate-700 hover:bg-slate-200/60"
          }`}
        >
          <GraduationCap className="h-4 w-4" /> Students Hierarchy ({studentTotal})
        </button>
        <button
          onClick={() => setActiveTab("teachers")}
          className={`px-4 py-2 rounded-xl font-extrabold text-xs transition-all flex items-center gap-2 shrink-0 ${
            activeTab === "teachers"
              ? "bg-indigo-600 text-white shadow-xs"
              : "bg-transparent text-slate-700 hover:bg-slate-200/60"
          }`}
        >
          <Users className="h-4 w-4" /> Teachers & Faculty ({teachers.length})
        </button>
        <button
          onClick={() => setActiveTab("admins")}
          className={`px-4 py-2 rounded-xl font-extrabold text-xs transition-all flex items-center gap-2 shrink-0 ${
            activeTab === "admins"
              ? "bg-indigo-600 text-white shadow-xs"
              : "bg-transparent text-slate-700 hover:bg-slate-200/60"
          }`}
        >
          <Shield className="h-4 w-4" /> Super Admins & Administrators ({admins.length})
        </button>
      </div>

      {/* TAB 1: STUDENTS HIERARCHY BY CLASS */}
      {activeTab === "students" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {grades.map((grade) => {
              const gradeStudents = studentsByGrade[grade] || [];
              return (
                <Card key={grade} className="figma-card bg-white border border-slate-200/80 rounded-3xl p-6 space-y-4 shadow-xs">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div>
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-600 block mb-0.5">
                        Academic Class
                      </span>
                      <h3 className="text-lg font-black text-slate-900 font-display">Class {grade}</h3>
                    </div>
                    <span className="text-[11px] font-extrabold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200/80">
                      {countByGrade[grade] ?? gradeStudents.length} Student(s)
                    </span>
                  </div>

                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {gradeStudents.length === 0 ? (
                      <p className="text-xs text-slate-400 font-medium text-center py-4">No registered students in Class {grade}</p>
                    ) : (
                      gradeStudents.map((st) => (
                        <div key={st.uid} className="flex items-center justify-between p-2.5 rounded-2xl bg-canvas border border-slate-100">
                          <div className="flex items-center gap-2.5">
                            <Avatar className="h-7 w-7 border border-indigo-200">
                              <AvatarFallback className="text-[10px] bg-indigo-600 text-white font-black">
                                {st.name?.slice(0, 2).toUpperCase()}
                              </AvatarFallback>
                            </Avatar>
                            <div>
                              <p className="text-xs font-extrabold text-slate-900 line-clamp-1">{st.name}</p>
                              <p className="text-[10px] text-slate-400 font-medium">{st.email}</p>
                            </div>
                          </div>
                          <span className="text-[10px] font-extrabold text-emerald-800 bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 rounded-md">
                            Active
                          </span>
                        </div>
                      ))
                    )}
                    {(countByGrade[grade] ?? 0) > gradeStudents.length && (
                      <p className="text-[10px] text-slate-400 font-bold text-center pt-1">
                        + {(countByGrade[grade] ?? 0) - gradeStudents.length} more — search them on the Users page
                      </p>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: TEACHERS & FACULTY HIERARCHY */}
      {activeTab === "teachers" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {teachers.length === 0 ? (
            <Card className="figma-card p-12 text-center col-span-2 space-y-2">
              <Users className="h-10 w-10 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-700">No Teacher Accounts Registered</p>
            </Card>
          ) : (
            teachers.map((t) => (
              <Card key={t.uid} className="figma-card bg-white border border-slate-200 rounded-3xl p-6 space-y-4">
                <div className="flex items-center gap-4 border-b border-slate-100 pb-4">
                  <Avatar className="h-12 w-12 border-2 border-indigo-600">
                    <AvatarFallback className="text-sm bg-indigo-600 text-white font-black">
                      {t.name?.slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <Badge className="bg-purple-50 text-purple-700 border border-purple-200 font-extrabold text-[10px] uppercase mb-1">
                      FACULTY MEMBER
                    </Badge>
                    <h3 className="text-lg font-black text-slate-900 font-display">{t.name}</h3>
                    <p className="text-xs text-slate-500 font-medium">{t.email}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-2xl bg-canvas border border-slate-100">
                    <p className="text-[10px] font-extrabold text-slate-400 uppercase">Assigned Classes</p>
                    <p className="font-extrabold text-slate-800 mt-0.5">Classes 6, 7, 8, 9, 10</p>
                  </div>
                  <div className="p-3 rounded-2xl bg-canvas border border-slate-100">
                    <p className="text-[10px] font-extrabold text-slate-400 uppercase">Department</p>
                    <p className="font-extrabold text-indigo-700 mt-0.5">Science & Mathematics</p>
                  </div>
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {/* TAB 3: SUPER ADMINS & ADMINISTRATORS */}
      {activeTab === "admins" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {admins.map((adm) => (
            <Card key={adm.uid} className="figma-card bg-white border border-slate-200 rounded-3xl p-6 space-y-4 shadow-sm">
              <div className="flex items-center gap-4 border-b border-slate-100 pb-4">
                <Avatar className="h-12 w-12 border-2 border-amber-500">
                  <AvatarFallback className="text-sm bg-amber-500 text-white font-black">
                    {adm.name?.slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <Badge className="bg-amber-100 text-amber-900 border border-amber-300 font-black text-[10px] uppercase mb-1">
                    {adm.role === "superadmin" ? "SUPER ADMIN CONTROL" : "SYSTEM ADMIN"}
                  </Badge>
                  <h3 className="text-lg font-black text-slate-900 font-display">{adm.name}</h3>
                  <p className="text-xs text-slate-500 font-mono">{adm.email}</p>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-amber-50/60 border border-amber-200 text-xs font-bold text-amber-900">
                Full platform read, write, user credential management, and security audit rights.
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}