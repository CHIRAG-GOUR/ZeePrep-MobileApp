# ZeePrep backend: exams, reports, security, deployment

One repository, one branch (`master`), one Firebase project (`zeeprep01`), one live link:

| Part | Folder | Build / deploy |
|---|---|---|
| Mobile app (Expo) | repository root (`src/`, `android/`) | `npm run build:apk:local` / Play Console workflow |
| Website (Next.js, static export) | `web/` | `npm run deploy:web` -> https://zeeprep01.web.app |
| Cloud Functions | `functions/` | `firebase deploy --only functions` |
| Firestore / Storage rules, indexes | root | `firebase deploy --only firestore,storage` |

Functions configuration lives in `functions/.env.zeeprep01` (git-ignored).

## Exam and report flow

| Step | Where | Notes |
|---|---|---|
| Start | `startExamAttempt` (callable) | Checks role, status, grade, schedule, prerequisite and `maxAttempts`; freezes the question snapshot in `examAttempts/{id}/private/snapshot`; returns questions **without answer keys** and a server `deadlineAt`. A second call resumes the active attempt. |
| Autosave | client `updateDoc(examAttempts/{id})` | Rules allow only answer/progress fields, only for the owner, only before `deadlineTs`. |
| Submit | `submitExamAttempt` (callable) | One transaction: scores the snapshot with `src/services/report-engine.ts` (bundled into `functions/shared/`), writes `reports/{id}`, marks the attempt submitted, updates `leaderboard/{studentId}`. Repeat calls return the existing report. Late calls are graded on the last autosave. |
| Staff end | `forceSubmitExamAttempt` (callable) | Supervising teacher or admin; same path as submit. |

Report ids equal attempt ids: `${uid}_${examId}`, then `_att2`, `_att3`, ...

## Security model (firestore.rules)

* Deny by default; every collection is listed.
* Roles come from `users/{uid}.role`; users cannot change their own role, status or Login ID.
* Students read only their own attempts and reports. Teachers read records whose `teacherId`
  is theirs or whose `grade` is in their `grade` / `classIds` / `assignedGrades`. Admins read all.
* Clients can never create or rescore attempts or reports.
* Login IDs are resolved by `resolveLoginId` (rate-limited per Login ID and per IP, sharded).

## Roles and permissions (RBAC)

A user's role is `users/{uid}.role`. No email address grants anything. The same matrix is
enforced in `firestore.rules`, `storage.rules`, Cloud Functions, and the website `RoleGuard`.

| Capability | student | teacher | admin | superadmin |
|---|---|---|---|---|
| Take exams, see own reports and leaderboard | yes | no | no | yes (exempt from proctoring) |
| Create/edit exams, questions, resources | no | own exams | yes | yes |
| See student attempts/reports | own only | own exams + assigned grades | all | all |
| End a student's attempt (force submit) | no | own exams + grades | yes | yes |
| Approve/disable students and teachers | no | no | yes | yes |
| Approve/disable/delete admins and superadmins | no | no | no | yes |
| Change roles (`setUserRole`) | no | no | student <-> teacher | any role, not own |
| Invite users | no | no | student, teacher, admin | any role |
| Platform settings, data migrations (`adminBackfill`) | no | no | no | yes |

* Role changes go only through the `setUserRole` function (audited in `auditLogs`); the rules
  reject any client write to `role` on an existing profile.
* Invitations are accepted by `acceptInvitation`, which creates the profile with exactly the
  invited role. Admin and superadmin invitations are honoured only if a superadmin issued them
  (admins may issue admin invitations).
* Students and pending teachers create their own profiles at sign-up (role `student`, or
  `teacher` with status `pending` until approved).
* The website's `user_role` cookie only routes the UI; data access is decided by the rules.
* Accounts can be (re)created with `provisionAccounts` (see `scripts/go-live.mjs`).

## Deploy order (production)

1. Rotate leaked credentials (see "Credentials" below), then set secrets:
   `firebase functions:secrets:set SMTP_USER`, `SMTP_PASSWORD`, `GEMINI_API_KEY`.
2. `npm run build:functions` then
   `firebase deploy --only functions,firestore:indexes` (from this repository).
   The deploy will propose deleting `onVideoUploadedHLS` (it only wrote fake HLS metadata): accept.
3. Release the updated website and mobile app.
4. As a superadmin, run the migrations (callable `adminBackfill`):
   `{mode: "scopes", collection: "reports"}` and then `"examAttempts"`, repeating with the
   returned `nextCursor` until it is `null`; then `{mode: "leaderboard"}`.
5. `firebase deploy --only firestore:rules,storage` (this is the step that closes public access).

Old app versions write attempts directly; after step 5 their submissions are rejected, so
ship the new app first and ask students to update. Everyone signs in once after updating
(earlier Android builds never persisted the Firebase session).

## Credentials that must be rotated

* Gmail app password formerly hard-coded in `functions/index.js` (in git history).
* Gemini API key from `.env` (`EXPO_PUBLIC_*` values are compiled into every APK and web build).
* Android release keystore embedded in `.github/workflows/*.yml` (Play App Signing upload-key reset).

## Tests

| Command | What it covers |
|---|---|
| `npm test` | Unit tests: answer evaluator and report engine (38) |
| `npm run test:emulator` | Firestore rules, exam lifecycle, staff force-submit, backfill, teacher activation, rate limits (44) |
| `npm run test:load` | Concurrency load test on the emulator (`LOAD_STUDENTS=1000` to scale) |

Firebase emulators need Java 21+ (Android Studio's bundled JBR works:
`JAVA_HOME="C:\Program Files\Android\Android Studio\jbr"`).

## Load test results (Firestore emulator, 2026-11-30)

Each simulated student: start, 3 autosaves, submit, duplicate submit; all students at once.

| Students | Requests | Errors | Reports | Leaderboard counted once | start p50 / p95 | submit p50 / p95 | autosave p50 / p95 |
|---|---|---|---|---|---|---|---|
| 300 | 1,800 | 0 | 300 | 300 | 4.7 s / 5.1 s | 2.8 s / 3.2 s | 0.23 s / 0.39 s |
| 1,000 | 6,000 | 0 | 1,000 | 1,000 | 13.0 s / 14.6 s | 6.4 s / 7.1 s | 1.2 s / 1.9 s |

What this shows: under a burst of 1,000 simultaneous submissions, every transaction stays
correct (no lost or duplicate reports, no double-counted leaderboard). No document is shared
between students, so production Firestore can process them in parallel.

What it does not show: production latency. The emulator is one local process, so the
latencies above grow with the size of the burst. Production capacity (Cloud Functions cold
starts, instance limits, Firestore quotas) has **not** been measured; run a staged test on a
separate Firebase project before claiming a concurrent-user figure.
