"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  PlusCircle, BookOpen, Clock, Users, ArrowRight, MoreVertical,
  Pencil, Trash2, Archive, Eye, EyeOff, Loader2,
} from "lucide-react";
import Link from "next/link";
import { useAssessments } from "@/hooks/use-assessments";
import { useAuthStore } from "@/stores/auth-store";
import { updateDocument, deleteDocument, COLLECTIONS } from "@/lib/firestore";
import { useQueryClient } from "@tanstack/react-query";
import type { Exam, ExamStatus } from "@/types";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuTrigger, DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
  DialogDescription, DialogFooter,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const STATUS_STYLES: Record<string, { bg: string; text: string; label: string }> = {
  draft: { bg: "bg-slate-100", text: "text-slate-600", label: "Draft" },
  published: { bg: "bg-emerald-50", text: "text-emerald-700", label: "Published" },
  archived: { bg: "bg-amber-50", text: "text-amber-700", label: "Archived" },
  completed: { bg: "bg-blue-50", text: "text-blue-700", label: "Completed" },
};

import { downloadBulkReportsZip } from "@/lib/bulk-pdf-zip-downloader";
import { Download } from "lucide-react";

export default function TeacherAssessmentsPage() {
  const { data: exams = [], isLoading } = useAssessments();
  const { user } = useAuthStore();
  const qc = useQueryClient();
  const [deleteTarget, setDeleteTarget] = useState<Exam | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [isZipping, setIsZipping] = useState(false);

  const handleBulkZipDownload = async () => {
    setIsZipping(true);
    try {
      const mockReports = [
        { studentName: "Pa1 (Student 1)", rollNumber: "101", className: "10", section: "A", examTitle: "Science Mid-Term", overallScore: "94%", status: "Exemplary", teacherRemarks: "Outstanding conceptual mastery." },
        { studentName: "Aarav Sharma", rollNumber: "102", className: "10", section: "A", examTitle: "Science Mid-Term", overallScore: "88%", status: "Proficient", teacherRemarks: "Great performance, revise Optics." },
        { studentName: "Ananya Gupta", rollNumber: "103", className: "10", section: "A", examTitle: "Science Mid-Term", overallScore: "92%", status: "Exemplary", teacherRemarks: "Excellent analytical precision." },
      ];
      await downloadBulkReportsZip(mockReports, "Class_10A_Science_Reports.zip");
    } finally {
      setIsZipping(false);
    }
  };

  const handleStatusChange = async (examId: string, newStatus: ExamStatus) => {
    setActionLoading(examId);
    try {
      await updateDocument(COLLECTIONS.EXAMS, examId, { status: newStatus });
      qc.invalidateQueries({ queryKey: ["exams"] });
    } catch (err) {
      console.error("Failed to update exam status:", err);
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setActionLoading(deleteTarget.id);
    try {
      await deleteDocument(COLLECTIONS.EXAMS, deleteTarget.id);
      qc.invalidateQueries({ queryKey: ["exams"] });
    } catch (err) {
      console.error("Failed to delete exam:", err);
    } finally {
      setActionLoading(null);
      setDeleteTarget(null);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <Loader2 className="h-8 w-8 text-indigo-600 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 font-display">Exam Management</h1>
          <p className="text-xs text-slate-500 mt-1">Create, edit, publish, and archive your exams</p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            onClick={handleBulkZipDownload}
            disabled={isZipping}
            variant="outline"
            className="h-10 px-4 rounded-xl border border-slate-200 text-slate-800 bg-white hover:bg-slate-50 font-bold text-xs gap-2 shadow-xs"
          >
            <Download className="h-4 w-4 text-emerald-600" />
            {isZipping ? "Creating ZIP..." : "Download Class Reports (.ZIP)"}
          </Button>

          <Link href="/teacher/assessments/create">
            <Button className="h-10 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs gap-1.5 shadow-md">
              <PlusCircle className="h-4 w-4" /> Create New Exam
            </Button>
          </Link>
        </div>
      </div>

      {exams.length === 0 ? (
        <Card className="figma-card p-10 bg-white border border-slate-200 rounded-3xl text-center">
          <BookOpen className="h-10 w-10 text-slate-300 mx-auto mb-3" />
          <p className="text-sm font-bold text-slate-700">No exams created yet</p>
          <p className="text-xs text-slate-500 mt-1">
            Upload questions to your Question Bank first, then create an exam from them.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {exams.map((exam: Exam, i: number) => {
            const subjectTag = exam.subjectIds?.[0] || "General";
            const durationVal = exam.duration || 0;
            const questionCount = exam.questionIds?.length || 0;
            const status = exam.status || "draft";
            const style = STATUS_STYLES[status] || STATUS_STYLES.draft;
            const level = (exam as unknown as Record<string, unknown>).level || "";
            const classIds = exam.classIds || [];

            return (
              <motion.div
                key={exam.id}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.08 }}
              >
                <Card className="figma-card p-6 bg-white border border-slate-200 rounded-3xl hover:border-indigo-300 transition-all flex flex-col justify-between h-60">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Badge className="bg-indigo-50/80 text-indigo-700 border-indigo-200/80 text-[10px] font-extrabold uppercase rounded-md px-2 py-0.5">
                          {subjectTag}
                        </Badge>
                        {classIds.map(cid => (
                          <Badge key={cid} className="bg-slate-100/80 text-slate-700 border-slate-200 text-[10px] font-bold rounded-md px-2 py-0.5">
                            Class {cid.replace("class-", "")}
                          </Badge>
                        ))}
                        {level && (
                          <Badge className="bg-amber-50/80 text-amber-800 border-amber-200 text-[10px] font-extrabold rounded-md px-2 py-0.5">
                            Level {String(level)}
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge className={cn("text-[10px] font-bold border rounded-md px-2 py-0.5", style.bg, style.text)}>
                          {style.label}
                        </Badge>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full">
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-44">
                            {status === "draft" && (
                              <DropdownMenuItem onClick={() => handleStatusChange(exam.id, "published")}>
                                <Eye className="h-4 w-4 mr-2" /> Publish
                              </DropdownMenuItem>
                            )}
                            {status === "published" && (
                              <DropdownMenuItem onClick={() => handleStatusChange(exam.id, "draft")}>
                                <EyeOff className="h-4 w-4 mr-2" /> Unpublish
                              </DropdownMenuItem>
                            )}
                            {status !== "archived" && (
                              <DropdownMenuItem onClick={() => handleStatusChange(exam.id, "archived")}>
                                <Archive className="h-4 w-4 mr-2" /> Archive
                              </DropdownMenuItem>
                            )}
                            {status === "archived" && (
                              <DropdownMenuItem onClick={() => handleStatusChange(exam.id, "draft")}>
                                <Pencil className="h-4 w-4 mr-2" /> Restore to Draft
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onClick={() => setDeleteTarget(exam)}
                              className="text-rose-600 focus:text-rose-700"
                            >
                              <Trash2 className="h-4 w-4 mr-2" /> Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>

                    <div>
                      <h3 className="font-extrabold text-base text-slate-900 font-display leading-snug">{exam.title}</h3>
                      <p className="text-xs text-slate-500 mt-1 line-clamp-2">{exam.description || "No description provided."}</p>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                    <div className="flex items-center gap-3 text-xs font-bold text-slate-600">
                      <span className="flex items-center gap-1"><BookOpen className="h-3.5 w-3.5 text-indigo-500" /> {questionCount} Qs</span>
                      <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5 text-purple-500" /> {durationVal} mins</span>
                    </div>

                    <Link href="/admin/reports">
                      <Button variant="outline" className="h-9 px-3 rounded-xl font-bold text-xs gap-1">
                        View Reports <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                  </div>
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-rose-600">Delete Exam</DialogTitle>
            <DialogDescription>
              Are you sure you want to permanently delete <strong>{deleteTarget?.title}</strong>? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button
              className="bg-rose-600 hover:bg-rose-700 text-white"
              onClick={handleDelete}
              disabled={actionLoading === deleteTarget?.id}
            >
              {actionLoading === deleteTarget?.id ? <Loader2 className="h-4 w-4 animate-spin" /> : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
