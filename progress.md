# ZeePrep Mobile App — Development Progress & Architecture Log

## Overview
- **Project Directory**: `E:\1. Skillizee\Zee Prep - Mobile App`
- **Target Platform**: Android (Physical Device & Emulator) & iOS
- **Tech Stack**: React Native 0.86 (Expo SDK 57 / Expo Router), Next.js 16 website in `web/` (static export on Firebase Hosting `zeeprep01.web.app`), TypeScript, Firebase Auth & Firestore, Firebase Storage & Cloud Functions (FFmpeg HLS Transcoding), Expo Audio, Expo Video / ExoPlayer, React Native WebView, NativeWind/Tailwind.
- **Git Repository**: `https://github.com/CHIRAG-GOUR/ZeePrep-MobileApp.git` (Branch: `master`)
- **Current release**: 1.2.0, version code 5 (Play Store bundle `android/app/build/outputs/bundle/release/app-release.aab`, all four CPU types). Later fixes ship as EAS Update (OTA, runtime 1.2.0).

---

## Complete Feature & Progress History

### 1. Project Initialization & Web Isolation
- Initialized dedicated mobile codebase inside `E:\1. Skillizee\Zee Prep - Mobile App`.
- Enforced strict isolation: The original web application (`E:\1. Skillizee\Zee Prep`) remains 100% untouched and read-only.

### 2. Gemini 2.5 Flash Model Integration & AI Teacher Copilot (1-100 Question Generator)
- **Direct Model Endpoint**: Standardized `getModelEndpoints` in `src/services/ai.ts` to exclusively target `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${key}`.
- **1 to 100 Question Generator**: Added custom question count selector (1–100), topic, subject, and level parameters in `src/app/(teacher)/question-bank.tsx` using `gemini-2.5-flash`.
- **Question Bank Level Isolation**: Aligned parameter signatures in `getQuestionBank` so Level 1, Level 2, and Level 3 tabs filter items correctly.
- **Normalized Option Display (A/B/C/D)**: Fixed option normalizer in `src/utils/question-normalizer.ts` to always output clean A, B, C, D labels.

### 3. Single-Source Authoritative Report Engine & Invariant Validation (`src/services/report-engine.ts`)
- **Snapshot Source of Truth**: `calculateExamReport` uses the exact 25-question array loaded for that attempt (`questionsSnapshot`) as the single source of truth. Snapshots `questionsSnapshot` into `attempt.questions` and `report.detailedAnalysis`.
- **Strict Report Invariant**: Enforces `correctCount + wrongCount + unansweredCount === totalQuestions`. Throws `ReportIntegrityError` if any count or score invariant fails.
- **Non-Negative Score & Dynamic Weighting**: `obtainedMarks = sum(awardedMarks)`, `totalPossibleMarks = sum(q.marks || 1)`, `percentage = (obtainedMarks / totalPossibleMarks) * 100`.
- **Eliminated Stale Report Fallback**: Removed dangerous fallback from `getStudentReport` in `src/services/firestore.ts` that previously returned old 31-question report documents from other exams.
- **Local In-Memory Cache (`localReportCache`)**: Immediately retains generated reports in memory upon submission for zero-latency retrieval.

### 4. Canonical Answer Evaluator & Internal Option ID Elimination (`src/utils/answer-evaluator.ts`)
- **Universal Answer Resolver (`resolveOptionText`)**: Resolves internal database option IDs (`opt_q_a`, `opt_q_b`, `opt_q_ai_...`), letters (`"A"`, `"B"`), indices (`0..3`), labels (`"Option A"`), and objects (`{id, text}`) into clean, human-readable option text (e.g., `B. Irreversible change`).
- **Eliminated Internal IDs**: Completely removes `opt_q_a`, `opt_q_b`, and `opt_q_ai_...` strings from report UI screens. If an answer cannot be resolved, displays `"Answer unavailable"`.

### 5. 100% Responsive Question Analysis Layout (`src/app/results/[id].tsx`)
- **Vertical Stack Card Architecture**: Replaced squeezed horizontal metrics rows with a responsive vertical block layout.
- **Zero Text Clipping**: Full vertical wrapping for multi-line questions, long option texts, and small/large Android screens in portrait and landscape modes.

