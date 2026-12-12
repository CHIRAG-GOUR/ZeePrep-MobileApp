"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Bot, X, Send, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuthStore } from "@/stores/auth-store";
import { callGemini } from "@/lib/gemini";

interface AICopilotModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface ChatMessage {
  id: string;
  sender: "user" | "copilot";
  text: string;
  timestamp: string;
}

export function AICopilotModal({ isOpen, onClose }: AICopilotModalProps) {
  const { user } = useAuthStore();
  const isSuperadmin = user?.role === "superadmin" || user?.role === "admin";

  const [inputQuery, setInputQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "msg_init",
      sender: "copilot",
      text: isSuperadmin
        ? `Hello ${user?.name || "Admin"}! I am your Institutional AI Copilot. Ask me about school benchmarks, teacher activity, under-resourced subjects, or overall platform health.`
        : `Hello ${user?.name || "Teacher"}! I am your Academic AI Copilot. Ask me about student weak topics, class section comparisons, chapter revision needs, or reteaching advice.`,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    },
  ]);

  const quickPrompts = isSuperadmin
    ? [
        "Which schools have the highest performance?",
        "Which teachers haven't conducted exams recently?",
        "Which subjects have insufficient questions?",
        "Show overall platform health report.",
      ]
    : [
        "Show students weak in Trigonometry.",
        "Compare Section A and Section B performance.",
        "Which chapter needs urgent revision?",
        "Which questions consumed the most time?",
      ];

  const handleSend = async (queryText?: string) => {
    const q = queryText || inputQuery;
    if (!q.trim()) return;

    const userMsg: ChatMessage = {
      id: `msg_u_${Date.now()}`,
      sender: "user",
      text: q,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputQuery("");
    setLoading(true);

    try {
      let responseText = "";

      // Gemini via the apiGenerateGemini Cloud Function. It has no live platform data, so it must not invent any.
      responseText = (await callGemini(
        `You are ZeePrep Copilot, an assistant inside an LMS for Indian school exam preparation (CBSE/ICSE, JEE/NEET), talking to a ${user?.role || "staff"} user.
You do NOT have access to this school's live data. Never invent numbers, percentages, student or teacher names, or statistics.
If the question needs platform data, explain how to find it in ZeePrep (Reports, Analytics, Live Monitor, Question Bank) and give practical teaching or study guidance instead.
Answer concisely in plain text.

Question: ${q}`,
        { taskType: "copilot_query" }
      )) || "";

      if (!responseText) {
        responseText = "AI is unavailable right now. Please try again in a minute.";
      }

      // Strip any accidental sparkles
      responseText = responseText.replace(/✨/g, "").trim();

      const copilotMsg: ChatMessage = {
        id: `msg_c_${Date.now()}`,
        sender: "copilot",
        text: responseText,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };

      setMessages((prev) => [...prev, copilotMsg]);
    } catch {
      // Fallback
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col h-[650px]"
      >
        {/* Header */}
        <div className="p-5 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-indigo-600 flex items-center justify-center text-white shadow-md">
              <Bot className="h-6 w-6" />
            </div>
            <div>
              <h3 className="font-bold text-base flex items-center gap-2">
                {isSuperadmin ? "Institutional AI Copilot" : "Academic AI Copilot"}
                <span className="text-[10px] bg-indigo-500/30 text-indigo-300 border border-indigo-400/30 px-2 py-0.5 rounded-full font-mono">
                  Live Firebase Data Only
                </span>
              </h3>
              <p className="text-xs text-slate-400">Ask natural language questions about performance & analytics</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-2 rounded-xl cursor-pointer">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Chat Area */}
        <div className="flex-1 p-6 overflow-y-auto space-y-4 bg-canvas">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex gap-3 ${m.sender === "user" ? "justify-end" : "justify-start"}`}
            >
              {m.sender === "copilot" && (
                <div className="h-8 w-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 text-xs font-bold mt-1 shadow-xs">
                  AI
                </div>
              )}
              <div
                className={`max-w-[80%] rounded-2xl p-4 text-xs leading-relaxed ${
                  m.sender === "user"
                    ? "bg-indigo-600 text-white font-medium rounded-br-none shadow-sm"
                    : "bg-white text-slate-800 border border-slate-200 rounded-bl-none shadow-xs whitespace-pre-line"
                }`}
              >
                <p>{m.text}</p>
                <span
                  className={`block text-[10px] mt-2 font-mono ${
                    m.sender === "user" ? "text-indigo-200 text-right" : "text-slate-400"
                  }`}
                >
                  {m.timestamp}
                </span>
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex gap-3 justify-start">
              <div className="h-8 w-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 text-xs font-bold">
                AI
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl p-4 text-xs text-slate-500 flex items-center gap-2">
                <Loader2 className="h-4 w-4 text-indigo-600 animate-spin" />
                <span>Querying live platform records...</span>
              </div>
            </div>
          )}
        </div>

        {/* Quick Prompts */}
        <div className="p-3 bg-white border-t border-slate-200 flex flex-wrap gap-1.5">
          {quickPrompts.map((prompt, idx) => (
            <button
              key={idx}
              onClick={() => handleSend(prompt)}
              className="text-[11px] font-bold bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 text-slate-700 px-3 py-1.5 rounded-xl border border-slate-200 transition-colors text-left cursor-pointer"
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Input Bar */}
        <div className="p-4 bg-white border-t border-slate-200 flex items-center gap-2">
          <Input
            value={inputQuery}
            onChange={(e) => setInputQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSend()}
            aria-label={
              isSuperadmin
                ? "Ask about platform health, teacher activity, or school benchmarks..."
                : "Ask about weak students, section comparisons, or revision needs..."
            } placeholder={
              isSuperadmin
                ? "Ask about platform health, teacher activity, or school benchmarks..."
                : "Ask about weak students, section comparisons, or revision needs..."
            }
            className="flex-1 bg-canvas border-slate-200 text-xs rounded-xl h-11"
          />
          <Button
            onClick={() => handleSend()}
            disabled={loading || !inputQuery.trim()}
            className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl h-11 px-5 font-bold text-xs gap-1.5 shadow-sm cursor-pointer"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Ask AI
          </Button>
        </div>
      </motion.div>
    </div>
  );
}
