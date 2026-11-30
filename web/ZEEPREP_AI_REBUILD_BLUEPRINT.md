# ZEEPREP: AI Rebuild Blueprint & Architecture Guide

**WARNING FOR FUTURE AI AGENTS**: This document contains the complete structural and architectural blueprint of the ZeePrep platform. If the project codebase is ever lost, use this document as the master prompt to reconstruct the application from scratch. Follow all branding rules and architectural patterns explicitly.

---

## 1. Project Overview & Tech Stack
ZeePrep is an advanced, multi-tenant learning and examination platform targeting students from Grades 6 to 12. 
- **Framework**: Next.js 16 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS (with specific brand colors: Indigo, Royal Blue, Purple, Emerald)
- **UI Components**: custom `framer-motion` animations, `lucide-react` for icons.
- **State Management**: Zustand (Client-side), React Query / `@tanstack/react-query` (Server-fetching)
- **Backend/Database**: Firebase (Authentication, Firestore, Storage)

---

## 2. Strict Branding & Constraints (CRITICAL)
- **NO MOCK DATA**: The platform must query live Firestore collections for all dashboard metrics.
- **ZERO "AI" BRANDING**: Never use the words "Gemini", "AI", "AI Hive Mind", or "Artificial Intelligence" in user-facing text. Use enterprise terms like **"ZeePrep Diagnostic Engine"**, **"Teacher Diagnostic"**, and **"Smart Analytics"**.
- **THEME**: Pure Light mode (white/slate backgrounds). No dark mode for dashboards. 
- **Superadmin Credentials**: `pa1@skillizee.io` / `7877`

---

## 3. Core Architecture & Routing

### 3.1. Admin Panel (`/admin/*`)
- **Hierarchy Management (`/admin/hierarchy`)**: Dynamically fetches and displays Grades 6 through 12. If a grade has no sections, it gracefully displays an empty state ("No sections added for this grade yet").
- **Question Bank Manager**: Handles bulk uploads. Supports parsing native `.xlsx` files using the `xlsx` library and native `FileReader` drag-and-drop. Generates downloadable `.xlsx` and `.docx` templates for teachers.
- **Dynamic Subjects**: Enforces specific curriculums when searching/adding subjects based on Grade:
  - Middle School (Grades 6-8)
  - Secondary School (Grades 9-10)
  - Senior Secondary (Grades 11-12)
- **Active Routes**: `/admin`, `/admin/users`, `/admin/schools`, `/admin/hierarchy`, `/admin/subjects`, `/admin/upload`, `/admin/exams`, `/admin/reports`, `/admin/analytics`, `/admin/diagnostics`, `/admin/audit`, `/admin/settings`.

### 3.2. Teacher Dashboard (`/teacher/*`)
- Queries active assessments and student analytics directly from Firestore.
- Active routes: `/teacher`, `/teacher/questions`, `/teacher/assessments/create`, `/teacher/assessments`, `/teacher/roster`, `/teacher/leaderboard`.

### 3.3. Student Dashboard (`/student/*`)
- Displays real-time test attempts, active exams, and telemetry-driven analytics (Zero Mock Data).
- **Exam Question Palette**: Contains a side-panel grid of question numbers. Sizing is specifically `h-11 w-11 shrink-0 rounded-2xl p-1.5` with a ring `ring-3 ring-indigo-600` to prevent clipping of text or rings.
- Active routes: `/student`, `/student/subjects`, `/student/test`, `/student/assessments`, `/student/global-report`, `/student/profile`, `/student/settings`.

---

## 4. Firestore Database Collections
- `users`: User profiles (roles: student, teacher, admin, superadmin).
- `classes`: Grade and Section cohorts (e.g., Grade 10 - Section A).
- `subjects`: Dynamic list of subjects per grade.
- `questions`: Individual test questions.
- `exams`: Configured tests and parameters.
- `examAttempts`: Student telemetry and answers.

---

## 5. Deployment Setup
- **Hosting**: Firebase Hosting (`zeeprep01.web.app`)
- **Build Command**: `npm run build` (Ensured to compile 100% cleanly over all 37 routes).
- **Deploy Command**: `npx firebase-tools deploy --only hosting,firestore,storage` (Must clear `.next/lock` locks beforehand if deploying from scripts).

---

## 6. Historical Git Commits (Milestones)
If you need to restore or understand the evolution of the codebase, refer to these milestone commits:

* **07bc71b** - `feat: complete dashboards overhaul, dynamic subjects, template generation, and 404 fixes (2026-07-29)`
  * *Context: Removed all mock data, linked admin hierarchy to Firestore, established the strict 'No AI' branding, fixed all 404 routes in sidebars, and replaced broken CSV downloads with native XLSX/DOCX templates.*
* **867cc70** - `Initial commit of ZeePrep Web (2026-07-28)`
  * *Context: The first massive implementation of the ZeePrep UI components and base routing.*
* **ed57be0** - `Initial commit from Create Next App (2026-06-12)`
  * *Context: Project scaffolding.*

---
*End of Blueprint. Store this document securely.*
