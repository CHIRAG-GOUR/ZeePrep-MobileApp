import { ResourceBrowser } from "@/components/student/resource-browser";

export default function ResourcesPage() {
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-slate-800">Study Resources</h1>
        <p className="text-sm text-slate-500 mt-1">Browse materials organized by subject and topic</p>
      </div>
      <ResourceBrowser />
    </div>
  );
}