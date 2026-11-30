# ZeePrep Web Application — Architecture & Master Context Guide

**Project Root:** `E:\1. Skillizee\Zee Prep`  
**Firebase Project ID:** `zeeprep01`  
**Live Hosting URL:** [https://zeeprep01.web.app](https://zeeprep01.web.app)  
**Last Updated:** August 8, 2026  

---

## 🏛️ Application Overview & Technology Stack

ZeePrep is a full-stack, enterprise-grade Smart LMS Platform and Diagnostic Assessment Portal for students, teachers, administrators, and super administrators.

- **Framework:** Next.js 16 (App Router, Static Export `output: "export"`)
- **Styling:** Vanilla CSS + Tailwind CSS v4 + Framer Motion
- **Language:** TypeScript (Strict mode)
- **State Management:** Zustand (`auth-store.ts`, `ui-store.ts`)
- **Server Data & Caching:** TanStack React Query v5
- **Backend & Auth:** Firebase Web JS SDK v10 (Auth, Firestore, Storage, Cloud Functions)
- **Deployment:** Firebase Hosting + 1st Gen Cloud Functions (`sendEmail`, `deleteUserAccount`)

---

## 🗄️ Firestore Collections (Single Source of Truth)

The application uses these exact Firestore collections defined in [`src/lib/constants.ts`](file:///E:/1.%20Skillizee/Zee%20Prep/src/lib/constants.ts):

| Collection | Purpose | Key Fields |
| :--- | :--- | :--- |
| `users` | User profiles & academic permissions | `uid`, `loginId`, `name`, `email`, `role`, `status`, `approvalStatus`, `classIds`, `subjectIds`, `assignedSections`, `grade`, `section`, `stream`, `board` |
| `loginIds` | Unique Login ID mapping index | `loginId` (Doc ID), `uid`, `email`, `role`, `createdAt` |
| `exams` | Published & draft assessments | `id`, `title`, `subject`, `grade`, `section`, `stream`, `durationMinutes`, `totalMarks`, `passingMarks`, `questionIds` |
| `examAssignments` | Exam distribution to classes | `id`, `examId`, `grade`, `section`, `assignedBy`, `createdAt` |
| `examAttempts` | Real-time student attempt state | `id`, `examId`, `studentId`, `answers`, `markedForReview`, `revisitedQuestions`, `timeSpentPerQuestion`, `status` |
| `reports` | Diagnostic diagnostic reports | `id`, `examId`, `studentId`, `score`, `percentage`, `passed`, `timeSpentSeconds`, `accuracy` |
| `questions` | Question bank items | `id`, `text`, `type`, `options`, `correctAnswer`, `marks`, `negativeMarks`, `subject`, `chapter`, `topic` |
| `notifications` | System & approval alerts | `id`, `type`, `teacherUid`, `teacherName`, `teacherEmail`, `subject`, `status`, `recipientSuperAdminIds` |
| `study_resources` | Curated learning materials | `id`, `title`, `type`, `url`, `subject`, `grade`, `section`, `stream`, `uploadedBy` |
| `invitations` | Exception registration links | `token` (Doc ID), `email`, `role`, `status`, `createdBy`, `createdAt` |
| `mail` | SMTP fallback queue for Cloud Functions | `to`, `message: { subject, text, html }`, `createdAt` |

---

## 🔐 Authentication, Onboarding & User Management Rules

1. **Unique Login IDs (`ZP-TCH-XXXXXX`, `ZP-STU-XXXXXX`, `ZP-ADM-XXXXXX`)**:
   - Server-generated via `src/lib/auth-provisioning.ts`. Indexed in `loginIds` collection. Users can log in using either their Email or Login ID.

2. **Dedicated Registration Routes**:
   - `/register/teacher`: Collects Full Name, Work Email, Password, Subject, Class (6-12), Section (A-E), Stream, Board. Supports Google Sign-In.
   - `/register/student`: Collects Full Name, Email, Password, Board, Class, Section, Stream, Phone. Supports Google Sign-In. Instant student dashboard access upon registration.
   - `/signup/teacher` and `/signup/student` automatically redirect to `/register/teacher` and `/register/student`.

3. **Trusted Domain Faculty Approval Workflow**:
   - **Trusted Domains:** `@cambridgecourtgroup.com`, `@cambridgecourtgroup.org`, `@ccischool.org`, `@skillizee.io`. Account is instantly activated (`status: "active"`, `approvalStatus: "approved"`).
   - **External/Untrusted Domains:** Account created as `pending`. Creates a `TEACHER_APPROVAL_REQUEST` notification in Firestore and displays a pending notice to the user.
   - **Super Admin Approval Panel (`/admin/users?tab=approvals`):** Displays pending teacher requests with `[Approve]`, `[Reject]`, and `[View Details]` actions. Approving assigns academic permissions and grants portal access.

4. **Spotify-Style Password Reset Portal**:
   - Resets redirect to `${origin}/reset-password`. Users verify their out-of-band code (`verifyResetCode`) and update their password cleanly (`completePasswordReset`). Passwords reside strictly in Firebase Authentication.

5. **2-Step Double Confirmation User Deletion**:
   - Any user can be permanently deleted from the Super Admin User Management panel (`/admin/users`).
   - **Step 1:** Initial warning showing user profile details.
   - **Step 2:** Requires explicitly typing **`DELETE`** to unlock the removal button.
   - **Purge:** Deletes Firestore profile, `loginIds` index, and triggers `deleteUserAccount` Cloud Function to delete user account & password from Firebase Authentication (`admin.auth().deleteUser(uid)`).

6. **Role Authorization & View Mode**:
   - `RoleGuard` (`src/components/shared/role-guard.tsx`) strictly checks real authenticated user role (`user.role`).
   - Topbar **VIEW MODE** switcher (`Super Admin` / `Teacher` / `Student`) is rendered ONLY for real Super Admins (`isRealSuperAdminUser(user)`). Completely hidden for Teachers and Students.

---

## 📁 Key File Map

```
src/
├── app/
│   ├── (auth)/
│   │   └── login/page.tsx               # Responsive dual-tab Teacher & Student Login
│   ├── (dashboard)/
│   │   ├── admin/
│   │   │   └── users/page.tsx           # Super Admin User Control & Teacher Approvals
│   │   ├── teacher/                     # Teacher Portal Dashboard & Exams
│   │   └── student/                     # Student Portal Dashboard & Assessments
│   ├── register/
│   │   ├── teacher/page.tsx             # Dedicated Teacher Registration
│   │   └── student/page.tsx             # Dedicated Student Registration
│   ├── reset-password/page.tsx          # Custom Password Reset Portal
│   └── change-password/page.tsx         # In-App Password Change
├── components/
│   ├── auth/
│   │   └── login-form.tsx               # Responsive login card component
│   ├── layout/
│   │   └── topbar.tsx                   # Topbar with Live Super Admin Notifications
│   └── shared/
│       └── role-guard.tsx               # Real-role authorization guard
├── lib/
│   ├── auth.ts                          # Firebase Auth methods & password resets
│   ├── teacher-auth.ts                  # Teacher registration, domain check & approvals
│   ├── student-auth.ts                  # Student registration & domain handling
│   ├── user-deletion.ts                 # 2-Step user & credential deletion helper
│   ├── firestore.ts                     # Single source of truth Firestore CRUD
│   └── constants.ts                     # Collection names & domain lists
├── stores/
│   └── auth-store.ts                    # User session store & View Mode isolation
└── types/
    └── index.ts                         # Complete TypeScript data models
```

---

## ⚡ Build & Deployment Guidelines

Before deploying any changes to the web application:

1. **Verify TypeScript compilation**:
   ```bash
   npx tsc --noEmit
   ```
2. **Build Next.js static export**:
   ```bash
   npm run build
   ```
3. **Deploy live to Firebase**:
   ```bash
   npx firebase deploy --force
   ```
