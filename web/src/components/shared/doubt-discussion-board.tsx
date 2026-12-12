"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { useAuthStore } from "@/stores/auth-store";
import { getDoubts, createDoubt, addReplyToDoubt } from "@/services/doubts.service";
import type { DoubtItem, UserRole } from "@/types";
import {
  MessageSquare,
  Plus,
  CheckCircle2,
  HelpCircle,
  User,
  GraduationCap,
  Send,
  Sparkles,
  Filter,
  Search,
  Clock,
  MessageCircle,
} from "lucide-react";

interface DoubtDiscussionBoardProps {
  defaultGrade?: string;
}

export function DoubtDiscussionBoard({ defaultGrade }: DoubtDiscussionBoardProps) {
  const { user, role } = useAuthStore();
  const queryClient = useQueryClient();

  const [selectedGrade, setSelectedGrade] = useState<string>(defaultGrade || "all");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Post Doubt Modal
  const [isPostOpen, setIsPostOpen] = useState(false);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    subjectName: "Science",
    grade: defaultGrade || "6",
  });

  // Active Doubt Reply State
  const [activeDoubt, setActiveDoubt] = useState<DoubtItem | null>(null);
  const [replyText, setReplyText] = useState("");

  // Query Doubts
  const { data: doubts = [], isLoading } = useQuery<DoubtItem[]>({
    queryKey: ["doubts-list", selectedGrade],
    queryFn: async () => {
      return await getDoubts(selectedGrade);
    },
  });

  // Post Mutation
  const postMutation = useMutation({
    mutationFn: async () => {
      await createDoubt({
        title: formData.title,
        description: formData.description,
        subjectName: formData.subjectName,
        grade: formData.grade,
        studentId: user?.uid || "student-user",
        studentName: user?.name || "Student",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["doubts-list"] });
      setIsPostOpen(false);
      setFormData({
        title: "",
        description: "",
        subjectName: "Science",
        grade: defaultGrade || "6",
      });
    },
  });

  // Reply Mutation
  const replyMutation = useMutation({
    mutationFn: async () => {
      if (!activeDoubt || !replyText.trim()) return;
      await addReplyToDoubt(activeDoubt.id, {
        authorId: user?.uid || "user-id",
        authorName: user?.name || (role === "teacher" ? "Dr. Sharma (Teacher)" : "Student"),
        authorRole: (role as UserRole) || "student",
        message: replyText.trim(),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["doubts-list"] });
      setReplyText("");
      // Refresh active doubt
      if (activeDoubt) {
        getDoubts().then((updated) => {
          const fresh = updated.find((d) => d.id === activeDoubt.id);
          if (fresh) setActiveDoubt(fresh);
        });
      }
    },
  });

  const filteredDoubts = doubts.filter((d) => {
    const matchesSearch =
      !searchQuery ||
      d.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.subjectName.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesSearch;
  });

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black font-display tracking-tight text-slate-900 flex items-center gap-2.5">
            <MessageSquare className="h-7 w-7 text-indigo-600" />
            Live Doubt Clearing Discussion Board
          </h2>
          <p className="text-sm font-semibold text-slate-500 mt-1">
            Post academic doubts on study resources or exams and get step-by-step explanations from teachers.
          </p>
        </div>

        <Button
          onClick={() => setIsPostOpen(true)}
          className="h-11 px-6 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm flex items-center gap-2 shadow-lg shadow-indigo-200"
        >
          <Plus className="h-5 w-5" /> Post New Doubt
        </Button>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white p-4 rounded-3xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1 mr-1">
            <Filter className="h-3.5 w-3.5" /> Grade:
          </span>
          <button
            onClick={() => setSelectedGrade("all")}
            className={`px-4 py-2 rounded-2xl text-xs font-extrabold transition-all ${
              selectedGrade === "all"
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-100"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            All Classes
          </button>
          {["6", "7", "8", "9", "10", "11", "12"].map((g) => (
            <button
              key={g}
              onClick={() => setSelectedGrade(g)}
              className={`px-4 py-2 rounded-2xl text-xs font-extrabold transition-all ${
                selectedGrade === g
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-100"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              Grade {g}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            aria-label="Search doubt questions..." placeholder="Search doubt questions..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 h-10 rounded-2xl bg-canvas border-slate-200 text-xs font-medium"
          />
        </div>
      </div>

      {/* Doubts List */}
      {isLoading ? (
        <div className="p-12 text-center text-slate-500 font-mono font-bold text-sm">
          Loading live doubt discussions...
        </div>
      ) : filteredDoubts.length === 0 ? (
        <div className="bg-white p-12 rounded-3xl border border-slate-200 text-center space-y-3 shadow-xs">
          <div className="h-16 w-16 bg-indigo-50 text-indigo-600 rounded-3xl flex items-center justify-center mx-auto">
            <HelpCircle className="h-8 w-8" />
          </div>
          <h3 className="text-lg font-bold text-slate-800 font-display">No Doubts Posted Yet</h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Have a question about a formula or study resource? Click below to ask your teacher!
          </p>
          <Button
            onClick={() => setIsPostOpen(true)}
            className="rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs"
          >
            Post the First Question
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredDoubts.map((doubt) => {
            const replyCount = doubt.replies?.length || 0;
            const isAnswered = doubt.status === "answered" || replyCount > 0;

            return (
              <Card
                key={doubt.id}
                className="rounded-3xl border border-slate-200 hover:border-indigo-300 transition-all bg-white shadow-xs"
              >
                <CardContent className="p-6 space-y-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1.5 flex-1">
                      <div className="flex items-center gap-2">
                        <Badge
                          variant="outline"
                          className="bg-indigo-50 border-indigo-200 text-indigo-700 font-bold text-xs"
                        >
                          Grade {doubt.grade}
                        </Badge>
                        <Badge variant="secondary" className="text-xs font-bold">
                          {doubt.subjectName}
                        </Badge>
                        {isAnswered ? (
                          <Badge className="bg-emerald-500 text-white font-bold text-xs gap-1">
                            <CheckCircle2 className="h-3 w-3" /> Answered by Teacher
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-amber-600 border-amber-300 bg-amber-50 text-xs font-bold">
                            Open Question
                          </Badge>
                        )}
                      </div>

                      <h3 className="text-base font-extrabold text-slate-900 font-display">{doubt.title}</h3>
                      <p className="text-xs text-slate-600 leading-relaxed">{doubt.description}</p>
                    </div>

                    <Button
                      onClick={() => setActiveDoubt(doubt)}
                      className="rounded-2xl bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 text-slate-700 font-bold text-xs shrink-0 gap-1.5 h-10 px-4"
                    >
                      <MessageCircle className="h-4 w-4" /> Discussion ({replyCount})
                    </Button>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400 font-semibold">
                    <div className="flex items-center gap-1.5">
                      <User className="h-3.5 w-3.5 text-indigo-500" />
                      <span>Posted by {doubt.studentName}</span>
                    </div>

                    {doubt.replies && doubt.replies.length > 0 && (
                      <div className="text-emerald-600 font-bold flex items-center gap-1">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Latest response from {doubt.replies[doubt.replies.length - 1].authorName}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Post New Doubt Modal */}
      <Dialog open={isPostOpen} onOpenChange={setIsPostOpen}>
        <DialogContent className="bg-white border-slate-200 text-slate-900 rounded-3xl p-6 max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-xl font-black font-display text-slate-900 flex items-center gap-2">
              <HelpCircle className="h-5 w-5 text-indigo-600" />
              Ask a Doubt Question
            </DialogTitle>
            <DialogDescription className="text-slate-500 text-xs">
              Your doubt will be posted to the class discussion board for teachers and peers to answer.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              postMutation.mutate();
            }}
            className="space-y-4 py-2"
          >
            <div>
              <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1 block">
                Doubt Title / Summary *
              </Label>
              <Input
                required
                aria-label="e.g. How to balance chemical equations with odd oxygen atoms?" placeholder="e.g. How to balance chemical equations with odd oxygen atoms?"
                value={formData.title}
                onChange={(e) => setFormData((prev) => ({ ...prev, title: e.target.value }))}
                className="rounded-xl border-slate-200 text-xs h-10 font-medium"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1 block">
                  Target Grade *
                </Label>
                <select
                  value={formData.grade}
                  onChange={(e) => setFormData((prev) => ({ ...prev, grade: e.target.value }))}
                  className="w-full h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-800"
                >
                  {["6", "7", "8", "9", "10", "11", "12"].map((g) => (
                    <option key={g} value={g}>
                      Grade {g}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1 block">
                  Subject *
                </Label>
                <Input
                  required
                  aria-label="e.g. Science, Mathematics, Physics" placeholder="e.g. Science, Mathematics, Physics"
                  value={formData.subjectName}
                  onChange={(e) => setFormData((prev) => ({ ...prev, subjectName: e.target.value }))}
                  className="rounded-xl border-slate-200 text-xs h-10 font-medium"
                />
              </div>
            </div>

            <div>
              <Label className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1 block">
                Question Details & Problem Statement *
              </Label>
              <textarea
                required
                rows={3}
                aria-label="Describe your exact doubt or equation you are stuck on..." placeholder="Describe your exact doubt or equation you are stuck on..."
                value={formData.description}
                onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 p-3 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => setIsPostOpen(false)} className="rounded-xl text-xs font-bold">
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={postMutation.isPending}
                className="rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-md"
              >
                {postMutation.isPending ? "Posting..." : "Post Doubt Question"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Discussion & Replies Modal */}
      {activeDoubt && (
        <Dialog open={!!activeDoubt} onOpenChange={() => setActiveDoubt(null)}>
          <DialogContent className="bg-white border-slate-200 text-slate-900 rounded-3xl p-6 max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
            <DialogHeader className="shrink-0 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2 mb-1">
                <Badge variant="outline" className="bg-indigo-50 border-indigo-200 text-indigo-700 font-bold text-xs">
                  Grade {activeDoubt.grade}
                </Badge>
                <Badge variant="secondary" className="text-xs font-bold">
                  {activeDoubt.subjectName}
                </Badge>
              </div>
              <DialogTitle className="text-lg font-extrabold font-display text-slate-900">
                {activeDoubt.title}
              </DialogTitle>
              <DialogDescription className="text-slate-600 text-xs mt-1">
                {activeDoubt.description}
              </DialogDescription>
            </DialogHeader>

            {/* Replies Thread */}
            <div className="flex-1 overflow-y-auto py-4 space-y-3">
              {activeDoubt.replies && activeDoubt.replies.length > 0 ? (
                activeDoubt.replies.map((reply) => (
                  <div
                    key={reply.id}
                    className={`p-4 rounded-2xl border space-y-1.5 ${
                      reply.authorRole === "teacher" || reply.authorRole === "admin"
                        ? "bg-indigo-50/80 border-indigo-200"
                        : "bg-canvas border-slate-200"
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-extrabold text-slate-900 flex items-center gap-1.5">
                        {reply.authorRole === "teacher" ? (
                          <GraduationCap className="h-4 w-4 text-indigo-600" />
                        ) : (
                          <User className="h-4 w-4 text-slate-500" />
                        )}
                        {reply.authorName}
                        {reply.authorRole === "teacher" && (
                          <Badge className="bg-indigo-600 text-white font-bold text-[10px] ml-1">Teacher Solution</Badge>
                        )}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed font-medium">{reply.message}</p>
                  </div>
                ))
              ) : (
                <div className="p-6 text-center text-slate-400 text-xs font-semibold">
                  No replies yet. Be the first to answer this doubt!
                </div>
              )}
            </div>

            {/* Reply Input Box */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                replyMutation.mutate();
              }}
              className="shrink-0 pt-3 border-t border-slate-100 flex items-center gap-2"
            >
              <Input
                required
                aria-label={role === "teacher" ? "Write official teacher solution..." : "Write your response..."} placeholder={role === "teacher" ? "Write official teacher solution..." : "Write your response..."}
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                className="h-10 rounded-2xl bg-canvas border-slate-200 text-xs font-medium flex-1"
              />
              <Button
                type="submit"
                disabled={replyMutation.isPending || !replyText.trim()}
                className="h-10 px-5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs gap-1.5 shadow-sm"
              >
                <Send className="h-3.5 w-3.5" /> Reply
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
