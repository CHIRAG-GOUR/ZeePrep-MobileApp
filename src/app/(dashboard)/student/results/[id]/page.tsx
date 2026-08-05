import { StudentResultDetailPage } from "@/components/student/student-result-detail";

export function generateStaticParams() {
  return [
    { id: "latest" },
    { id: "sample" },
    { id: "default" },
  ];
}

export default function ResultPage() {
  return <StudentResultDetailPage />;
}
