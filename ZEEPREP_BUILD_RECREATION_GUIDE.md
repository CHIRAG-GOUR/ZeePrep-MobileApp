# 🏗️ ZeePrep Enterprise LMS — Step-by-Step Blueprint & Recreation Guide

> **Official Recreation Blueprint for ZeePrep (Cambridge Court Group Of Schools)**  
> This guide details every single module, file, service, database schema, and architectural layer built from scratch to recreate ZeePrep from scratch. Each step includes its corresponding **Git Commit Reference** for complete traceability.

---

## 📌 Executive Summary of Commit History

| Phase / Step | Git Commit Hash | Commit Message | Key Additions |
|---|---|---|---|
| **Phase 1** | `ed57be0` | *Initial commit from Create Next App* | Next.js 16 (App Router), Tailwind CSS v4, TypeScript baseline |
| **Phase 2** | `867cc70` | *Initial commit of ZeePrep Web* | Firebase Auth/Firestore SDK integration, Zustand state, basic structure |
| **Phase 3** | `07bc71b` | *feat: complete dashboards overhaul, dynamic subjects, template generation, and 404 fixes* | Multi-role dashboards (Admin/Teacher/Student), Lucide UI components |
| **Phase 4** | `e8b43ac` | *fix(student): resolve 404s, update empty states and add profile edit form* | Student result views, profile editing, dynamic route fallbacks |
| **Phase 5** | `1d11901` | *feat: Add interactive animated exam illustration, split-screen auth layout, subject cards revamp, exam rules modal & auto-save progress* | Split-screen login, JEE-style exam portal, anti-cheat detection, draft auto-save |
| **Phase 6 (Final)** | `0154969` | *feat(zeeprep): Complete 10/10 Enterprise LMS - Zero Emoji, Multi-Format Uploads, Fault-Tolerant Exams, Gemini AI Analytics, Bulk ZIP & Batch Session Promotion* | AI Question Generator, Remedial Micro-Quizzes, Bulk ZIP Downloader, Flashcards Deck, SuperAdmin Session Promoter, Offline IndexedDB, Nodemailer SMTP |

---

## 🛠️ Step-by-Step Recreation Workflow

### Step 1: Project Initialization & Core Tech Stack
Initialize a Next.js 16 project using TypeScript, App Router, and Tailwind CSS v4.

```bash
# Git Commit: ed57be0
npx -y create-next-app@latest ./ --typescript --tailwind --app --src-dir --import-alias "@/*"
npm install firebase firebase-admin lucide-react framer-motion @tanstack/react-query zustand xlsx jszip nodemailer canvas-confetti
```

