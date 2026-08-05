"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FLASHCARD_DECK, type Flashcard } from "@/lib/flashcards-data";
import { Layers, RotateCcw, ChevronLeft, ChevronRight, Sparkles, BookOpen } from "lucide-react";

export function FlashcardRevisionDeck() {
  const [selectedSubject, setSelectedSubject] = useState<string>("All");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  const filteredCards = selectedSubject === "All"
    ? FLASHCARD_DECK
    : FLASHCARD_DECK.filter((c) => c.subject === selectedSubject);

  const currentCard = filteredCards[currentIndex % filteredCards.length] || FLASHCARD_DECK[0];

  const handleNext = () => {
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev + 1) % filteredCards.length);
  };

  const handlePrev = () => {
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev - 1 + filteredCards.length) % filteredCards.length);
  };

  return (
    <div className="bg-slate-900 text-white rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-2xl space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-2xl bg-indigo-600/30 border border-indigo-500/50 flex items-center justify-center text-indigo-400">
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-black text-white flex items-center gap-2">
              Formula & Concept Revision Deck <Sparkles className="h-4 w-4 text-amber-400" />
            </h2>
            <p className="text-xs text-slate-400">Class 6–12 Physics, Chemistry & Math Flashcards</p>
          </div>
        </div>

        {/* Subject Filter Pills */}
        <div className="flex items-center gap-2 flex-wrap">
          {["All", "Physics", "Chemistry", "Mathematics"].map((sub) => (
            <button
              key={sub}
              onClick={() => {
                setSelectedSubject(sub);
                setCurrentIndex(0);
                setIsFlipped(false);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
                selectedSubject === sub
                  ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/30"
                  : "bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700"
              }`}
            >
              {sub}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Flip Card */}
      <div className="max-w-2xl mx-auto perspective-1000">
        <AnimatePresence mode="wait">
          <motion.div
            key={`${currentCard?.id}-${isFlipped}`}
            initial={{ rotateY: isFlipped ? -90 : 90, opacity: 0 }}
            animate={{ rotateY: 0, opacity: 1 }}
            exit={{ rotateY: isFlipped ? 90 : -90, opacity: 0 }}
            transition={{ duration: 0.3 }}
            onClick={() => setIsFlipped(!isFlipped)}
            className="cursor-pointer"
          >
            <Card className={`border-2 transition-all min-h-[260px] sm:min-h-[280px] flex flex-col justify-between p-6 sm:p-8 rounded-3xl ${
              isFlipped
                ? "bg-gradient-to-br from-indigo-950 via-slate-900 to-slate-950 border-indigo-500/50 shadow-indigo-500/10"
                : "bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 border-slate-700 hover:border-slate-600"
            }`}>
              <CardContent className="p-0 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Badge className="bg-indigo-500/20 text-indigo-300 border-indigo-500/30 text-xs font-black">
                      {currentCard?.subject}
                    </Badge>
                    <Badge variant="outline" className="text-slate-400 border-slate-700 text-xs">
                      {currentCard?.topic}
                    </Badge>
                  </div>
                  <span className="text-xs font-mono font-bold text-slate-500">
                    Card {currentIndex + 1} of {filteredCards.length}
                  </span>
                </div>

                {!isFlipped ? (
                  <div className="py-6 space-y-3">
                    <span className="text-[10px] uppercase tracking-widest font-black text-indigo-400">Concept Question</span>
                    <h3 className="text-lg sm:text-xl font-bold text-white leading-relaxed">
                      {currentCard?.front}
                    </h3>
                  </div>
                ) : (
                  <div className="py-4 space-y-3">
                    <span className="text-[10px] uppercase tracking-widest font-black text-emerald-400">Formula & Solution</span>
                    <p className="text-sm sm:text-base text-slate-200 leading-relaxed font-medium">
                      {currentCard?.back}
                    </p>
                    {currentCard?.keyFormula && (
                      <div className="bg-slate-950/80 border border-emerald-500/30 p-3 rounded-2xl font-mono text-emerald-300 font-extrabold text-sm text-center shadow-inner">
                        {currentCard.keyFormula}
                      </div>
                    )}
                  </div>
                )}
              </CardContent>

              <div className="flex items-center justify-between border-t border-slate-800/80 pt-4 text-xs font-bold text-slate-400">
                <span className="flex items-center gap-1.5 text-indigo-400">
                  <RotateCcw className="h-3.5 w-3.5" /> Click card to {isFlipped ? "see Question" : "reveal Answer"}
                </span>
                <span className="text-slate-500">{currentCard?.grade}</span>
              </div>
            </Card>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Navigation Controls */}
      <div className="flex items-center justify-center gap-4 pt-2">
        <Button
          onClick={handlePrev}
          variant="outline"
          className="h-10 px-4 bg-slate-800 border-slate-700 hover:bg-slate-700 text-white font-bold rounded-2xl gap-2 text-xs"
        >
          <ChevronLeft className="h-4 w-4" /> Previous
        </Button>
        <Button
          onClick={handleNext}
          className="h-10 px-6 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold rounded-2xl gap-2 text-xs shadow-lg shadow-indigo-600/30"
        >
          Next Card <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
