"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { FLASHCARD_DECK, type Flashcard } from "@/lib/flashcards-data";
import { Layers, RotateCcw, ChevronLeft, ChevronRight, BookOpen } from "lucide-react";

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
    <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-black font-display text-slate-900 flex items-center gap-2">
              Formula & Concept Revision Deck
            </h2>
            <p className="text-xs font-medium text-slate-500">Class 6–12 Physics, Chemistry & Math Flashcards</p>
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
              className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
                selectedSubject === sub
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
              }`}
            >
              {sub}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Flip Card */}
      <div className="max-w-2xl mx-auto">
        <AnimatePresence mode="wait">
          <motion.div
            key={`${currentCard?.id}-${isFlipped}`}
            initial={{ rotateY: isFlipped ? -90 : 90, opacity: 0 }}
            animate={{ rotateY: 0, opacity: 1 }}
            exit={{ rotateY: isFlipped ? 90 : -90, opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={() => setIsFlipped(!isFlipped)}
            className="cursor-pointer select-none"
          >
            <div
              className={`border-2 transition-all min-h-[260px] sm:min-h-[280px] flex flex-col justify-between p-6 sm:p-8 rounded-3xl shadow-sm ${
                isFlipped
                  ? "bg-gradient-to-br from-emerald-50/70 via-white to-slate-50 border-emerald-300"
                  : "bg-gradient-to-br from-indigo-50/70 via-white to-slate-50 border-indigo-200 hover:border-indigo-300"
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Badge className="bg-indigo-100 text-indigo-800 border-indigo-200 text-xs font-black">
                      {currentCard?.subject}
                    </Badge>
                    <Badge variant="outline" className="text-slate-600 border-slate-200 bg-slate-50 text-xs font-bold">
                      {currentCard?.topic}
                    </Badge>
                  </div>
                  <span className="text-xs font-mono font-bold text-slate-400">
                    Card {currentIndex + 1} of {filteredCards.length}
                  </span>
                </div>

                {!isFlipped ? (
                  <div className="py-6 space-y-3">
                    <span className="text-[10px] uppercase tracking-widest font-black text-indigo-600 block">Concept Question</span>
                    <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 leading-relaxed">
                      {currentCard?.front}
                    </h3>
                  </div>
                ) : (
                  <div className="py-4 space-y-3">
                    <span className="text-[10px] uppercase tracking-widest font-black text-emerald-700 block">Formula & Solution</span>
                    <p className="text-sm sm:text-base text-slate-800 leading-relaxed font-semibold">
                      {currentCard?.back}
                    </p>
                    {currentCard?.keyFormula && (
                      <div className="bg-emerald-100/80 border border-emerald-300/80 p-3 rounded-2xl font-mono text-emerald-950 font-black text-sm text-center shadow-xs">
                        {currentCard.keyFormula}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-4 text-xs font-bold text-slate-500">
                <span className="flex items-center gap-1.5 text-indigo-600 font-extrabold">
                  <RotateCcw className="h-3.5 w-3.5" /> Click card to {isFlipped ? "see Question" : "reveal Answer"}
                </span>
                <span className="text-slate-400">{currentCard?.grade}</span>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Navigation Controls */}
      <div className="flex items-center justify-center gap-4 pt-2">
        <Button
          onClick={handlePrev}
          variant="outline"
          className="h-10 px-5 bg-white border-slate-200 hover:bg-slate-50 text-slate-700 font-bold rounded-2xl gap-2 text-xs"
        >
          <ChevronLeft className="h-4 w-4" /> Previous
        </Button>
        <Button
          onClick={handleNext}
          className="h-10 px-6 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold rounded-2xl gap-2 text-xs shadow-xs"
        >
          Next Card <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
