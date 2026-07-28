"use client";

import { motion } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Brain, Clock, ArrowRight, CheckCircle2 } from "lucide-react";
import Link from "next/link";

const MOCK_TESTS = [
  { id: "test-1", title: "Mathematics - Algebra", subject: "Mathematics", questions: 30, duration: "45 min", status: "available" },
  { id: "test-2", title: "Physics - Mechanics", subject: "Physics", questions: 25, duration: "40 min", status: "available" },
  { id: "test-3", title: "Chemistry - Organic", subject: "Chemistry", questions: 30, duration: "45 min", status: "completed" },
];

export default function TestListPage() {
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-slate-800">Mock Tests</h1>
        <p className="text-sm text-slate-500 mt-1">Adaptive tests powered by IRT 2PL model</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {MOCK_TESTS.map((test, i) => (
          <motion.div
            key={test.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08 }}
          >
            <Card className="hover:shadow-xl hover:-translate-y-1 transition-all duration-300">
              <CardContent className="p-6 space-y-4">
                <div className="flex items-start justify-between">
                  <div className="h-12 w-12 rounded-xl bg-indigo-50 flex items-center justify-center">
                    <Brain className="h-6 w-6 text-indigo-500" />
                  </div>
                  <Badge variant={test.status === "completed" ? "success" : "default"}>
                    {test.status === "completed" ? <><CheckCircle2 className="h-3 w-3 mr-1" />Done</> : "Available"}
                  </Badge>
                </div>
                <div>
                  <h3 className="font-bold text-slate-800">{test.title}</h3>
                  <p className="text-xs text-slate-500 mt-1">{test.subject}</p>
                </div>
                <div className="flex items-center gap-4 text-xs text-slate-500">
                  <span className="flex items-center gap-1"><Brain className="h-3 w-3" />{test.questions} questions</span>
                  <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{test.duration}</span>
                </div>
                <Link href={`/student/test/${test.id}`}>
                  <Button className="w-full" variant={test.status === "completed" ? "outline" : "default"}>
                    {test.status === "completed" ? "Review" : "Start Test"}
                    <ArrowRight className="h-4 w-4 ml-1" />
                  </Button>
                </Link>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>
    </div>
  );
}