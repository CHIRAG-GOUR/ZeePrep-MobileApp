import { HierarchyManager } from "@/components/admin/hierarchy-manager";

export default function HierarchyPage() {
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-slate-800">School Organization</h1>
        <p className="text-sm text-slate-500 mt-1">Manage cohorts, grades, and sections</p>
      </div>
      <HierarchyManager />
    </div>
  );
}