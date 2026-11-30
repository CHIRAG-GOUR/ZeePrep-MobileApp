"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { promoteClassBatch } from "@/lib/batch-session-promoter";
import { ArrowRight, CheckCircle2, ShieldAlert, Sparkles } from "lucide-react";

interface BatchPromotionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function BatchPromotionModal({ isOpen, onClose, onSuccess }: BatchPromotionModalProps) {
  const [currentClass, setCurrentClass] = useState("9");
  const [targetClass, setTargetClass] = useState("10");
  const [currentSession, setCurrentSession] = useState("2025-2026");
  const [newSession, setNewSession] = useState("2026-2027");
  const [isPromoting, setIsPromoting] = useState(false);
  const [result, setResult] = useState<any>(null);

  const handlePromote = async () => {
    setIsPromoting(true);
    setResult(null);
    try {
      const res = await promoteClassBatch(
        "CCWS",
        currentClass,
        targetClass,
        currentSession,
        newSession
      );
      setResult(res);
      onSuccess();
    } catch (err: any) {
      console.error("[BatchPromotionModal] Error:", err);
    } finally {
      setIsPromoting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-lg bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-2xl">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-indigo-100 flex items-center justify-center text-indigo-600">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-lg font-black text-slate-900">
                1-Click Batch Session Promotion
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                End-of-year batch promotion for Cambridge Court Group Of Schools
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {result ? (
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 text-center space-y-3 my-2">
            <CheckCircle2 className="h-10 w-10 text-emerald-600 mx-auto" />
            <h3 className="text-base font-extrabold text-emerald-900">
              Promotion Batch Successful!
            </h3>
            <p className="text-xs text-emerald-700 font-medium">
              Successfully promoted <strong>{result.promotedCount} students</strong> from Class {result.fromClass} ({result.fromSession}) to <strong>Class {result.toClass} ({result.toSession})</strong>.
            </p>
            <Button
              onClick={() => {
                setResult(null);
                onClose();
              }}
              className="mt-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs rounded-xl px-6"
            >
              Done
            </Button>
          </div>
        ) : (
          <div className="space-y-5 py-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-600">Current Class Grade</label>
                <select
                  value={currentClass}
                  onChange={(e) => {
                    setCurrentClass(e.target.value);
                    setTargetClass(String(Number(e.target.value) + 1));
                  }}
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 font-bold text-xs text-slate-800"
                >
                  {["6", "7", "8", "9", "10", "11"].map((c) => (
                    <option key={c} value={c}>Class {c}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-600">Promote To Target Grade</label>
                <select
                  value={targetClass}
                  onChange={(e) => setTargetClass(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 font-bold text-xs text-slate-800"
                >
                  {["7", "8", "9", "10", "11", "12"].map((c) => (
                    <option key={c} value={c}>Class {c}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-600">Current Academic Session</label>
                <input
                  type="text"
                  value={currentSession}
                  onChange={(e) => setCurrentSession(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 font-bold text-xs text-slate-800"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-600">New Academic Session</label>
                <input
                  type="text"
                  value={newSession}
                  onChange={(e) => setNewSession(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-slate-50 border border-slate-200 font-bold text-xs text-slate-800"
                />
              </div>
            </div>

            <div className="bg-indigo-50/80 border border-indigo-100 p-4 rounded-2xl flex items-center justify-between text-xs font-bold text-indigo-950">
              <span className="flex items-center gap-2">
                Class {currentClass} ({currentSession})
              </span>
              <ArrowRight className="h-4 w-4 text-indigo-600" />
              <span className="text-indigo-700">
                Class {targetClass} ({newSession})
              </span>
            </div>
          </div>
        )}

        {!result && (
          <DialogFooter className="gap-2 sm:gap-0 pt-2">
            <Button
              variant="outline"
              onClick={onClose}
              className="h-10 px-4 border-slate-200 text-slate-600 font-bold text-xs rounded-xl"
            >
              Cancel
            </Button>
            <Button
              onClick={handlePromote}
              disabled={isPromoting}
              className="h-10 px-6 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs rounded-xl gap-2"
            >
              {isPromoting ? "Promoting Batch..." : "Execute 1-Click Promotion"}
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