#### Key Configuration Files:
- [next.config.ts](file:///E:/1.%20Skillizee/Zee%20Prep/next.config.ts): Configure static export, images, and package optimization rules.
- [firebase.json](file:///E:/1.%20Skillizee/Zee%20Prep/firebase.json): Configured for Firebase Hosting single-page application routing (`/out` directory deployment target `zeeprep01`).
- [firestore.rules](file:///E:/1.%20Skillizee/Zee%20Prep/firestore.rules): Rule-based access control matching Super Admin, Admin, Teacher, and Student roles.

---

### Step 2: Multi-Role Authentication System
- **Git Commits**: `867cc70`, `0154969`
- **Key Files**:
  - [src/lib/firebase.ts](file:///E:/1.%20Skillizee/Zee%20Prep/src/lib/firebase.ts): Firebase App, Auth, Firestore, and Storage initialization.
  - [src/lib/auth.ts](file:///E:/1.%20Skillizee/Zee%20Prep/src/lib/auth.ts): Custom `signIn()`, `signInWithGoogle()`, `signOut()`, and auto-provisioning logic for Super Admin (`tech@skillizee.io` & `pa1@skillizee.io`).
  - [src/components/auth/login-form.tsx](file:///E:/1.%20Skillizee/Zee%20Prep/src/components/auth/login-form.tsx): Split-screen enterprise login card featuring password visibility toggle, forgot password modal, and direct credentials support.
  - [src/components/shared/role-guard.tsx](file:///E:/1.%20Skillizee/Zee%20Prep/src/components/shared/role-guard.tsx): Role authorization gate preventing unauthorized cross-role route access.

#### Core Role Hierarchy:
```
Super Admin  ---> Full system control, batch session promotion, user management, global analytics
Admin        ---> School-wide setup, question bank versions, audit logs, resource monitoring
Teacher      ---> Question creation, AI question generation, class analytics, student report edits
Student      ---> Exam taking, offline state persistence, scorecards, remedial micro-quizzes, flashcards
```

---

### Step 3: Database Architecture (Firestore Collections)
- **Git Commit**: `867cc70`
- **Key File**: [src/lib/firestore.ts](file:///E:/1.%20Skillizee/Zee%20Prep/src/lib/firestore.ts)

#### Collections Structure:
1. `users`: Stores user profiles (`uid`, `name`, `email`, `role`, `schoolName`, `grade`, `classIds`, `status`).
2. `questions`: Stores assessment items (`subjectId`, `chapterId`, `topicId`, `grade`, `questionText`, `questionType`, `options`, `correctAnswer`, `marks`, `negativeMarks`, `difficulty`, `createdBy`).
3. `question_versions`: Immutable version snapshots of question banks for academic integrity.
4. `exams`: Exam schedules and configurations (`title`, `subjectId`, `grade`, `durationMinutes`, `totalMarks`, `passingMarks`, `versionIds`, `status`).
5. `exam_attempts`: Student submission records (`studentId`, `examId`, `score`, `percentage`, `passStatus`, `cheatingDetected`, `telemetryMap`, `answersMap`).
6. `resources`: Learning materials (`title`, `fileUrl`, `fileType`, `session`, `board`, `grade`, `subjectId`, `topicId`).
7. `doubts`: Community discussion Q&A threads with author roles and status flags.

---

### Step 4: High-Volume Multi-Format Resource Upload System
- **Git Commits**: `07bc71b`, `0154969`
- **Key Files**:
  - [src/components/teacher/teacher-resource-manager.tsx](file:///E:/1.%20Skillizee/Zee%20Prep/src/components/teacher/teacher-resource-manager.tsx): Drag-and-drop uploader supporting **PDF, DOC/DOCX, PPT/PPTX, XLS/XLSX, CSV, TXT, Images, Audio, Video, and ZIP**.
  - [src/components/student/resource-browser.tsx](file:///E:/1.%20Skillizee/Zee%20Prep/src/components/student/resource-browser.tsx): Interactive resource directory filterable by Session, Board, Class, Section, Subject, and Topic.
  - [src/services/resources.service.ts](file:///E:/1.%20Skillizee/Zee%20Prep/src/services/resources.service.ts): Firebase Storage upload helper with Firestore metadata indexing and real-time telemetry recording (`studyTime`, `pdfReadingTime`, `videoWatchProgress`).

---

### Step 5: Fault-Tolerant JEE/NEET Exam Engine
- **Git Commits**: `1d11901`, `0154969`
- **Key Files**:
  - [src/components/exam/jee-exam-portal.tsx](file:///E:/1.%20Skillizee/Zee%20Prep/src/components/exam/jee-exam-portal.tsx): Fullscreen examination portal with candidate split-screen view, question grid palette, review flags, and 5-second Firestore draft auto-save.
  - [src/lib/offline-exam-store.ts](file:///E:/1.%20Skillizee/Zee%20Prep/src/lib/offline-exam-store.ts): **IndexedDB & LocalStorage offline persistence layer**. Auto-syncs candidate answers upon Wi-Fi reconnection.
  - Anti-Cheat Protection: Tracks window focus loss & tab switches. Automatically disqualifies and locks exam attempt if limit is breached.

---

### Step 6: Evidence-Based Gemini AI Diagnostic Reports
- **Git Commits**: `07bc71b`, `0154969`
- **Key Files**:
  - [src/services/analytics.service.ts](file:///E:/1.%20Skillizee/Zee%20Prep/src/services/analytics.service.ts): Integrates Google Gemini API to produce diagnostic performance summaries based on real student telemetry.
  - [src/components/shared/exam-report-view.tsx](file:///E:/1.%20Skillizee/Zee%20Prep/src/components/shared/exam-report-view.tsx): Enterprise A4 print scorecard view with editable teacher remarks saved directly to Firestore.

---

### Step 7: 5 Key Enterprise Features (10/10 Additions)
- **Git Commit**: `0154969`

1. **AI-Powered Question Bank Generator**:
   - Files: [src/lib/ai-question-generator.ts](file:///E:/1.%20Skillizee/Zee%20Prep/src/lib/ai-question-generator.ts) & [src/components/admin/ai-question-generator-modal.tsx](file:///E:/1.%20Skillizee/Zee%20Prep/src/components/admin/ai-question-generator-modal.tsx)
   - Allows teachers to generate curriculum-aligned MCQs, integer, and multi-select questions via Gemini.

2. **Bulk Class Report Card ZIP Downloader**:
   - File: [src/lib/bulk-pdf-zip-downloader.ts](file:///E:/1.%20Skillizee/Zee%20Prep/src/lib/bulk-pdf-zip-downloader.ts)
   - Uses `JSZip` to package thousands of student scorecards into a single `.zip` file, preventing browser crashes.

3. **Personalized AI Remedial Micro-Quizzes**:
   - Files: [src/lib/remedial-quiz-generator.ts](file:///E:/1.%20Skillizee/Zee%20Prep/src/lib/remedial-quiz-generator.ts) & [src/components/student/student-result-detail.tsx](file:///E:/1.%20Skillizee/Zee%20Prep/src/components/student/student-result-detail.tsx)
   - Detects student weak topics (<50% accuracy) and instantly generates 5-question remedial quizzes.

4. **Formula & Concept Flashcard Revision Deck**:
   - Files: [src/lib/flashcards-data.ts](file:///E:/1.%20Skillizee/Zee%20Prep/src/lib/flashcards-data.ts) & [src/components/student/flashcard-revision-deck.tsx](file:///E:/1.%20Skillizee/Zee%20Prep/src/components/student/flashcard-revision-deck.tsx)
   - Interactive 3D flip card deck for Class 6–12 Physics, Chemistry, and Math formulas integrated into `/student/resources`.

5. **1-Click Batch Session Promotion Tool**:
   - Files: [src/lib/batch-session-promoter.ts](file:///E:/1.%20Skillizee/Zee%20Prep/src/lib/batch-session-promoter.ts) & [src/components/admin/batch-promotion-modal.tsx](file:///E:/1.%20Skillizee/Zee%20Prep/src/components/admin/batch-promotion-modal.tsx)
   - Enables Super Admins to promote entire class cohorts to the next grade for new academic sessions in 1 click.

---

### Step 8: Production Build & Deployment Command Sequence

```bash
# 1. Clean TypeScript Compilation & Static Export Check
npm run build

# 2. Deploy Audited Release to Firebase Hosting
npx firebase-tools deploy --only hosting
```

---

## 🌐 Live Production References
- **Hosted Application Domain**: `https://zeeprep01.web.app`
- **Super Admin Credentials**: `tech@skillizee.io` / `787700`
- **Institution Name**: Cambridge Court Group Of Schools
