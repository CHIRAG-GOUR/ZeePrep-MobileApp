"use client";

import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useCohorts } from "@/hooks/use-cohorts";
import { Building2, Users, GraduationCap, Plus } from "lucide-react";

export function HierarchyManager() {
  const { data: cohorts = [] } = useCohorts();

  const groupedByGrade = cohorts.reduce((acc, cohort) => {
    if (!acc[cohort.grade]) acc[cohort.grade] = [];
    acc[cohort.grade].push(cohort);
    return acc;
  }, {} as Record<string, typeof cohorts>);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
          <Building2 className="h-6 w-6 text-indigo-500" />
          School Hierarchy
        </h2>
        <Button size="sm"><Plus className="h-4 w-4 mr-1" /> Add Cohort</Button>
      </div>

      {Object.entries(groupedByGrade).sort(([a], [b]) => Number(a) - Number(b)).map(([grade, sections], i) => (
        <motion.div key={grade} initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2">
                <GraduationCap className="h-5 w-5 text-indigo-500" />
                Grade {grade}
                <Badge variant="secondary" className="ml-2">{sections.length} sections</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {sections.sort((a, b) => a.section.localeCompare(b.section)).map((section) => (
                  <div key={section.cohortId} className="rounded-xl border border-slate-200 p-4 hover:shadow-md hover:border-indigo-200 transition-all">
                    <div className="flex items-center justify-between mb-2">
                      <Badge>Section {section.section}</Badge>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-slate-600">
                      <Users className="h-4 w-4 text-slate-400" />
                      <span>{section.studentCount} students</span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      ))}
    </div>
  );
}