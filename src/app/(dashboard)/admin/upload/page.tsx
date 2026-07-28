import { SingleQuestionForm } from "@/components/admin/single-question-form";

export default function UploadPage() {
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-display font-bold text-text-on-light">Upload Question</h1>
        <p className="text-sm text-text-on-light-muted mt-1">Add individual questions to the question bank</p>
      </div>
      <SingleQuestionForm />
    </div>
  );
}
