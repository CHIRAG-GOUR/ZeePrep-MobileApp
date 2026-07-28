"use client";

import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState } from "@/components/shared/empty-state";
import { TableSkeleton } from "@/components/shared/loading-skeleton";
import { useCohorts } from "@/hooks/use-cohorts";
import { Users, Search, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { useState } from "react";

const MOCK_STUDENTS = [
  { uid: "s1", name: "Aarav Sharma", email: "aarav@school.com", role: "student" as const, cohortIds: ["c1"], avgScore: 82, trend: "up" as const },
  { uid: "s2", name: "Priya Patel", email: "priya@school.com", role: "student" as const, cohortIds: ["c1"], avgScore: 91, trend: "up" as const },
  { uid: "s3", name: "Rahul Kumar", email: "rahul@school.com", role: "student" as const, cohortIds: ["c1"], avgScore: 67, trend: "down" as const },
  { uid: "s4", name: "Ananya Singh", email: "ananya@school.com", role: "student" as const, cohortIds: ["c1"], avgScore: 75, trend: "stable" as const },
  { uid: "s5", name: "Dev Gupta", email: "dev@school.com", role: "student" as const, cohortIds: ["c1"], avgScore: 88, trend: "up" as const },
  { uid: "s6", name: "Sneha Reddy", email: "sneha@school.com", role: "student" as const, cohortIds: ["c2"], avgScore: 72, trend: "stable" as const },
];

export function StudentRosterTable() {
  const { data: cohorts } = useCohorts();
  const [selectedCohort, setSelectedCohort] = useState("");
  const [search, setSearch] = useState("");

  const filtered = MOCK_STUDENTS
    .filter((s) => !selectedCohort || s.cohortIds.includes(selectedCohort))
    .filter((s) => !search || s.name.toLowerCase().includes(search.toLowerCase()));

  const TrendIcon = ({ trend }: { trend: string }) => {
    if (trend === "up") return <TrendingUp className="h-4 w-4 text-emerald-500" />;
    if (trend === "down") return <TrendingDown className="h-4 w-4 text-red-500" />;
    return <Minus className="h-4 w-4 text-slate-400" />;
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input placeholder="Search students..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
            </div>
            <Select value={selectedCohort} onValueChange={setSelectedCohort}>
              <SelectTrigger className="w-48"><SelectValue placeholder="All Cohorts" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Cohorts</SelectItem>
                {cohorts?.map((c) => (
                  <SelectItem key={c.cohortId} value={c.cohortId}>Grade {c.grade} - {c.section}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5 text-indigo-500" />
            Student Roster
            <Badge variant="secondary" className="ml-2">{filtered.length} students</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {filtered.length === 0 ? (
            <EmptyState icon={Users} title="No students found" description="Try adjusting your filters" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Cohort</TableHead>
                  <TableHead>Avg Score</TableHead>
                  <TableHead>Trend</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((student, i) => (
                  <motion.tr
                    key={student.uid}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.03 }}
                    className="border-b border-slate-100 hover:bg-slate-50/50"
                  >
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="h-8 w-8">
                          <AvatarFallback className="text-xs">{student.name.split(" ").map((n) => n[0]).join("")}</AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-semibold text-slate-800 text-sm">{student.name}</p>
                          <p className="text-xs text-slate-400">{student.email}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell><Badge variant="outline">{student.cohortIds[0]}</Badge></TableCell>
                    <TableCell><span className="font-bold text-slate-800">{student.avgScore}%</span></TableCell>
                    <TableCell><TrendIcon trend={student.trend} /></TableCell>
                    <TableCell>
                      <Badge variant={student.avgScore >= 80 ? "success" : student.avgScore >= 60 ? "warning" : "destructive"}>
                        {student.avgScore >= 80 ? "On Track" : student.avgScore >= 60 ? "Needs Help" : "At Risk"}
                      </Badge>
                    </TableCell>
                  </motion.tr>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}