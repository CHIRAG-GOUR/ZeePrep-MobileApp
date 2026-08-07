"use client";

import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { useAuthStore } from "@/stores/auth-store";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getStudentStudyResources, logStudentStudyTime } from "@/services/resources.service";
import { ExcelViewer } from "@/components/shared/excel-viewer";
import type { StudyResource, StudyResourceType } from "@/types";
import {
  FileText,
  FileSpreadsheet,
  Video,
  Image as ImageIcon,
  FolderOpen,
  Eye,
  Download,
  Search,
  Clock,
  BookOpen,
  Layers,
  ShieldCheck,
  MessageSquare,
} from "lucide-react";
import { DoubtDiscussionBoard } from "@/components/shared/doubt-discussion-board";
import { CustomVideoPlayer } from "@/components/media/custom-video-player";
import { CustomAudioPlayer } from "@/components/media/custom-audio-player";

export function ResourceBrowser() {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  const studentUid = user?.uid || "";
  const studentGrade = String((user as unknown as Record<string, unknown>)?.grade || "6");

  const userRoleStr = String(user?.role || "");
  const isSuperAdmin =
    userRoleStr === "super_admin" ||
    userRoleStr === "admin" ||
    user?.email === "pa1@skillizee.io" ||
    user?.email === "tech@skillizee.io";

  const [activeTab, setActiveTab] = useState<"materials" | "doubts">("materials");
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>("all");
  const [selectedGradeFilter, setSelectedGradeFilter] = useState<string>(isSuperAdmin ? "all" : studentGrade);
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Active Tool Viewer Modal
  const [activeViewerResource, setActiveViewerResource] = useState<StudyResource | null>(null);

  // Active Study Time Tracking
  const [activeSessionSeconds, setActiveSessionSeconds] = useState<number>(0);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const studentBoard = (user as unknown as Record<string, string>)?.board || "CBSE";
  const studentSection = (user as unknown as Record<string, string>)?.section || "All";
  const studentStream = user?.stream || (user as unknown as Record<string, string>)?.stream || "All";

  // Fetch Resources with Super Admin Exception Access & Strict Assignment Filtering
  const { data: resources = [], isLoading } = useQuery<StudyResource[]>({
    queryKey: ["student-study-resources", studentGrade, selectedGradeFilter, studentBoard, studentSection, studentStream, isSuperAdmin],
    queryFn: async () => {
      const targetGrade = isSuperAdmin ? selectedGradeFilter : studentGrade;
      return await getStudentStudyResources(
        {
          grade: targetGrade,
          board: studentBoard,
          section: studentSection,
          stream: studentStream,
        },
        isSuperAdmin
      );
    },
  });

  // Active Study Timer logic - fixed to avoid synchronous setState re-render loop
  useEffect(() => {
    if (activeViewerResource && studentUid) {
      timerRef.current = setInterval(() => {
        setActiveSessionSeconds((prev) => {
          const next = prev + 1;
          // Log to Firestore every 5 seconds
          if (next % 5 === 0) {
            logStudentStudyTime(
              studentUid,
              activeViewerResource.id,
              activeViewerResource.title,
              studentGrade,
              5
            );
            queryClient.invalidateQueries({ queryKey: ["student-total-study-time"] });
          }
          return next;
        });
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [activeViewerResource, studentUid, studentGrade, queryClient]);

  const handleOpenViewer = (res: StudyResource) => {
    setActiveSessionSeconds(0);
    setActiveViewerResource(res);
  };

  const handleCloseViewer = () => {
    if (activeViewerResource && activeSessionSeconds > 0 && studentUid) {
      const remainder = activeSessionSeconds % 5;
      if (remainder > 0) {
        logStudentStudyTime(
          studentUid,
          activeViewerResource.id,
          activeViewerResource.title,
          studentGrade,
          remainder
        );
        queryClient.invalidateQueries({ queryKey: ["student-total-study-time"] });
      }
    }
    setActiveViewerResource(null);
    setActiveSessionSeconds(0);
  };


  const formatTimer = (totalSecs: number) => {
    const m = Math.floor(totalSecs / 60);
    const s = totalSecs % 60;
    return `${m < 10 ? "0" : ""}${m}m ${s < 10 ? "0" : ""}${s}s`;
  };

  const filteredResources = resources.filter((res) => {
    const matchesType = selectedTypeFilter === "all" || res.resourceType === selectedTypeFilter;
    const matchesSearch =
      !searchQuery ||
      res.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (res.subjectName && res.subjectName.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesType && matchesSearch;
  });

  const getFormatIcon = (type: StudyResourceType) => {
    switch (type) {
      case "pdf":
        return <FileText className="h-6 w-6 text-rose-500" />;
      case "excel":
        return <FileSpreadsheet className="h-6 w-6 text-emerald-500" />;
      case "video":
        return <Video className="h-6 w-6 text-purple-500" />;
      case "image":
        return <ImageIcon className="h-6 w-6 text-amber-500" />;
      default:
        return <BookOpen className="h-6 w-6 text-indigo-500" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Primary Tab Switcher */}
      <div className="flex items-center gap-3 bg-white p-2 rounded-3xl border border-slate-200 w-fit shadow-xs">
        <button
          onClick={() => setActiveTab("materials")}
          className={`px-5 py-2.5 rounded-2xl text-xs font-extrabold transition-all flex items-center gap-2 ${
            activeTab === "materials"
              ? "bg-indigo-600 text-white shadow-md shadow-indigo-200"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <Layers className="h-4 w-4" /> Grade {studentGrade} Study Resources
        </button>
        <button
          onClick={() => setActiveTab("doubts")}
          className={`px-5 py-2.5 rounded-2xl text-xs font-extrabold transition-all flex items-center gap-2 ${
            activeTab === "doubts"
              ? "bg-indigo-600 text-white shadow-md shadow-indigo-200"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <MessageSquare className="h-4 w-4" /> Live Doubt Discussion Board
        </button>
      </div>

      {activeTab === "doubts" ? (
        <DoubtDiscussionBoard defaultGrade={studentGrade} />
      ) : (
        <>
          {/* Top Class Banner */}
          <div className="bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-700 rounded-3xl p-6 text-white shadow-lg relative overflow-hidden">
            <div className="absolute right-0 top-0 bottom-0 w-1/3 opacity-10 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-white to-transparent pointer-events-none" />
            <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 text-white font-extrabold text-xs mb-2 backdrop-blur-xs">
                  <ShieldCheck className="h-3.5 w-3.5" /> {isSuperAdmin ? "Super Admin Exception Access (Grades 6–12)" : `Grade ${studentGrade} Exclusive LMS Portal`}
                </div>
                <h2 className="text-2xl font-black font-display tracking-tight">
                  {isSuperAdmin ? "All Classes Study Resources (Grades 6–12)" : `Grade ${studentGrade} Study Resources`}
                </h2>
                <p className="text-white/80 text-xs mt-1 max-w-xl font-medium">
                  {isSuperAdmin
                    ? "Super Admin elevated access active: Browsing all learning resources across Grades 6 through 12."
                    : `Access textbooks, Excel calculators, video lectures, and revision guides curated specifically for Grade ${studentGrade}.`}
                </p>
              </div>

              {isSuperAdmin ? (
                <div className="bg-white/10 backdrop-blur-md px-4 py-3 rounded-2xl border border-white/20 text-right">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-white/70 block mb-1">Filter Class Access</span>
                  <select
                    value={selectedGradeFilter}
                    onChange={(e) => setSelectedGradeFilter(e.target.value)}
                    className="bg-white text-slate-900 font-extrabold text-xs px-3 py-1.5 rounded-xl border border-white/30 cursor-pointer outline-none shadow-xs"
                  >
                    <option value="all">All Classes (6–12)</option>
                    {["6", "7", "8", "9", "10", "11", "12"].map((g) => (
                      <option key={g} value={g}>Class {g}</option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="bg-white/10 backdrop-blur-md px-4 py-3 rounded-2xl border border-white/20 text-right">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-white/70 block">Target Class</span>
                  <span className="text-lg font-black font-display text-white">Grade {studentGrade} Only</span>
                </div>
              )}
            </div>
          </div>

          {/* Filter & Search Bar */}
          <div className="bg-white p-4 rounded-3xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
              <button
                onClick={() => setSelectedTypeFilter("all")}
                className={`px-4 py-2 rounded-2xl text-xs font-extrabold transition-all ${
                  selectedTypeFilter === "all"
                    ? "bg-indigo-600 text-white shadow-md shadow-indigo-100"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                All Formats ({resources.length})
              </button>
              {[
                { type: "pdf", label: "PDFs" },
                { type: "excel", label: "Excel Sheets" },
                { type: "video", label: "Video Lectures" },
                { type: "image", label: "Images" },
              ].map((t) => (
                <button
                  key={t.type}
                  onClick={() => setSelectedTypeFilter(t.type)}
                  className={`px-4 py-2 rounded-2xl text-xs font-extrabold transition-all ${
                    selectedTypeFilter === t.type
                      ? "bg-indigo-600 text-white shadow-md shadow-indigo-100"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search study resource..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-10 rounded-2xl bg-slate-50 border-slate-200 text-xs font-medium"
              />
            </div>
          </div>

          {/* Resource Cards Grid */}
          {isLoading ? (
            <div className="p-12 text-center text-slate-500 font-mono font-bold text-sm">
              Loading Grade {studentGrade} study resources...
            </div>
          ) : filteredResources.length === 0 ? (
            <div className="bg-white p-12 rounded-3xl border border-slate-200 text-center space-y-3 shadow-xs">
              <div className="h-16 w-16 bg-indigo-50 text-indigo-600 rounded-3xl flex items-center justify-center mx-auto">
                <FolderOpen className="h-8 w-8" />
              </div>
              <h3 className="text-lg font-bold text-slate-800 font-display">No Resources Found for Grade {studentGrade}</h3>
              <p className="text-sm text-slate-500 max-w-md mx-auto">
                Your teachers haven&apos;t uploaded any study materials matching this filter yet. Check back soon!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredResources.map((res, i) => (
                <motion.div
                  key={res.id}
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                >
                  <Card className="rounded-3xl border border-slate-200 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 bg-white overflow-hidden group">
                    <CardContent className="p-6 flex flex-col justify-between h-full space-y-4">
                      <div>
                        <div className="flex items-center justify-between mb-4">
                          <div className="h-12 w-12 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-center">
                            {getFormatIcon(res.resourceType)}
                          </div>
                          <Badge variant="outline" className="bg-indigo-50 border-indigo-200 text-indigo-700 font-extrabold text-xs">
                            Grade {res.grade}
                          </Badge>
                        </div>

                        <h3 className="font-extrabold text-slate-900 text-base font-display group-hover:text-indigo-600 transition-colors line-clamp-2">
                          {res.title}
                        </h3>
                        <p className="text-xs text-slate-500 font-medium mt-1 line-clamp-2">
                          {res.description || `Study material uploaded for ${res.subjectName || "General"}`}
                        </p>
                      </div>

                      <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                        <div className="text-[11px] font-bold text-slate-400">
                          <span>{res.subjectName || "General"}</span>
                          <span className="mx-1.5">·</span>
                          <span className="uppercase">{res.resourceType}</span>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <Button
                            onClick={() => handleOpenViewer(res)}
                            className="h-9 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm"
                          >
                            <Eye className="h-4 w-4" /> Study Now
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Interactive Tool Viewer Modal + Expressive AI Tutor */}
      {activeViewerResource && (
        <Dialog open={!!activeViewerResource} onOpenChange={handleCloseViewer}>
          <DialogContent className="bg-white border-slate-200 text-slate-900 rounded-3xl p-6 max-w-5xl max-h-[92vh] overflow-hidden flex flex-col">
            <DialogHeader className="shrink-0 pb-3 border-b border-slate-100">
              <div className="mb-2 bg-gradient-to-r from-purple-50 to-indigo-50 border border-purple-200/80 p-3 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-xl bg-purple-600 text-white flex items-center justify-center font-bold">
                    <Clock className="h-4 w-4 animate-spin" />
                  </div>
                  <div>
                    <p className="text-xs font-black text-slate-900">Active Study Session Tracking</p>
                    <p className="text-[10px] text-slate-500 font-semibold">Every second spent here is added to your Total Study Time!</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
                  <div className="px-3 py-1.5 rounded-xl bg-purple-600 text-white font-mono font-black text-xs shadow-xs">
                    {formatTimer(activeSessionSeconds)}
                  </div>
                </div>
              </div>

              <DialogTitle className="text-xl font-black font-display text-slate-900 flex items-center justify-between">
                <span className="truncate pr-4">{activeViewerResource.title}</span>
                <Badge variant="outline" className="bg-indigo-50 border-indigo-200 text-indigo-700 font-bold shrink-0">
                  Grade {activeViewerResource.grade}
                </Badge>
              </DialogTitle>
              <DialogDescription className="text-slate-500 text-xs mt-1">
                {activeViewerResource.description || `Studying ${activeViewerResource.subjectName} resource.`}
              </DialogDescription>
            </DialogHeader>

            {/* Viewer Content Area */}
            <div className="flex-1 overflow-y-auto py-4 flex flex-col md:flex-row gap-4 select-none">
              <div className="flex-1 transition-all w-full">
                {activeViewerResource.resourceType === "video" ? (
                  <CustomVideoPlayer
                    src={activeViewerResource.fileUrl}
                    title={activeViewerResource.title}
                    resourceId={activeViewerResource.id}
                    grade={activeViewerResource.grade}
                  />
                ) : (activeViewerResource.resourceType as string) === "audio" ? (
                  <CustomAudioPlayer
                    src={activeViewerResource.fileUrl}
                    title={activeViewerResource.title}
                    resourceId={activeViewerResource.id}
                    grade={activeViewerResource.grade}
                  />
                ) : activeViewerResource.resourceType === "image" ? (
                  <div className="w-full max-h-[500px] rounded-2xl overflow-hidden bg-slate-100 flex items-center justify-center p-4">
                    <img
                      src={activeViewerResource.fileUrl}
                      alt={activeViewerResource.title}
                      onContextMenu={(e) => e.preventDefault()}
                      className="max-h-full object-contain rounded-xl shadow-sm select-none"
                    />
                  </div>
                ) : activeViewerResource.resourceType === "excel" ? (
                  <ExcelViewer fileUrl={activeViewerResource.fileUrl} title={activeViewerResource.title} />
                ) : activeViewerResource.resourceType === "word" ? (
                  <div className="w-full h-[480px] rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 flex flex-col items-center justify-center p-6 text-center">
                    <FileText className="h-12 w-12 text-blue-600 mb-3" />
                    <h4 className="text-sm font-bold text-slate-800">{activeViewerResource.title}</h4>
                    <p className="text-xs text-slate-500 mb-4">{activeViewerResource.fileName || "Word Document File"}</p>
                    <a
                      href={activeViewerResource.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-sm"
                    >
                      Open Document File
                    </a>
                  </div>
                ) : (
                  <div className="w-full h-[500px] rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
                    <iframe
                      src={`${activeViewerResource.fileUrl}#toolbar=0&navpanes=0&scrollbar=0`}
                      className="w-full h-full border-none"
                      title={activeViewerResource.title}
                    />
                  </div>
                )}
              </div>
            </div>

            <DialogFooter className="shrink-0 pt-3 border-t border-slate-100 flex items-center justify-end">
              <Button variant="outline" onClick={handleCloseViewer} className="rounded-2xl text-xs font-bold">
                Finish Study Session
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}