### 6. Role-Isolated AI Analysis & Faculty/Teacher Workflow Overhaul
- **Student View Isolation**: Completely removed AI/Gemini diagnostic cards, strong/weak topic cards, and AI suggestions from student report screens. Zero AI API calls are triggered when students view their reports.
- **Faculty/Teacher Diagnostic View**: Teacher view retains full Faculty Itemization and Faculty Performance Analysis generated from factual attempt telemetry.
- **Dual Collection Querying & Teacher Filtering**: `getTeacherReports` and `getAllStudentReports` query both `reports` and `examAttempts` collections in Firestore, merge `localReportCache` items, and apply safe authorization filtering by school, grade, and section.
- **Interactive Submissions & Search**: Added instant search bar to `src/app/(teacher)/reports.tsx` and made submission cards in `src/app/(teacher)/submissions.tsx` clickable to navigate directly to `/results/${r.id}` inside the Faculty portal.

### 7. Configurable Exam Attempt Limit Engine
- **Teacher Configuration (`src/app/(teacher)/exam-builder.tsx`)**: Added Maximum Attempts Allowed pill selector (1, 2, 3, 5, 10, Unlimited). Default = `1 Attempt`.
- **Attempt Tracking & Scorecard Preservation**: Generates deterministic IDs (`attempt_${examId}_${uid}_att${attemptNum}`) to prevent overwriting past scorecards.
- **Student Exam Tracking (`src/app/(tabs)/exams.tsx`)**: Displays `Attempts Used / Max Attempts` and disables starting exams when limits are reached.

### 8. Dynamic Role-Based Screen Protection (SuperAdmin Exemption)
- **Kotlin Security Module (`ScreenSecurityModule.kt`)**: Bridge module dynamically toggling `FLAG_SECURE`.
- **Role Control**: `user.role === "superadmin"` clears `FLAG_SECURE` to allow screenshots and screen recording; all other roles enforce `FLAG_SECURE`.

### 9. Enterprise Anti-Tampering & Security Hardening
- **ProGuard / R8 Bytecode Obfuscation**: Enabled minification and resource shrinking in Gradle release builds.
- **Hermes Bytecode Compilation**: Pre-compiles JavaScript source into Hermes binary bytecode (`.hbc`).

### 10. Teacher & Admin Real-Time Report Visibility Engine
- **Lifecycle Focus Refetch**: Integrated `useFocusEffect` and `useCallback` across `src/app/(teacher)/reports.tsx`, `src/app/(teacher)/submissions.tsx`, `src/app/(admin)/reports.tsx`, and `src/app/(superadmin)/analytics.tsx`.
- **Zero Restart Requirement**: Newly submitted student reports populate immediately when a Teacher or Admin opens or returns to the Reports screen without needing to reinstall, log out, or restart the app.
- **Interactive Search & Scoped Routing**: Added real-time search filtering across student names, exam titles, grades, and subjects, with seamless navigation to `/results/${report.id}`.

### 11. AI Suggested Resources for Weak Topics Architecture (`src/services/weak-topic-resource-engine.ts`)
- **Deterministic Weak Topic Derivation**: Factual weakness calculation based on question-level telemetry (`deriveFactualTopicBreakdown` with threshold `accuracy < 60%`).
- **Grounded AI Matching with Gemini 2.5 Flash**: Evaluates student mistakes against actual uploaded ZeePrep resources from the `study_resources` collection. Strict negative prompt constraints prevent fabrication or hallucination of fake resource IDs or URLs.
- **Zero-Failure Submission Contract**: Robust fallback to deterministic local keyword/topic matching if Gemini API or network is unavailable, ensuring exam report generation never fails.
- **In-App Resource Viewer (`ResourceViewerModal`)**: Interactive study resource cards in the Student Report screen allow students to instantly preview PDFs, video lectures, YouTube content, and documents directly from their report.

