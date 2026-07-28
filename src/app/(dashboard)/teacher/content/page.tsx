import { ContentManager } from "@/components/teacher/content-manager";

export default function ContentManagerPage() {
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-slate-800">Content Management</h1>
        <p className="text-sm text-slate-500 mt-1">Organize subjects, topics, and study resources</p>
      </div>
      <ContentManager />
    </div>
  );
}