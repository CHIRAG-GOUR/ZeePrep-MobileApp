"use client";

import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAiTutor } from "@/hooks/use-ai-tutor";
import { cn } from "@/lib/utils";
import { Bot, Send, User, Sparkles, Loader2 } from "lucide-react";

export function AiTutorChat() {
  const { messages, sendMessage, isStreaming, queryChips } = useAiTutor();
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const handleSend = () => {
    if (!input.trim() || isStreaming) return;
    sendMessage(input.trim());
    setInput("");
  };

  return (
    <Card className="h-[calc(100vh-12rem)] flex flex-col">
      <CardHeader className="border-b border-slate-100 pb-4">
        <CardTitle className="flex items-center gap-2">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
            <Bot className="h-5 w-5 text-white" />
          </div>
          <div>
            <span>AI Study Companion</span>
            <p className="text-xs text-slate-400 font-normal mt-0.5">Socratic tutoring powered by AI</p>
          </div>
          <div className="ml-auto flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-xs text-emerald-600 font-medium">Online</span>
          </div>
        </CardTitle>
      </CardHeader>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4">
        <AnimatePresence initial={false}>
          {messages.map((msg) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className={cn("flex gap-3", msg.role === "user" ? "justify-end" : "justify-start")}
            >
              {msg.role === "assistant" && (
                <div className="h-8 w-8 rounded-lg bg-indigo-100 flex items-center justify-center shrink-0 mt-1">
                  <Bot className="h-4 w-4 text-indigo-600" />
                </div>
              )}
              <div className={cn(
                "max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed",
                msg.role === "user"
                  ? "bg-indigo-600 text-white rounded-tr-md"
                  : "bg-slate-100 text-slate-700 rounded-tl-md"
              )}>
                {msg.content.split("\n").map((line: string, i: number) => (
                  <p key={i} className={i > 0 ? "mt-2" : ""}>{line}</p>
                ))}
              </div>
              {msg.role === "user" && (
                <div className="h-8 w-8 rounded-lg bg-slate-200 flex items-center justify-center shrink-0 mt-1">
                  <User className="h-4 w-4 text-slate-600" />
                </div>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
        {isStreaming && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex gap-3">
            <div className="h-8 w-8 rounded-lg bg-indigo-100 flex items-center justify-center shrink-0">
              <Bot className="h-4 w-4 text-indigo-600" />
            </div>
            <div className="bg-slate-100 rounded-2xl rounded-tl-md px-4 py-3 flex items-center gap-2">
              <Loader2 className="h-4 w-4 text-indigo-500 animate-spin" />
              <span className="text-sm text-slate-500">Thinking...</span>
            </div>
          </motion.div>
        )}
      </div>

      {/* Quick chips */}
      <div className="px-4 py-2 border-t border-slate-100 overflow-x-auto flex gap-2">
        {queryChips.map((chip) => (
          <motion.button
            key={chip.id}
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => sendMessage(chip.query)}
            disabled={isStreaming}
            className="shrink-0 rounded-full border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-700 transition-all"
          >
            <Sparkles className="h-3 w-3 inline mr-1" />
            {chip.label}
          </motion.button>
        ))}
      </div>

      {/* Input */}
      <div className="p-4 border-t border-slate-100">
        <form onSubmit={(e) => { e.preventDefault(); handleSend(); }} className="flex gap-2">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask me anything..."
            className="flex-1"
            disabled={isStreaming}
          />
          <Button type="submit" disabled={!input.trim() || isStreaming} size="icon">
            <Send className="h-4 w-4" />
          </Button>
        </form>
      </div>
    </Card>
  );
}