### 12. Strict Class/Grade + Subject Resource Recommendation Isolation (`src/services/weak-topic-resource-engine.ts`)
- **Deterministic Hard Filtering (Pre-AI)**: `isResourceEligibleForStudent` strictly requires `normalizeGrade(resource.grade) === normalizeGrade(student.grade)` AND `normalizeSubject(resource.subject) === normalizeSubject(student.subject)`. Cross-class (e.g. Class 7 to Class 8) and cross-subject (e.g. Mathematics to Science) recommendations are 100% blocked before the AI candidate pool is formed.
- **Defense-in-Depth Validation (Post-AI)**: Every recommended resource returned by Gemini 2.5 Flash undergoes re-validation against the student's authorized class, subject, and schoolId. Any non-matching recommendation is immediately discarded.
- **Uncovered Topic Guidance**: If a topic is not given or sufficiently explained in uploaded materials, renders the clear notice: *"Ask teacher to upload the resource or provide it."*

### 13. Permanent Multi-Layer Report Persistence & Recovery Architecture (`src/services/firestore.ts`)
- **Offline & Cross-Day Persistent Disk Layer**: Replaced fragile in-memory-only caching with persistent device storage powered by `expo-secure-store` / `localStorage` (`persistReportToDisk` and `loadPersistentReportsFromDisk`). Every submitted exam and fetched report is indexed and saved to disk.
- **10-Tier Multi-Layer Recovery Hierarchy**: `getStudentReport` checks in-memory RAM -> persistent device disk -> direct Firestore `reports` -> direct Firestore `examAttempts` -> ID prefix translations -> single-field queries (bypassing Firestore composite index limitations) -> full disk catalog hydration.
- **Permanent Visibility Across Restarts & Days**: Reports survive app closure, process termination, phone reboots, login/logout cycles, and network dropouts without ever disappearing.
- **Dual Presentation Switcher for Leadership**: Added an interactive view toggle in `src/app/results/[id].tsx` (`Student Scorecard View` vs `Faculty Detailed View`) for SuperAdmin and Admin, allowing instant inspection of either presentation powered by the same single underlying report document.
- **Real-Time Student Focus Sync (`useFocusEffect`)**: Student Reports tab now automatically refreshes historical exam reports upon screen focus with responsive retry handling.

### 14. Clean Academic Student Report Card & Teacher Diagnostics Separation (`src/app/results/[id].tsx`)
- **Academic Student Report Card Presentation**:
  1. *Exam Header & Hero Score*: Subject tag, exam title, class/grade, submission date, marks obtained/total, percentage, and performance rating badge (`Excellent Performance`, `Good Performance`, `Needs Revision`).
  2. *Question Summary Table*: Clean visual rows with indicators for Total Questions, Attempted, Correct (green), Wrong (red), and Unanswered (slate).
  3. *Time Analysis*: Total Time, Average Time per Question, and Most Time Spent topic (if available).
  4. *Your Weak Topics*: Student-friendly bullet list of identified weak topics (< 60% accuracy).
  5. *Improve Your Weak Topics*: Study materials (PDF, Video notes, Practice links) filtered strictly by class & subject with in-app viewer.
  6. *Strict Exclusions*: Excluded all teacher diagnostic reasoning, itemized question stacks, internal option IDs (`opt_q_a`), and faculty copilot notes from Student view.
