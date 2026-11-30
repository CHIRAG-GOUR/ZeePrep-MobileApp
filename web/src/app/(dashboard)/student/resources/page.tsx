import { ResourceBrowser } from "@/components/student/resource-browser";
import { FlashcardRevisionDeck } from "@/components/student/flashcard-revision-deck";

export default function ResourcesPage() {
  return (
    <div className="space-y-8">
      <div className="mb-2">
        <h1 className="text-2xl font-extrabold text-slate-800">Study Resources & Revision Decks</h1>
        <p className="text-sm text-slate-500 mt-1">Class 6–12 curriculum materials, chapter notes, and interactive formula decks</p>
      </div>

      {/* Interactive Revision Flashcards */}
      <FlashcardRevisionDeck />

      {/* Course Materials Browser */}
      <ResourceBrowser />
    </div>
  );
}