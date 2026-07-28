"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useSubjectsList, useTopicsList, useResourcesList } from "@/hooks/use-resources";
import { EmptyState } from "@/components/shared/empty-state";
import { CardSkeleton } from "@/components/shared/loading-skeleton";
import { getSubjectColor } from "@/lib/constants";
import { BookOpen, FileText, Video, ExternalLink, FolderOpen, Layers } from "lucide-react";

export function ResourceBrowser() {
  const [selectedSubject, setSelectedSubject] = useState<string>("");
  const [selectedTopic, setSelectedTopic] = useState<string>("");
  const { data: subjects = [], isLoading: loadingSubjects } = useSubjectsList();
  const { data: topics = [] } = useTopicsList(selectedSubject || undefined);
  const { data: resources = [] } = useResourcesList(selectedTopic || undefined);

  const resourceIcons = { pdf: FileText, video_link: Video, text: BookOpen };

  return (
    <div className="space-y-6">
      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Subject</label>
              <Select value={selectedSubject} onValueChange={(v) => { setSelectedSubject(v); setSelectedTopic(""); }}>
                <SelectTrigger><SelectValue placeholder="Select a subject" /></SelectTrigger>
                <SelectContent>
                  {subjects.map((s) => (
                    <SelectItem key={s.subjectId} value={s.subjectId}>{s.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex-1">
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Topic</label>
              <Select value={selectedTopic} onValueChange={setSelectedTopic} disabled={!selectedSubject}>
                <SelectTrigger><SelectValue placeholder="Select a topic" /></SelectTrigger>
                <SelectContent>
                  {topics.map((t) => (
                    <SelectItem key={t.topicId} value={t.topicId}>{t.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Subject cards */}
      {!selectedSubject && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {loadingSubjects ? Array.from({ length: 6 }).map((_, i) => <CardSkeleton key={i} />) :
            subjects.map((subject, i) => (
              <motion.div
                key={subject.subjectId}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
              >
                <Card
                  className="cursor-pointer hover:shadow-xl hover:-translate-y-1 transition-all duration-300"
                  onClick={() => setSelectedSubject(subject.subjectId)}
                >
                  <CardContent className="p-6">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="h-12 w-12 rounded-xl flex items-center justify-center" style={{ backgroundColor: `${getSubjectColor(subject.name)}15` }}>
                        <Layers className="h-6 w-6" style={{ color: getSubjectColor(subject.name) }} />
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-800">{subject.name}</h3>
                        <p className="text-xs text-slate-500">Grade {subject.grade}</p>
                      </div>
                    </div>
                    <Badge variant="secondary">{subject.topicIds.length} topics</Badge>
                  </CardContent>
                </Card>
              </motion.div>
            ))
          }
        </div>
      )}

      {/* Resources list */}
      {selectedTopic && (
        resources.length === 0 ? (
          <EmptyState
            icon={FolderOpen}
            title="No Resources Yet"
            description="Resources for this topic haven't been uploaded yet. Check back later!"
          />
        ) : (
          <div className="space-y-3">
            {resources.map((resource, i) => {
              const Icon = resourceIcons[resource.type] || FileText;
              return (
                <motion.div
                  key={resource.resourceId}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                >
                  <Card className="hover:shadow-md transition-shadow">
                    <CardContent className="p-4 flex items-center gap-4">
                      <div className="h-10 w-10 rounded-xl bg-indigo-50 flex items-center justify-center shrink-0">
                        <Icon className="h-5 w-5 text-indigo-600" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="font-semibold text-slate-800 truncate">{resource.title}</h4>
                        <Badge variant="outline" className="mt-1 text-xs">{resource.type.replace("_", " ")}</Badge>
                      </div>
                      <a href={resource.url} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="h-4 w-4 text-slate-400 hover:text-indigo-600 transition-colors" />
                      </a>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        )
      )}
    </div>
  );
}