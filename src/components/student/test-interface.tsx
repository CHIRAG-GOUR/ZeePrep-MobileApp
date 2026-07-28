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

const optionStyles = {
  default: "glass-warm hover:bg-[rgba(6,78,59,0.04)] cursor-pointer",
  selected: "bg-[rgba(6,78,59,0.10)] border-2 border-[#064E3B]",
  correct: "bg-[rgba(22,163,74,0.10)] border-2 border-[#16A34A]",
  incorrect: "bg-[rgba(224,92,75,0.08)] border-2 border-[#E05C4B]",
};

export function TestInterface({ assessmentId }: { assessmentId: string }) {
  const {
    questions, currentQuestionIndex, answers, status, currentTheta,
    startTest, submitAnswer, getScore, getSectionAnalysis,
  } = useAdaptiveTest();
  const { setTestMode } = useUIStore();
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [showFeedback, setShowFeedback] = useState(false);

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
    const score = getScore();
    const sections = getSectionAnalysis();
    const totalCorrect = answers.filter((a) => a.isCorrect).length;
    const totalIncorrect = answers.filter((a) => !a.isCorrect).length;
    const totalTime = Math.round(answers.reduce((s, a) => s + a.timeTaken, 0) / 60);

    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6 max-w-2xl mx-auto">
        {/* Score Hero */}
        <div className="rounded-[20px] bg-gradient-to-br from-ink-deep to-ink-mid p-10 text-center text-white">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 200, damping: 15 }}
            className="w-28 h-28 rounded-full glass-dark flex items-center justify-center mx-auto mb-4"
          >
            <span className="font-mono text-4xl font-bold">{score}</span>
          </motion.div>
          <h2 className="text-2xl font-display font-bold mb-1">Test Complete!</h2>
          <p className="text-white/60">out of 100 · {answers.length} questions answered</p>
        </div>

        {/* Section Analysis */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BarChart3 className="h-5 w-5 text-ink-mid" />
              Section Analysis
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {sections.map((sec) => (
              <div key={sec.section} className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-text-on-light">Section {sec.section}</span>
                  <span className="text-sm text-text-on-light-muted font-mono">{sec.correct}/{sec.total} ({sec.percentage}%)</span>
                </div>
                <Progress
                  value={sec.percentage}
                  indicatorClassName={sec.percentage >= 70 ? "bg-emerald-500" : sec.percentage >= 40 ? "bg-accent-gold" : "bg-accent-coral"}
                />
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Stat Cards */}
        <div className="grid grid-cols-3 gap-4">
          {[
            { icon: CheckCircle2, value: totalCorrect, label: "Correct", color: "text-emerald-500" },
            { icon: XCircle, value: totalIncorrect, label: "Incorrect", color: "text-accent-coral" },
            { icon: Clock, value: `${totalTime}m`, label: "Time Spent", color: "text-accent-sky" },
          ].map((stat) => (
            <motion.div key={stat.label} {...entrance}>
              <Card>
                <CardContent className="p-4 text-center">
                  <stat.icon className={cn("h-6 w-6 mx-auto mb-2", stat.color)} />
                  <div className="text-xl font-mono font-bold text-text-on-light">{stat.value}</div>
                  <p className="text-xs text-text-on-light-muted">{stat.label}</p>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      </motion.div>
    );
  }

  // --- IN PROGRESS: Question View ---
  const question = questions[currentQuestionIndex];
  if (!question) return null;

  const progress = ((answers.length) / Math.min(questions.length, 30)) * 100;
  const isCorrect = selectedOption === question.correctOptionId;
  const optionLetters = ["A", "B", "C", "D"];

  const handleSubmitAnswer = () => {
    if (!selectedOption) return;
    setShowFeedback(true);
    setTimeout(() => {
      submitAnswer(selectedOption);
      setSelectedOption(null);
      setShowFeedback(false);
    }, 1500);
  };

  const getOptionState = (optionId: string): keyof typeof optionStyles => {
    if (!showFeedback) {
      return selectedOption === optionId ? "selected" : "default";
    }
    if (optionId === question.correctOptionId) return "correct";
    if (optionId === selectedOption && !isCorrect) return "incorrect";
    return "default";
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Progress Header */}
      <motion.div {...entrance} className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-sm text-text-on-light-muted">
            Question {answers.length + 1} of ~30
          </span>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="font-mono text-xs">
              <Target size={12} className="mr-1" />
              θ = {(currentTheta >= 0 ? "+" : "") + currentTheta.toFixed(2)}
            </Badge>
            <Badge className="text-xs">
              <Zap size={12} className="mr-1" />
              {answers.filter((a) => a.isCorrect).length}/{answers.length}
            </Badge>
          </div>
        </div>
        <Progress value={progress} indicatorClassName="bg-ink-mid" />
      </motion.div>

      {/* Question Card */}
      <AnimatePresence mode="wait">
        <motion.div
          key={question.questionId}
          initial={{ opacity: 0, x: 50 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -50 }}
          transition={spring}
        >
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2 mb-2">
                <Badge>Section {question.metadata.section}</Badge>
                <Badge variant="outline" className="text-xs font-mono">
                  Difficulty: {question.metadata.difficulty.toFixed(1)}
                </Badge>
              </div>
              <CardTitle className="text-base leading-relaxed">{question.text}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {question.options.map((option, idx) => {
                const state = getOptionState(option.id);
                return (
                  <motion.button
                    key={option.id}
                    whileTap={{ scale: showFeedback ? 1 : 0.99 }}
                    disabled={showFeedback}
                    onClick={() => setSelectedOption(option.id)}
                    className={cn(
                      "w-full text-left p-4 rounded-[16px] transition-all",
                      optionStyles[state]
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <div className={cn(
                        "h-8 w-8 rounded-[10px] flex items-center justify-center text-sm font-bold shrink-0 transition-all",
                        state === "selected" && "bg-ink-mid text-white",
                        state === "default" && "bg-[rgba(6,78,59,0.08)] text-text-on-light-muted",
                        state === "correct" && "bg-emerald-500 text-white",
                        state === "incorrect" && "bg-accent-coral text-white",
                      )}>
                        {optionLetters[idx]}
                      </div>
                      <span className="text-sm text-text-on-light font-medium">{option.text}</span>
                      {showFeedback && option.id === question.correctOptionId && (
                        <CheckCircle2 className="h-5 w-5 text-emerald-500 ml-auto" />
                      )}
                      {showFeedback && option.id === selectedOption && !isCorrect && (
                        <XCircle className="h-5 w-5 text-accent-coral ml-auto" />
                      )}
                    </div>
                  </motion.button>
                );
              })}

              {/* Feedback */}
              {showFeedback && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={spring}
                  className={cn(
                    "rounded-[14px] p-4 text-sm",
                    isCorrect
                      ? "bg-[rgba(22,163,74,0.08)] border border-emerald-200 text-text-on-light"
                      : "bg-[rgba(224,92,75,0.08)] border border-accent-coral/20 text-text-on-light",
                  )}
                >
                  <p className="font-semibold mb-1">{isCorrect ? "✓ Correct!" : "✗ Incorrect"}</p>
                  <p className="text-text-on-light-muted">{question.explanation}</p>
                </motion.div>
              )}

              {/* Submit */}
              {!showFeedback && (
                <Button
                  className="w-full mt-4 rounded-full"
                  disabled={!selectedOption}
                  onClick={handleSubmitAnswer}
                >
                  Submit Answer
                  <ArrowRight className="h-4 w-4 ml-2" />
                </Button>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}