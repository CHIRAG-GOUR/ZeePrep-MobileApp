"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Building2, Users, Plus, Layers, CheckCircle2, Loader2 } from "lucide-react";
import { useClasses } from "@/hooks/use-classes";
import { setDocument, COLLECTIONS } from "@/lib/firestore";
import type { ClassGroup } from "@/types";
import { useToast } from "@/components/ui/toaster";
import { Timestamp } from "firebase/firestore";

export function HierarchyManager() {
  const { data: classes, isLoading, refetch } = useClasses();
  const { toast } = useToast();
  
  const [selectedGrade, setSelectedGrade] = useState<string>("10");
  const [newSectionName, setNewSectionName] = useState<string>("");
  const [newTeacherName, setNewTeacherName] = useState<string>("");
  const [dialogOpen, setDialogOpen] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState(false);

  // All supported grades are always displayed as per requirement
  const availableGrades = [6, 7, 8, 9, 10, 11, 12];

  const handleAddSection = async () => {
    if (!newSectionName.trim()) return;
    setIsSaving(true);
    try {
      const classId = `g${selectedGrade}-${Date.now()}`;
      const newCohort: ClassGroup = {
        id: classId,
        grade: String(selectedGrade),
        section: newSectionName.trim(),
        name: `Grade ${selectedGrade} - ${newSectionName.trim()}`,
        teacherIds: newTeacherName.trim() ? [newTeacherName.trim()] : [], // Mocking teacher assignment logic here
        studentIds: [],
        subjectIds: [],
        createdAt: Timestamp.now(),
      };
      
      await setDocument(COLLECTIONS.CLASSES, classId, newCohort as any);
      toast({ title: "Section Added", description: "Section added successfully!", variant: "success" });
      setNewSectionName("");
      setNewTeacherName("");
      setDialogOpen(false);
      refetch();
    } catch (err) {
      toast({ title: "Error", description: "Failed to add section.", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-12">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-900 font-display flex items-center gap-2">
            <Building2 className="h-6 w-6 text-indigo-600" /> Grade & Section Hierarchy Management
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Displaying all active grades. Add custom sections dynamically to them.
          </p>
        </div>

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button className="h-10 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold gap-1 shadow-md">
              <Plus className="h-4 w-4" /> Add Section to Grade
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md rounded-3xl p-6 bg-white border border-slate-200">
            <DialogHeader>
              <DialogTitle className="font-display font-extrabold text-lg text-slate-900">
                Add New Class Section
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-4 pt-2">
              <div>
                <Label className="text-xs font-bold text-slate-700">Target Grade</Label>
                <Select value={selectedGrade} onValueChange={setSelectedGrade}>
                  <SelectTrigger className="mt-1.5 h-10 rounded-xl bg-canvas border-slate-200 text-xs">
                    <SelectValue placeholder="Select Grade" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableGrades.map((g) => (
                      <SelectItem key={g} value={String(g)}>Grade {g}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Section Name</Label>
                <Input
                  type="text"
                  aria-label="e.g. Section A, Section Gold, Section Alpha..." placeholder="e.g. Section A, Section Gold, Section Alpha..."
                  value={newSectionName}
                  onChange={(e) => setNewSectionName(e.target.value)}
                  className="mt-1.5 h-10 rounded-xl bg-white border-slate-200 text-xs"
                />
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-700">Assigned Teacher Name (Optional)</Label>
                <Input
                  type="text"
                  aria-label="e.g. Dr. Sharma" placeholder="e.g. Dr. Sharma"
                  value={newTeacherName}
                  onChange={(e) => setNewTeacherName(e.target.value)}
                  className="mt-1.5 h-10 rounded-xl bg-white border-slate-200 text-xs"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={isSaving} className="h-9 rounded-xl text-xs font-bold">
                  Cancel
                </Button>
                <Button onClick={handleAddSection} disabled={isSaving} className="h-9 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold">
                  {isSaving ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
                  Save Section
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Grade Cohort Cards */}
      <div className="space-y-6">
        {availableGrades.map((gradeNum) => {
          const gradeSections = (classes || []).filter((c) => String(c.grade) === String(gradeNum));
          return (
            <div key={gradeNum} className="space-y-3">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-xl bg-indigo-600 text-white font-extrabold text-xs flex items-center justify-center shadow-xs">
                  G{gradeNum}
                </div>
                <h3 className="font-extrabold text-lg text-slate-900 font-display">Grade {gradeNum}</h3>
                <Badge variant="secondary" className="text-[10px] font-bold">{gradeSections.length} Sections Active</Badge>
              </div>

              {/* 2-Column Compact Rectangular Section Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {gradeSections.length === 0 ? (
                  <div className="col-span-full p-5 text-center border border-dashed border-slate-200 rounded-2xl bg-canvas/50 text-slate-400 text-xs font-bold">
                    No sections added for this grade yet.
                  </div>
                ) : (
                  gradeSections.map((sec, i) => (
                    <motion.div
                      key={sec.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.05 }}
                    >
                      <div className="figma-card p-5 bg-white border border-slate-200 rounded-2xl flex flex-col justify-between h-36 hover:border-indigo-300 transition-all">
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <h4 className="font-extrabold text-base text-slate-900 font-display">{sec.section}</h4>
                            <Badge className="bg-indigo-50 text-indigo-700 border-indigo-200 font-bold text-[10px]">
                              {sec.subjectIds?.length || 0} Subjects
                            </Badge>
                          </div>
                          <p className="text-xs text-slate-500 font-semibold">Teacher: {sec.teacherIds?.[0] || "Unassigned"}</p>
                        </div>

                        <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
                          <span className="flex items-center gap-1.5 text-slate-700 font-bold">
                            <Users className="h-4 w-4 text-indigo-500" /> {sec.studentIds?.length || 0} Enrolled Students
                          </span>
                          <span className="text-[11px] font-bold text-emerald-600 flex items-center gap-1">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Active
                          </span>
                        </div>
                      </div>
                    </motion.div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}