"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AddResourceDialog } from "@/components/teacher/add-resource-dialog";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useSubjectsList, useTopicsList, useResourcesList } from "@/hooks/use-resources";
import { EmptyState } from "@/components/shared/empty-state";
import { getSubjectColor } from "@/lib/constants";
import { Plus, BookOpen, Layers, FolderTree, ChevronRight, FileText, Video, ExternalLink } from "lucide-react";
import type { Topic } from "@/types";


function TopicRow({ 
  topic, 
  onAddResource 
}: { 
  topic: Topic; 
  onAddResource: (topicId: string) => void 
}) {
  const { data: resources = [] } = useResourcesList(topic.topicId);
  const resourceIcons = { pdf: FileText, video_link: Video, text: BookOpen };

  return (
    <div className="flex flex-col gap-2 rounded-lg bg-white p-3 border border-slate-100">
      <div className="flex items-center gap-3">
        <BookOpen className="h-4 w-4 text-slate-400" />
        <span className="text-sm font-medium text-slate-700">{topic.name}</span>
        <Badge variant="outline" className="ml-auto text-xs">{resources.length} resources</Badge>
        <Button 
          variant="ghost" 
          size="sm" 
          className="ml-2 text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50"
          onClick={(e) => {
            e.stopPropagation();
            onAddResource(topic.topicId);
          }}
        >
          <Plus className="h-3 w-3 mr-1" /> Resource
        </Button>
      </div>
      
      {resources.length > 0 && (
        <div className="pl-7 pr-2 pt-2 space-y-2 border-t border-slate-50 mt-1">
          {resources.map((resource) => {
            const Icon = resourceIcons[resource.type] || FileText;
            return (
              <div key={resource.resourceId} className="flex items-center gap-3 bg-slate-50 p-2 rounded-md group">
                <Icon className="h-4 w-4 text-indigo-500" />
                <span className="text-xs font-medium text-slate-700 flex-1 truncate">{resource.title}</span>
                <Badge variant="secondary" className="text-[10px]">{resource.type.replace("_", " ")}</Badge>
                <a href={resource.url} target="_blank" rel="noopener noreferrer" className="opacity-0 group-hover:opacity-100 transition-opacity">
                  <ExternalLink className="h-3 w-3 text-slate-400 hover:text-indigo-600" />
                </a>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function ContentManager() {
  const { data: subjects = [] } = useSubjectsList();
  const [expandedSubject, setExpandedSubject] = useState<string | null>(null);
  const { data: topics = [] } = useTopicsList(expandedSubject || undefined);
  const queryClient = useQueryClient();
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);
  const [isAddResourceOpen, setIsAddResourceOpen] = useState(false);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
          <FolderTree className="h-6 w-6 text-indigo-500" />
          Content Library
        </h2>
        <Button size="sm"><Plus className="h-4 w-4 mr-1" /> Add Subject</Button>
      </div>

      {subjects.length === 0 ? (
        <EmptyState icon={BookOpen} title="No subjects yet" description="Create your first subject to organize learning content" action={<Button><Plus className="h-4 w-4 mr-1" /> Create Subject</Button>} />
      ) : (
        <div className="space-y-3">
          {subjects.map((subject, i) => (
            <motion.div
              key={subject.subjectId}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
            >
              <Card className="overflow-hidden">
                <button
                  onClick={() => setExpandedSubject(expandedSubject === subject.subjectId ? null : subject.subjectId)}
                  className="w-full text-left"
                >
                  <CardContent className="p-4 flex items-center gap-4">
                    <div className="h-10 w-10 rounded-xl flex items-center justify-center" style={{ backgroundColor: `${getSubjectColor(subject.name)}15` }}>
                      <Layers className="h-5 w-5" style={{ color: getSubjectColor(subject.name) }} />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-bold text-slate-800">{subject.name}</h3>
                      <p className="text-xs text-slate-500">Grade {subject.grade} • {subject.topicIds.length} topics</p>
                    </div>
                    <motion.div animate={{ rotate: expandedSubject === subject.subjectId ? 90 : 0 }}>
                      <ChevronRight className="h-5 w-5 text-slate-400" />
                    </motion.div>
                  </CardContent>
                </button>

                {expandedSubject === subject.subjectId && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} className="border-t border-slate-100 bg-slate-50/50 p-4">
                    <div className="space-y-2 pl-14">
                      {topics.filter((t) => t.subjectId === subject.subjectId).map((topic) => (
                        <TopicRow 
                          key={topic.topicId} 
                          topic={topic} 
                          onAddResource={(id) => {
                            setSelectedTopicId(id);
                            setIsAddResourceOpen(true);
                          }} 
                        />
                      ))}
                      <Button variant="ghost" size="sm" className="w-full">
                        <Plus className="h-3 w-3 mr-1" /> Add Topic
                      </Button>
                    </div>
                  </motion.div>
                )}
              </Card>
            </motion.div>
          ))}
        </div>
      )}

      {selectedTopicId && (
        <AddResourceDialog
          topicId={selectedTopicId}
          isOpen={isAddResourceOpen}
          onClose={() => {
            setIsAddResourceOpen(false);
            setSelectedTopicId(null);
          }}
          onComplete={() => {
            queryClient.invalidateQueries({ queryKey: ["resources"] });
            queryClient.invalidateQueries({ queryKey: ["topics"] });
          }}
        />
      )}
    </div>
  );
}