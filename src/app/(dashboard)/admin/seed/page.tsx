"use client";

import { useState } from "react";
import { collection, doc, writeBatch } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { SEED_QUESTIONS } from "@/lib/seed-data";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/components/ui/toaster";
import { SUBJECTS_CONFIG } from "@/lib/assessment-rubric";

export default function SeedPage() {
  const [isSeeding, setIsSeeding] = useState(false);
  const { toast } = useToast();

  const handleDownloadTemplate = () => {
    // Generate CSV headers based on ExcelQuestionRow
    const headers = [
      "text",
      "optionA",
      "optionB",
      "optionC",
      "optionD",
      "correctOption",
      "explanation",
      "grade",
      "subjectId",
      "topicId",
      "difficulty",
      "section",
    ];

    // Create a few sample rows using the rubric structure
    const sampleRows = SUBJECTS_CONFIG.map((subject) => {
      const topic = subject.topics[0];
      return [
        "Sample question text?",
        "Option A",
        "Option B",
        "Option C",
        "Option D",
        "A",
        "Sample explanation",
        subject.grade,
        subject.subjectId,
        topic ? topic.topicId : "topic-id",
        "0.5",
        "B",
      ].join(",");
    });

    const csvContent = [headers.join(","), ...sampleRows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "assessment-template.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast({
      title: "Template Downloaded",
      description: "You can use this CSV to bulk import questions.",
    });
  };

  const handleSeedDatabase = async () => {
    setIsSeeding(true);
    try {
      // We will batch the writes (Firestore allows up to 500 writes per batch)
      const batches = [];
      let currentBatch = writeBatch(db);
      let operationCount = 0;

      for (let i = 0; i < SEED_QUESTIONS.length; i++) {
        const seedQ = SEED_QUESTIONS[i];

        // Format to match Question type
        const questionDoc = {
          questionId: seedQ.questionId,
          text: seedQ.text,
          options: [
            { id: "A", text: seedQ.optionA },
            { id: "B", text: seedQ.optionB },
            { id: "C", text: seedQ.optionC },
            { id: "D", text: seedQ.optionD },
          ],
          correctOptionId: seedQ.correctOption,
          explanation: seedQ.explanation,
          metadata: {
            grade: seedQ.grade,
            subjectId: seedQ.subjectId,
            topicId: seedQ.topicId,
            difficulty: seedQ.difficulty,
            section: seedQ.section,
          },
        };

        const docRef = doc(collection(db, "questions"), seedQ.questionId);
        currentBatch.set(docRef, questionDoc);
        operationCount++;

        if (operationCount === 499) {
          batches.push(currentBatch);
          currentBatch = writeBatch(db);
          operationCount = 0;
        }
      }

      if (operationCount > 0) {
        batches.push(currentBatch);
      }

      // Commit all batches
      for (const batch of batches) {
        await batch.commit();
      }

      toast({
        title: "Database Seeded",
        description: `Successfully inserted ${SEED_QUESTIONS.length} sample questions into Firestore.`,
      });
    } catch (error: any) {
      console.error("Error seeding database:", error);
      toast({
        title: "Seeding Failed",
        description: error.message || "An error occurred while seeding the database.",
        variant: "destructive",
      });
    } finally {
      setIsSeeding(false);
    }
  };

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <h1 className="text-3xl font-bold">Data Management</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Assessment Templates</CardTitle>
            <CardDescription>
              Download a sample CSV template for importing assessment questions in bulk.
              The template includes columns matching the defined rubric.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={handleDownloadTemplate} className="w-full">
              Download CSV Template
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Seed Sample Questions</CardTitle>
            <CardDescription>
              Import {SEED_QUESTIONS.length} sample MCQ questions sourced from CBSE Class 10
              papers (Maths, Science, Social Science, English, Hindi).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button 
              onClick={handleSeedDatabase} 
              disabled={isSeeding} 
              variant="secondary"
              className="w-full"
            >
              {isSeeding ? "Seeding Database..." : "Seed Database"}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
