"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useAdaptiveTest } from "@/hooks/use-adaptive-test";
import { useUIStore } from "@/stores/ui-store";
import { cn } from "@/lib/utils";
import { Clock, CheckCircle2, XCircle, ArrowRight, Brain, BarChart3, Zap, Target } from "lucide-react";

const spring = { type: "spring" as const, stiffness: 220, damping: 26 };
const entrance = { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: spring };

export function TestInterface({ assessmentId }: { assessmentId: string }) {
  const {
    questions, currentQuestionIndex, answers, status, currentTheta,
    startTest, submitAnswer,
  } = useAdaptiveTest();
  const { setTestMode } = useUIStore();
  const [selectedOption, setSelectedOption] = useState<string | null>(null);

  // Toggle test mode on mount/unmount
  useEffect(() => {
    setTestMode(true);
    return () => setTestMode(false);
  }, [setTestMode]);

  // --- IDLE: Start Screen ---
  if (status === "idle") {
    return (
      <div className="flex items-center justify-center min-h-[80vh]">
        <motion.div {...entrance} className="max-w-md w-full">
          <div className="rounded-[20px] bg-gradient-to-br from-ink-deep to-ink-mid p-10 text-center text-white">
            <motion.div
              whileHover={{ scale: 1.05, rotate: 5 }}
              className="w-20 h-20 glass-dark !rounded-2xl flex items-center justify-center mx-auto mb-6"
            >
              <Brain className="h-10 w-10 text-white" />
            </motion.div>
            <h2 className="text-2xl font-display font-bold mb-3">Adaptive Mock Test</h2>
            <p className="text-sm text-white/60 mb-8">
              Questions adapt to your skill level in real-time using IRT 2PL model. Answer carefully — each response calibrates the next question.
            </p>
            <Button
              size="lg"
              onClick={() => startTest(assessmentId)}
              className="w-full rounded-full bg-champagne text-ink-deep hover:bg-champagne-deep font-semibold"
            >
              Start Test
              <ArrowRight className="h-4 w-4 ml-2" />
            </Button>
          </div>
        </motion.div>
      </div>
    );
  }

  // --- COMPLETED: Results Screen ---
  if (status === "completed") {
    const totalCorrect = answers.filter((a) => a.isCorrect).length;
    const totalIncorrect = answers.filter((a) => !a.isCorrect).length;

    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6 max-w-2xl mx-auto">
        <div className="rounded-[20px] bg-gradient-to-br from-ink-deep to-ink-mid p-10 text-center text-white">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 200, damping: 15 }}
            className="w-28 h-28 rounded-full glass-dark flex items-center justify-center mx-auto mb-4"
          >
            <span className="font-mono text-4xl font-bold">{totalCorrect * 4}</span>
          </motion.div>
          <h2 className="text-2xl font-display font-bold mb-1">Test Complete!</h2>
          <p className="text-white/60">{totalCorrect} correct · {totalIncorrect} incorrect · {answers.length} total</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="font-display text-base">Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between text-sm">
              <span>Accuracy:</span>
              <span className="font-bold">{answers.length > 0 ? Math.round((totalCorrect / answers.length) * 100) : 0}%</span>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    );
  }

  // --- IN PROGRESS: Test Question ---
  const currentQuestion = questions[currentQuestionIndex];
  if (!currentQuestion) return null;

  const handleNext = () => {
    if (!selectedOption) return;
    submitAnswer(selectedOption);
    setSelectedOption(null);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Progress header */}
      <div className="flex items-center justify-between">
        <Badge variant="outline" className="font-mono">Question {currentQuestionIndex + 1} of {questions.length || 30}</Badge>
        <Badge variant="secondary">Level {currentQuestion.difficulty}</Badge>
      </div>

      <Progress value={((currentQuestionIndex + 1) / (questions.length || 30)) * 100} className="h-2" />

      {/* Question Card */}
      <Card>
        <CardContent className="p-8 space-y-6">
          <h3 className="text-lg font-semibold text-text-on-light font-display">
            {currentQuestion.questionText}
          </h3>

          <div className="space-y-3">
            {currentQuestion.options.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSelectedOption(opt.id)}
                className={cn(
                  "w-full rounded-[14px] p-4 text-left border-2 transition-all flex items-center gap-3",
                  selectedOption === opt.id
                    ? "border-ink-mid bg-ink-mid/10"
                    : "border-ink-mid/15 hover:border-ink-mid/30 bg-white/40"
                )}
              >
                <div className={cn(
                  "w-8 h-8 rounded-lg font-bold text-sm flex items-center justify-center border-2",
                  selectedOption === opt.id ? "bg-ink-mid text-white border-ink-mid" : "border-ink-mid/20 text-ink-deep"
                )}>
                  {opt.id}
                </div>
                <span className="text-sm font-medium text-text-on-light">{opt.text}</span>
              </button>
            ))}
          </div>

          <Button
            onClick={handleNext}
            disabled={!selectedOption}
            className="w-full h-12 rounded-full"
          >
            Submit & Next Question
            <ArrowRight size={16} className="ml-2" />
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}