- **Faculty Detailed Diagnostic View**:
  - Student Profile Banner (Name, Email/ID, Grade, Section, Subject, Exam Title, Attempt #, Timestamp).
  - Complete performance overview, question telemetry counts, and AI diagnostic insights (Strong topics, weak topics, conceptual gaps, teaching recommendations).
  - Full Question-by-Question itemized Analysis with full text resolution and answer evaluation.
- **SuperAdmin & Admin View Mode Toggle**:
  - Seamless toggle between `Student View` and `Teacher / Detailed View` on the same authoritative report data.

### 15. Teacher Remarks, Editable AI Insights, and Permanent Firebase Persistence (`src/services/firestore.ts`, `src/app/results/[id].tsx`)
- **Teacher Review & Annotation Layer (`TeacherReview` Model)**:
  - `overallRemark`: Multi-line academic observations and remedial goals for the student.
  - `topicRemarks`: Dictionary of topic-specific remedial notes tied directly to identified weak areas.
  - `questionRemarks`: Question-level feedback for incorrect or unanswered questions.
  - `aiInsights`: Retains both `original` Gemini output and `current` teacher-edited structure (`editedByTeacher: true`, `editedBy`, `editedByName`, `editedAt`).
- **AI Overwrite Protection**: Once a teacher modifies and saves AI insights, future report openings immediately load the teacher's persisted version and prevent Gemini from overwriting faculty work.
- **Immutable Core Assessment Calculations**: Authoritative scores, percentages, marks, question answers, and duration remain 100% immutable and strictly governed by `report-engine.ts`.
- **Permanent Multi-Tier Persistence (`saveTeacherReviewToReport`)**: Persists modifications atomically to Firestore (`reports` & `examAttempts`), disk storage (`SecureStore`), and in-memory cache with audit event logging.
- **Unsaved Changes Warning**: Alerts teachers if they attempt to exit the report screen with unsaved remarks.

### 16. Native Build & Git Deployment Verification
- **TypeScript Check**: `npx tsc --noEmit` -> **0 errors**.
- **Git Repository**: Pushed commits to `https://github.com/CHIRAG-GOUR/ZeePrep-MobileApp.git` (`master` branch).

### 17. AI Report Review Pointers, Resource Suggestions & Unified Web Build
- **Structured AI Review Pointers (`src/services/ai.ts`)**:
  - Transformed long-paragraph AI responses into 3–6 concise, actionable bullet points (`reviewPointers`) grounded strictly in the student's actual exam telemetry.
  - Zero hallucination / score conflict: scores and metrics remain 100% computed by `report-engine.ts`.
  - Robust deterministic fallback ensures review pointers always populate even if Gemini is unreachable.
- **Faculty Diagnostic & Review Pointers Display (`src/app/results/[id].tsx`)**:
  - Displays high-contrast, non-truncated Actionable Review Pointers at the top of the Faculty AI card.
  - Teachers can edit and persist custom review pointers alongside weak topics, strong topics, conceptual gaps, and teaching recommendations with full Firebase persistence.
- **Resource Deduplication & Resilience (`src/services/weak-topic-resource-engine.ts`)**:
  - Added strict `resourceId` deduplication across AI matches and local fallback matching.
  - Handled invalid/missing resources gracefully without app crashes.
- **Single Unified Codebase for Mobile + Web (`E:\1. Skillizee\Zee Prep - Mobile App`)**:
  - Enabled and validated Expo Web static export (`npx expo export -p web`) bundling all 63 routes to `dist/`.
  - Shared authentication, Firestore database (`zeeprep01`), storage, report engine, AI services, and role-based routing between mobile and web.
  - Existing web project (`E:\1. Skillizee\Zee Prep`) preserved 100% untouched as read-only reference.

### 18. Three-School Tenancy, Scale Hardening & Play Store Release (December 2026)
- **Schools**: Only Cambridge Court World School, Cambridge Court International School and Cambridge Court High School. Every user, exam, study item, attempt, report, leaderboard row, doubt, notification, study log, telemetry and presence record carries `schoolId`; Firestore and Storage rules keep each school's data separate (superadmins see all).
- **Moving a student**: changing a user's school moves their reports, attempts, leaderboard row and logs with them (`onUserSchoolChanged`).
- **Exams at scale**: 2nd-gen `examStart` / `examSubmit` / `examForceSubmit` (80 students per instance, up to 200 instances). `examWarmup` runs every 5 minutes and keeps exam servers warm only from 15 minutes before a scheduled exam until 15 minutes after it.
- **Admin pages at scale**: Users, Hierarchy, Analytics and Reports page through records and count on the server instead of downloading whole collections.
- **Bulk student import**: website Schools & Students page; Excel/CSV upload creates student accounts in the admin's own school (`importStudents`) and gives a one-time login sheet. Superadmins can add schools there.
- **Approvals**: self-registered students wait for their school admin's approval (app and website).
- **Study material**: can target several sections at once ("A, C").
- **Dashboard greeting**: profile photo plus Good morning / afternoon / evening / night; students are "Kid", teachers "Sir" or "Ma'am" (chosen on their profile).
- **Play Store compliance**: privacy policy, terms and account/data deletion pages served from the website (`/privacy-policy`, `/terms`, `/delete-account`, `/delete-data`). Deletion requests in the app and on the page open an email to support@skillizee.io (they previously only pretended to submit).
- **Verification**: unit tests 55/55, emulator rules and functions tests 71/71, app and website typecheck clean; production queries checked per role (own school allowed, other schools refused).
- **Open items**: real-phone push notification test; account deletion is handled by hand from the support inbox (no automatic deletion yet).

