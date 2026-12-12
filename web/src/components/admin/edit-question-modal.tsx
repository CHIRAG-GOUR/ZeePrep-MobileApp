"use client";

import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { setDocument, COLLECTIONS } from "@/lib/firestore";
import type { Question } from "@/types";
import { Check, Loader2, AlertCircle } from "lucide-react";

interface EditQuestionModalProps {
  question: Question | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function EditQuestionModal({ question, isOpen, onClose, onSuccess }: EditQuestionModalProps) {
  const [questionText, setQuestionText] = useState("");
  const [optionA, setOptionA] = useState("");
  const [optionB, setOptionB] = useState("");
  const [optionC, setOptionC] = useState("");
  const [optionD, setOptionD] = useState("");
  const [correctAnswer, setCorrectAnswer] = useState("A");
  const [explanation, setExplanation] = useState("");
  const [marks, setMarks] = useState(4);
  const [negativeMarks, setNegativeMarks] = useState(1);
  const [chapter, setChapter] = useState("");
  const [topic, setTopic] = useState("");
  const [learningOutcome, setLearningOutcome] = useState("");
  const [skill, setSkill] = useState("");
  const [bloomsTaxonomy, setBloomsTaxonomy] = useState("");
  const [difficultyLevel, setDifficultyLevel] = useState<"1" | "2" | "3">("1");

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (question) {
      setQuestionText(question.questionText || "");
      setOptionA(question.options?.[0]?.text || "");
      setOptionB(question.options?.[1]?.text || "");
      setOptionC(question.options?.[2]?.text || "");
      setOptionD(question.options?.[3]?.text || "");
      setCorrectAnswer(
        typeof question.correctAnswer === "string" ? question.correctAnswer : "A"
      );
      setExplanation(question.explanation || "");
      setMarks(question.marks || 4);
      setNegativeMarks(question.negativeMarks || 1);
      setChapter(question.chapterId || "");
      setTopic(question.topicId || "");
      setLearningOutcome(question.learningOutcome || "");
      setSkill(question.skill || "");
      setBloomsTaxonomy(question.bloomsTaxonomy || "");
      setDifficultyLevel(String(question.difficulty || 1) as any);
    }
  }, [question]);

  const handleSave = async () => {
    if (!question?.id) return;
    setErrorMsg(null);

    // Validation
    if (!questionText.trim()) {
      setErrorMsg("Question text cannot be empty.");
      return;
    }
    if (!optionA.trim() || !optionB.trim() || !optionC.trim() || !optionD.trim()) {
      setErrorMsg("All four options (A, B, C, D) are required.");
      return;
    }

    setIsSaving(true);
    try {
      const updatedQuestion: Partial<Question> = {
        questionText: questionText.trim(),
        options: [
          { id: "A", text: optionA.trim() },
          { id: "B", text: optionB.trim() },
          { id: "C", text: optionC.trim() },
          { id: "D", text: optionD.trim() },
        ],
        correctAnswer,
        explanation: explanation.trim(),
        marks: Number(marks),
        negativeMarks: Number(negativeMarks),
        chapterId: chapter.trim(),
        topicId: topic.trim(),
        learningOutcome: learningOutcome.trim(),
        skill: skill.trim(),
        bloomsTaxonomy: bloomsTaxonomy.trim() as any,
        difficulty: Number(difficultyLevel) as any,
        updatedAt: new Date().toISOString() as any,
      };

      // Version Safety: Editing updates the Question Bank document.
      // Historical exams retain their original question snapshots created at exam creation time.
      await setDocument(COLLECTIONS.QUESTIONS, question.id, updatedQuestion);
      setIsSaving(false);
      onSuccess();
      onClose();
    } catch (err: any) {
      console.error("Failed to save question edit:", err);
      setErrorMsg(err?.message || "Failed to save question changes.");
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto rounded-3xl p-6">
        <DialogHeader>
          <DialogTitle className="font-display font-extrabold text-base text-slate-900">
            Edit Question & Academic Metadata
          </DialogTitle>
        </DialogHeader>

        {errorMsg && (
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
            {errorMsg}
          </div>
        )}

        <div className="space-y-4 py-2 text-xs font-bold text-slate-700">
          <div>
            <Label className="text-xs font-bold">Question Text</Label>
            <Textarea
              value={questionText}
              onChange={(e) => setQuestionText(e.target.value)}
              className="mt-1 font-sans text-xs rounded-xl"
              rows={3}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label className="text-xs font-bold">Option A</Label>
              <Input value={optionA} onChange={(e) => setOptionA(e.target.value)} className="mt-1 h-10 rounded-xl" />
            </div>
            <div>
              <Label className="text-xs font-bold">Option B</Label>
              <Input value={optionB} onChange={(e) => setOptionB(e.target.value)} className="mt-1 h-10 rounded-xl" />
            </div>
            <div>
              <Label className="text-xs font-bold">Option C</Label>
              <Input value={optionC} onChange={(e) => setOptionC(e.target.value)} className="mt-1 h-10 rounded-xl" />
            </div>
            <div>
              <Label className="text-xs font-bold">Option D</Label>
              <Input value={optionD} onChange={(e) => setOptionD(e.target.value)} className="mt-1 h-10 rounded-xl" />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label className="text-xs font-bold">Correct Option</Label>
              <Select value={correctAnswer} onValueChange={setCorrectAnswer}>
                <SelectTrigger className="mt-1 h-10 rounded-xl bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="A">Option A</SelectItem>
                  <SelectItem value="B">Option B</SelectItem>
                  <SelectItem value="C">Option C</SelectItem>
                  <SelectItem value="D">Option D</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs font-bold">Marks</Label>
              <Input type="number" value={marks} onChange={(e) => setMarks(Number(e.target.value))} className="mt-1 h-10 rounded-xl" />
            </div>

            <div>
              <Label className="text-xs font-bold">Negative Marks</Label>
              <Input type="number" value={negativeMarks} onChange={(e) => setNegativeMarks(Number(e.target.value))} className="mt-1 h-10 rounded-xl" />
            </div>
          </div>

          <div>
            <Label className="text-xs font-bold">Explanation</Label>
            <Textarea value={explanation} onChange={(e) => setExplanation(e.target.value)} className="mt-1 font-sans text-xs rounded-xl" rows={2} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs font-bold">Chapter</Label>
              <Input value={chapter} onChange={(e) => setChapter(e.target.value)} className="mt-1 h-10 rounded-xl" />
            </div>
            <div>
              <Label className="text-xs font-bold">Topic</Label>
              <Input value={topic} onChange={(e) => setTopic(e.target.value)} className="mt-1 h-10 rounded-xl" />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label className="text-xs font-bold">Learning Outcome</Label>
              <Input value={learningOutcome} onChange={(e) => setLearningOutcome(e.target.value)} aria-label="e.g. Concept Recall" placeholder="e.g. Concept Recall" className="mt-1 h-10 rounded-xl" />
            </div>
            <div>
              <Label className="text-xs font-bold">Skill</Label>
              <Input value={skill} onChange={(e) => setSkill(e.target.value)} aria-label="e.g. Problem Solving" placeholder="e.g. Problem Solving" className="mt-1 h-10 rounded-xl" />
            </div>
            <div>
              <Label className="text-xs font-bold">Bloom's Taxonomy</Label>
              <Input value={bloomsTaxonomy} onChange={(e) => setBloomsTaxonomy(e.target.value)} aria-label="e.g. Apply" placeholder="e.g. Apply" className="mt-1 h-10 rounded-xl" />
            </div>
          </div>
        </div>

        <DialogFooter className="pt-3 border-t border-slate-100">
          <Button variant="outline" onClick={onClose} disabled={isSaving} className="rounded-xl h-10">
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isSaving} className="rounded-xl h-10 bg-indigo-600 hover:bg-indigo-500 text-white font-bold">
            {isSaving ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Saving Changes...</> : "Save Question"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
