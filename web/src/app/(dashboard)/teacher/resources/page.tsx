import { TeacherResourceManager } from "@/components/teacher/teacher-resource-manager";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Class Study Resources | ZeePrep Teacher",
  description: "Upload and manage study resources for your classes",
};

export default function TeacherResourcesPage() {
  return <TeacherResourceManager />;
}
