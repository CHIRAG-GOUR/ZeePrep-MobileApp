"use client";

import { useState, useCallback } from "react";
import { generateId } from "@/lib/utils";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: number;
}

export interface QueryChip {
  id: string;
  label: string;
  query: string;
}

const QUERY_CHIPS: QueryChip[] = [
  { id: "1", label: "Explain this concept", query: "Can you explain this concept in simple terms?" },
  { id: "2", label: "Give me an example", query: "Can you give me a practical example?" },
  { id: "3", label: "Practice problems", query: "Give me some practice problems on this topic" },
  { id: "4", label: "Compare topics", query: "How does this compare to related topics?" },
  { id: "5", label: "Study tips", query: "What are the best study strategies for this?" },
];

const MOCK_RESPONSES: Record<string, string> = {
  default: "That is a great question! Let me break it down for you.\n\nThe key concept here involves understanding the fundamental principles. First, consider the basic definition and how it relates to what you have already learned.\n\n**Key Points:**\n1. Start with the foundational concept\n2. Build connections to related ideas\n3. Practice with examples to solidify understanding\n\nWould you like me to elaborate on any specific part?",
  explain: "Let me explain this step by step.\n\nThink of it like building blocks - each concept builds on the previous one. The foundation is understanding the basic terminology, then we layer on the mathematical relationships.\n\n**Simple Analogy:** Imagine you are building a tower. Each block must be placed carefully on the one below it. Similarly, each concept in this topic builds on the fundamentals.\n\nShall I go deeper into any particular aspect?",
  example: "Here is a practical example to help you understand:\n\n**Problem:** Calculate the velocity of an object that travels 100 meters in 10 seconds.\n\n**Solution:**\n- Velocity = Distance / Time\n- V = 100m / 10s\n- V = 10 m/s\n\nThe object moves at 10 meters per second. This is a straightforward application of the velocity formula.\n\nWant to try a more challenging problem?",
};

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: "welcome",
    role: "assistant",
    content: "Hello! I am your AI study companion. Ask me anything about your subjects and I will help you understand concepts, solve problems, and prepare for competitive exams. What would you like to learn today?",
    timestamp: 0,
  },
];

export function useAiTutor() {
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [isStreaming, setIsStreaming] = useState(false);

  const sendMessage = useCallback(async (content: string) => {
    const userMessage: ChatMessage = {
      id: generateId(),
      role: "user",
      content,
      timestamp: Date.now(),
    };
    setMessages((prev) => [...prev, userMessage]);
    setIsStreaming(true);

    await new Promise((r) => setTimeout(r, 800 + Math.random() * 1200));

    const responseKey = content.toLowerCase().includes("explain") ? "explain"
      : content.toLowerCase().includes("example") ? "example"
      : "default";

    const assistantMessage: ChatMessage = {
      id: generateId(),
      role: "assistant",
      content: MOCK_RESPONSES[responseKey],
      timestamp: Date.now(),
    };

    setMessages((prev) => [...prev, assistantMessage]);
    setIsStreaming(false);
  }, []);

  return { messages, sendMessage, isStreaming, queryChips: QUERY_CHIPS };
}