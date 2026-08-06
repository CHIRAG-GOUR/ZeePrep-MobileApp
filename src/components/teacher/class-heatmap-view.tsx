"use client";

import { useState, useMemo } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";

interface HeatmapStudent {
  id: string;
  name: string;
}

interface HeatmapTopic {
  id: string;
  name: string;
}

export function ClassPerformanceHeatmapView() {
  const [selectedClass, setSelectedClass] = useState("10");
  const [selectedSection, setSelectedSection] = useState("Section A");
  const [selectedSubject, setSelectedSubject] = useState("Science");

  const students: HeatmapStudent[] = useMemo(
    () => [
      { id: "s1", name: "Rahul Sharma" },
      { id: "s2", name: "Ananya Roy" },
      { id: "s3", name: "Priya Verma" },
      { id: "s4", name: "Vikas Kumar" },
      { id: "s5", name: "Sameer Khan" },
      { id: "s6", name: "Neha Gupta" },
      { id: "s7", name: "Arjun Patel" },
      { id: "s8", name: "Divya Singh" },
    ],
    []
  );

  const topics: HeatmapTopic[] = useMemo(
    () => [
      { id: "t1", name: "Electric Current & Ohm's Law" },
      { id: "t2", name: "Equivalent Resistance in Parallel" },
      { id: "t3", name: "Joule's Law of Heating" },
      { id: "t4", name: "Chemical Equations Balancing" },
      { id: "t5", name: "Acids, Bases & pH Scale" },
      { id: "t6", name: "Refraction & Snell's Law" },
    ],
    []
  );

  // Score matrix calculation [topicId][studentId] -> percentage score
  const scoreMatrix: Record<string, Record<string, number>> = useMemo(() => {
    return {
      t1: { s1: 85, s2: 90, s3: 78, s4: 65, s5: 45, s6: 92, s7: 88, s8: 72 },
      t2: { s1: 40, s2: 85, s3: 52, s4: 38, s5: 42, s6: 88, s7: 74, s8: 60 },
      t3: { s1: 70, s2: 78, s3: 65, s4: 50, s5: 35, s6: 85, s7: 80, s8: 68 },
      t4: { s1: 92, s2: 95, s3: 88, s4: 80, s5: 75, s6: 96, s7: 90, s8: 84 },
      t5: { s1: 65, s2: 72, s3: 58, s4: 45, s5: 40, s6: 82, s7: 68, s8: 55 },
      t6: { s1: 48, s2: 60, s3: 42, s4: 35, s5: 30, s6: 75, s7: 62, s8: 45 },
    };
  }, []);

  const getCellColor = (score: number) => {
    if (score >= 75) return "bg-emerald-500 text-white font-bold";
    if (score >= 50) return "bg-amber-400 text-slate-900 font-bold";
    return "bg-rose-500 text-white font-bold animate-pulse";
  };

  return (
    <Card className="bg-white border-slate-200 shadow-md">
      <CardContent className="p-6 space-y-6">
        {/* Top Controls */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h3 className="font-bold text-base text-slate-900">Class Topic Performance Heatmap</h3>
            <p className="text-xs text-slate-500">Topics displayed vertically, students horizontally. Identify revision priorities at a glance.</p>
          </div>

          <div className="flex items-center gap-3">
            <Select value={selectedClass} onValueChange={setSelectedClass}>
              <SelectTrigger className="w-28 bg-slate-50 border-slate-200 text-xs font-bold rounded-xl">
                <SelectValue placeholder="Class" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="6">Class 6</SelectItem>
                <SelectItem value="8">Class 8</SelectItem>
                <SelectItem value="10">Class 10</SelectItem>
                <SelectItem value="12">Class 12</SelectItem>
              </SelectContent>
            </Select>

            <Select value={selectedSection} onValueChange={setSelectedSection}>
              <SelectTrigger className="w-32 bg-slate-50 border-slate-200 text-xs font-bold rounded-xl">
                <SelectValue placeholder="Section" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Section A">Section A</SelectItem>
                <SelectItem value="Section B">Section B</SelectItem>
                <SelectItem value="Section C">Section C</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Legend */}
        <div className="flex items-center gap-4 text-xs font-bold">
          <span className="text-slate-500">Performance Legend:</span>
          <div className="flex items-center gap-1.5">
            <span className="h-3.5 w-3.5 rounded bg-emerald-500 inline-block"></span>
            <span className="text-slate-700">Strong (≥75%)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-3.5 w-3.5 rounded bg-amber-400 inline-block"></span>
            <span className="text-slate-700">Moderate (50–74%)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-3.5 w-3.5 rounded bg-rose-500 inline-block"></span>
            <span className="text-slate-700">Weak (&lt;50%)</span>
          </div>
        </div>

        {/* Heatmap Table Grid */}
        <div className="overflow-x-auto border border-slate-200 rounded-2xl">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-200 text-slate-700">
                <th className="p-3 font-extrabold min-w-[200px] sticky left-0 bg-slate-100 z-10">Topic Name</th>
                {students.map((st) => (
                  <th key={st.id} className="p-3 font-bold text-center min-w-[90px] border-l border-slate-200">
                    {st.name.split(" ")[0]}
                  </th>
                ))}
                <th className="p-3 font-extrabold text-center min-w-[90px] border-l border-slate-200 bg-slate-200">Topic Avg</th>
              </tr>
            </thead>
            <tbody>
              {topics.map((tp) => {
                const studentScores = students.map((st) => scoreMatrix[tp.id]?.[st.id] || 0);
                const topicAvg = Math.round(studentScores.reduce((a, b) => a + b, 0) / students.length);

                return (
                  <tr key={tp.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="p-3 font-bold text-slate-800 sticky left-0 bg-white shadow-xs z-10">
                      {tp.name}
                    </td>
                    {students.map((st) => {
                      const score = scoreMatrix[tp.id]?.[st.id] || 0;
                      return (
                        <td key={st.id} className="p-2 text-center border-l border-slate-100">
                          <div className={`py-1.5 px-2 rounded-xl text-center text-xs ${getCellColor(score)}`}>
                            {score}%
                          </div>
                        </td>
                      );
                    })}
                    <td className="p-2 text-center border-l border-slate-200 bg-slate-50 font-bold">
                      <Badge className={topicAvg >= 75 ? "bg-emerald-600" : topicAvg >= 50 ? "bg-amber-600" : "bg-rose-600"}>
                        {topicAvg}%
                      </Badge>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
