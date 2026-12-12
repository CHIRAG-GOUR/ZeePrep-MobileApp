"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/components/ui/toaster";
import { useAuthStore } from "@/stores/auth-store";
import { uploadResourceFile, createResource } from "@/services/resource.service";
import type { ResourceType } from "@/types";
import { Loader2, UploadCloud } from "lucide-react";

interface AddResourceDialogProps {
  topicId: string;
  isOpen: boolean;
  onClose: () => void;
  onComplete: () => void;
}

export function AddResourceDialog({ topicId, isOpen, onClose, onComplete }: AddResourceDialogProps) {
  const { user } = useAuthStore();
  const { toast } = useToast();
  const [type, setType] = useState<ResourceType>("pdf");
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const selectedFile = e.target.files[0];
      // Check size (20MB limit)
      if (selectedFile.size > 20 * 1024 * 1024) {
        toast({ title: "File too large", description: "Please select a file smaller than 20MB", variant: "destructive" });
        return;
      }
      setFile(selectedFile);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !type) return;

    if (type === "pdf" && !file) {
      toast({ title: "Missing File", description: "Please select a PDF file to upload", variant: "destructive" });
      return;
    }
    if ((type === "video_link" || type === "text") && !url) {
      toast({ title: "Missing URL", description: "Please enter a valid link", variant: "destructive" });
      return;
    }

    setIsUploading(true);
    setProgress(0);

    try {
      let finalUrl = url;

      if (type === "pdf" && file) {
        finalUrl = await uploadResourceFile(file, topicId, (p) => setProgress(p));
      }

      await createResource({
        topicId,
        type,
        title,
        url: finalUrl,
        uploadedBy: user?.uid || "admin",
      });

      toast({ title: "Resource Added", description: "Successfully added the resource to the topic", variant: "success" });
      
      // Reset form
      setTitle("");
      setUrl("");
      setFile(null);
      setType("pdf");
      
      onComplete();
      onClose();
    } catch (error) {
      console.error(error);
      toast({ title: "Upload Failed", description: "An error occurred while saving the resource", variant: "destructive" });
    } finally {
      setIsUploading(false);
      setProgress(0);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Add Learning Resource</DialogTitle>
          <DialogDescription>
            Upload a PDF or link a video to attach to this topic.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 py-4">
          <div className="space-y-2">
            <Label>Resource Type</Label>
            <Select value={type} onValueChange={(v: ResourceType) => setType(v)} disabled={isUploading}>
              <SelectTrigger>
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="pdf">PDF Document</SelectItem>
                <SelectItem value="video_link">Video Link</SelectItem>
                <SelectItem value="text">External Website / Article</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Title</Label>
            <Input 
              aria-label="e.g., Chapter 1 Introduction" placeholder="e.g., Chapter 1 Introduction" 
              value={title} 
              onChange={(e) => setTitle(e.target.value)} 
              disabled={isUploading}
              required
            />
          </div>

          {type === "pdf" ? (
            <div className="space-y-2">
              <Label>Upload PDF (Max 20MB)</Label>
              <Input 
                type="file" 
                accept=".pdf,application/pdf" 
                onChange={handleFileChange} 
                disabled={isUploading}
              />
              {file && <p className="text-xs text-slate-500 mt-1">Selected: {file.name}</p>}
            </div>
          ) : (
            <div className="space-y-2">
              <Label>{type === "video_link" ? "Video URL (YouTube/Vimeo)" : "Website URL"}</Label>
              <Input 
                type="url" 
                aria-label="https://..." placeholder="https://..." 
                value={url} 
                onChange={(e) => setUrl(e.target.value)} 
                disabled={isUploading}
                required
              />
            </div>
          )}

          {isUploading && type === "pdf" && (
            <div className="space-y-2">
              <div className="flex justify-between text-xs text-slate-500">
                <span>Uploading...</span>
                <span>{Math.round(progress)}%</span>
              </div>
              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-indigo-500 transition-all duration-300" 
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={onClose} disabled={isUploading}>
              Cancel
            </Button>
            <Button type="submit" disabled={isUploading}>
              {isUploading ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...</>
              ) : (
                <><UploadCloud className="mr-2 h-4 w-4" /> Save Resource</>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
