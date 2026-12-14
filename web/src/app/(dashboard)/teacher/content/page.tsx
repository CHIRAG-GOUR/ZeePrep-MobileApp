import { TeacherResourceManager } from "@/components/teacher/teacher-resource-manager";

// One upload screen for study material (same as /teacher/resources); the old topic-based
// content manager wrote to a separate collection students never saw.
export default function ContentManagerPage() {
  return <TeacherResourceManager />;
}
