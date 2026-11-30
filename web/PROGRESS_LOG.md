# ZeePrep - Development Progress Log

**Latest Status:** Active Production Build & Firebase Deployed  
**Hosting URL:** [https://zeeprep01.web.app](https://zeeprep01.web.app)  
**Date:** August 8, 2026  

---

## Summary of Completed Features & Architecture Overhauls

### 1. Authentication & Unique Login ID Architecture
- **Server-Side Unique Login IDs**: Every newly registered or invited user receives a globally unique Login ID (e.g., `ZP-TCH-7K4M92`, `ZP-STU-5PQ814`, `ZP-ADM-83LX21`). IDs are indexed in Firestore (`loginIds` collection).
- **Custom Spotify-Style Password Reset Portal**: Replaced default reset links with custom portal redirection to `/reset-password`, allowing users to set and verify their new password cleanly.
- **Password Security**: Passwords reside strictly in Firebase Authentication. Zero passwords stored in Firestore or emailed.

### 2. Separate Teacher & Student Registration Workflows
- **Dedicated Teacher Registration (`/register/teacher`)**:
  - Collects Full Name, Work Email, Password, Primary Subject, Class/Grade (6-12), Section (A-E), Stream (Science/Commerce/Arts), and Board.
  - Supports Google Sign-In with academic details setup.
  - **Trusted Domains** (`@cambridgecourtgroup.com`, `@cambridgecourtgroup.org`, `@ccischool.org`, `@skillizee.io`): Auto-activates account immediately upon registration.
  - **Untrusted/External Domains**: Account created in `pending` state; shows UI status *"Registration Submitted. Awaiting Super Admin Approval."*
- **Dedicated Student Registration (`/register/student`)**:
  - Supports Email/Password and Google Sign-In ("Continue with Google").
  - Collects Full Name, Email, Board, Class/Grade, Section, Stream, and Phone.
  - Highlights recognized institutional school domains (`RECOGNIZED_SCHOOL_DOMAINS`) while allowing independent student prep accounts. Instant dashboard access upon registration.
- **Legacy Redirects**: `/signup/teacher` and `/signup/student` automatically redirect to dedicated registration routes.

### 3. Super Admin Teacher Approval & Notification System
- **Teacher Approval Requests Panel (`/admin/users?tab=approvals`)**:
  - Displays all pending teacher requests with Name, Email, Domain badge, Subject, Requested Class/Section, Stream, and Registration Date.
  - **`[Approve]`**: Grants immediate Teacher Portal access and updates academic permissions (`classIds`, `assignedSections`, `subjectIds`).
  - **`[Reject]`**: Rejects request and denies portal access.
  - **`[View Details]`**: Modal view of full request metadata.
- **Super Admin Notification Center**:
  - Generates `TEACHER_APPROVAL_REQUEST` in Firestore `notifications` collection.
  - Topbar Bell icon shows live unread count badge strictly for Super Admin accounts.
  - Enqueues fallback email tasks in `mail` collection targeting `pa1@skillizee.io` and `tech@skillizee.io`.

### 4. Super Admin User Deletion & Access Controls
- **2-Step Double Confirmation Deletion**:
  - Added `Delete` buttons across all user tables in Super Admin User Control.
  - **Step 1**: Displays user details and warns about permanent deletion consequences.
  - **Step 2**: Requires typing **`DELETE`** into a confirmation input box before enabling permanent deletion.
- **Firebase Auth Account & Password Purge**:
  - Integrated `deleteUserAccount` Cloud Function executing `admin.auth().deleteUser(uid)` to purge account and password completely from Firebase Auth and delete Firestore documents.
- **View Mode Security**: View Mode switcher (`Super Admin` / `Teacher` / `Student`) is restricted strictly to real Super Admin accounts (`isRealSuperAdminUser`). Completely hidden for Teachers and Students.

### 5. Responsiveness & Firestore Security Rules Repair
- **Full Chrome Window Responsiveness**: Fixed vertical height clipping and `overflow-hidden` constraints on `/login`. Enabled smooth vertical scrolling (`overflow-y-auto min-h-screen`) across all laptop resolutions, tablets, and mobile viewports.
- **Firestore Security Rules**: Updated `firestore.rules` to allow public read access for pre-registration lookups and write access for teacher approval notifications and mail queue tasks.

---

## Deployment Status
- **TypeScript Verification**: `npx tsc --noEmit` passed with 0 errors.
- **Production Build**: `npm run build` static export completed cleanly across all 58 routes.
- **Firebase Live Deployment**: Firebase Hosting, Cloud Functions (`deleteUserAccount`, `sendEmail`), and Firestore rules deployed successfully to `zeeprep01`.
