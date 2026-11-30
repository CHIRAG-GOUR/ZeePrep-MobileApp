import os
from docx import Document
from docx.shared import Pt, Inches, RGBColor, Cm
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from datetime import datetime

# ─── Helpers ───────────────────────────────────────────────────────────

def set_cell_shading(cell, hex_color):
    shading = cell._element.get_or_add_tcPr()
    shading_elm = shading.makeelement(qn('w:shd'), {
        qn('w:fill'): hex_color,
        qn('w:val'): 'clear',
    })
    shading.append(shading_elm)

def add_styled_table(doc, headers, rows, col_widths=None):
    table = doc.add_table(rows=1 + len(rows), cols=len(headers))
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.style = 'Table Grid'
    # Header row
    for i, h in enumerate(headers):
        cell = table.rows[0].cells[i]
        cell.text = h
        for p in cell.paragraphs:
            for r in p.runs:
                r.bold = True
                r.font.size = Pt(10)
                r.font.color.rgb = RGBColor(255, 255, 255)
        set_cell_shading(cell, '064E3B')
    # Data rows
    for ri, row in enumerate(rows):
        for ci, val in enumerate(row):
            cell = table.rows[ri + 1].cells[ci]
            cell.text = str(val)
            for p in cell.paragraphs:
                for r in p.runs:
                    r.font.size = Pt(9)
            if ri % 2 == 1:
                set_cell_shading(cell, 'F0F0F0')
    if col_widths:
        for i, w in enumerate(col_widths):
            for row in table.rows:
                row.cells[i].width = Inches(w)
    doc.add_paragraph()

def bullet(doc, text, indent=0):
    p = doc.add_paragraph(text, style='List Bullet')
    if indent:
        p.paragraph_format.left_indent = Inches(indent)
    return p

def numbered(doc, text, indent=0):
    p = doc.add_paragraph(text, style='List Number')
    if indent:
        p.paragraph_format.left_indent = Inches(indent)
    return p

def body(doc, text):
    return doc.add_paragraph(text)

def h2(doc, text):
    return doc.add_heading(text, level=2)

def h3(doc, text):
    return doc.add_heading(text, level=3)

def h4(doc, text):
    return doc.add_heading(text, level=4)

def spacer(doc):
    doc.add_paragraph()

# ─── Main Document ─────────────────────────────────────────────────────

def main():
    doc = Document()

    # ─── COVER ─────────────────────────────────────────────────────────
    for _ in range(6):
        doc.add_paragraph()
    title = doc.add_heading('ZeePrep', 0)
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    sub = doc.add_heading('Implementation Plan & Product Requirements Document', 1)
    sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
    spacer(doc)
    meta = doc.add_paragraph()
    meta.alignment = WD_ALIGN_PARAGRAPH.CENTER
    meta.add_run('AI-Powered Exam Preparation & Deep Analytics Platform\n').bold = True
    meta.add_run(f'Version 2.0 — {datetime.now().strftime("%B %d, %Y")}\n')
    meta.add_run('SkilliZee Technologies\n')
    meta.add_run('CONFIDENTIAL')
    doc.add_page_break()

    # ─── TABLE OF CONTENTS placeholder ─────────────────────────────────
    doc.add_heading('Table of Contents', 1)
    toc_items = [
        '1. Executive Summary',
        '2. Technology Stack',
        '3. Design Language & UI/UX System',
        '4. Authentication & Security',
        '5. User Roles & RBAC Matrix',
        '6. Folder Structure & Architecture',
        '7. Firestore Database Schema',
        '8. Firebase Storage Structure',
        '9. Page Architecture & Routing',
        '10. Dashboard Specifications (Per Role)',
        '11. User Management System',
        '12. Question Bank & Excel Upload Engine',
        '13. Exam Builder',
        '14. Exam Portal (JEE-Style)',
        '15. Telemetry Engine',
        '16. AI Integration (Gemini API)',
        '17. Reports & Analytics',
        '18. Student Profile & Gamification',
        '19. Notifications System',
        '20. Global Search',
        '21. Settings',
        '22. Audit Logs',
        '23. Performance Optimization',
        '24. Accessibility',
        '25. UI Component Library',
        '26. Extra Features',
        '27. Implementation Phases & Roadmap',
        '28. Final Acceptance Criteria',
    ]
    for item in toc_items:
        doc.add_paragraph(item)
    doc.add_page_break()

    # ═══════════════════════════════════════════════════════════════════
    # 1. EXECUTIVE SUMMARY
    # ═══════════════════════════════════════════════════════════════════
    h2(doc, '1. Executive Summary')
    body(doc, (
        'ZeePrep is a production-grade, AI-powered exam preparation and deep analytics platform '
        'designed for competitive examinations including JEE, SAT, NEET, CUET, and Pre-Boards. '
        'The platform serves four distinct user roles — Superadmin, Admin, Teacher, and Student — '
        'each with dedicated dashboards, workflows, and access-controlled capabilities.'
    ))
    body(doc, (
        'The system replicates a real JEE-style exam environment with granular telemetry tracking '
        '(time per question, visit counts, answer changes, idle detection) and feeds this data into '
        'the Gemini AI API for deep, data-driven analysis. The AI generates predictive scores, '
        'identifies strengths/weaknesses by chapter and topic, and produces actionable study plans — '
        'all strictly from actual student performance data with zero hallucination.'
    ))
    body(doc, (
        'CRITICAL CONSTRAINT: The AI (Gemini) must NEVER generate, alter, or re-categorize questions. '
        'Teachers provide pre-categorized questions via Excel uploads (Level 1/2/3). AI is used '
        'exclusively for post-exam telemetry analysis, prediction, and reporting.'
    ))

    # ═══════════════════════════════════════════════════════════════════
    # 2. TECHNOLOGY STACK
    # ═══════════════════════════════════════════════════════════════════
    h2(doc, '2. Technology Stack')
    add_styled_table(doc,
        ['Layer', 'Technology', 'Version', 'Purpose'],
        [
            ['Frontend Framework', 'Next.js (App Router)', '16', 'Server/Client Components, routing, SSR/SSG'],
            ['UI Library', 'React', '19', 'Component rendering'],
            ['Language', 'TypeScript', '5+', 'Strict type safety across entire codebase'],
            ['Styling', 'Tailwind CSS', 'v4', 'CSS-first config, utility classes, design tokens'],
            ['UI Primitives', 'Radix UI', 'Latest', 'Accessible, unstyled primitives (Dialog, Select, Tabs, etc.)'],
            ['Animation', 'Framer Motion', '12+', 'Spring animations, layout animations, gestures'],
            ['Icons', 'Lucide React', 'Latest', 'Consistent outline icon set'],
            ['State (Client)', 'Zustand', 'v5', 'Client-side UI state only (not server data)'],
            ['State (Server)', 'TanStack React Query', 'v5', 'Server state, caching, mutations, optimistic updates'],
            ['Auth', 'Firebase Authentication', 'v12', 'Email login, session management, role claims'],
            ['Database', 'Cloud Firestore', 'v12', 'Real-time NoSQL, security rules, indexes'],
            ['Storage', 'Firebase Storage', 'v12', 'Question images, Excel uploads, PDFs, profile images'],
            ['Functions', 'Firebase Cloud Functions', 'v2', 'Server-side validation, AI calls, report generation'],
            ['Charts', 'Recharts', 'v3', 'Animated, responsive data visualization'],
            ['AI', 'Gemini API', 'Simple + Pro', 'Telemetry analysis, predictions, study plans'],
            ['Validation', 'Zod', 'v4', 'Runtime schema validation for forms and API payloads'],
            ['Excel Parsing', 'xlsx (SheetJS)', '0.18+', 'Parse and validate uploaded Excel files'],
            ['Dates', 'date-fns', 'v4', 'Date formatting and manipulation'],
            ['Deployment', 'Firebase Hosting', '-', 'Production hosting with CDN'],
        ],
        [2.0, 2.0, 0.6, 3.0]
    )

    # ═══════════════════════════════════════════════════════════════════
    # 3. DESIGN LANGUAGE
    # ═══════════════════════════════════════════════════════════════════
    h2(doc, '3. Design Language & UI/UX System')

    h3(doc, '3.1 Theme: Emerald Ink × Champagne Gold × Liquid Glass')
    body(doc, 'Inspired by Apple, Linear, and Framer. Premium glassmorphism with smooth spring animations, large rounded cards, blur backgrounds, and beautiful empty states.')

    h3(doc, '3.2 Color Tokens')
    add_styled_table(doc,
        ['Token', 'Value', 'Usage'],
        [
            ['--ink-deep', '#064E3B', 'Primary brand, sidebar bg, CTA fill, headers'],
            ['--ink-mid', '#0A6B52', 'Hover states, secondary green'],
            ['--ink-muted', '#1A8068', 'Tertiary green, borders on dark surfaces'],
            ['--champagne', '#F8E7C9', 'Page background base'],
            ['--champagne-deep', '#EDD5A8', 'Card dividers, borders on light surfaces'],
            ['--accent-gold', '#D4A017', 'Achievements, streaks, premium indicators'],
            ['--accent-coral', '#E05C4B', 'Errors, incorrect answers, destructive actions'],
            ['--accent-sky', '#38A3D4', 'Info callouts, AI tutor, links'],
            ['--accent-violet', '#7C5CBF', 'IRT ability score, advanced topic tags'],
            ['--text-on-dark', 'rgba(255,255,255,0.92)', 'Body text on dark backgrounds'],
            ['--text-on-light', '#1C3A2F', 'Body text on champagne / white'],
            ['--text-muted-light', '#4A6B5C', 'Muted text on light backgrounds'],
        ],
        [2.0, 2.5, 3.5]
    )

    h3(doc, '3.3 Glass System')
    bullet(doc, 'glass-dark: rgba(255,255,255,0.10) + blur(20px) saturate(160%) — used over #064E3B backgrounds')
    bullet(doc, 'glass-warm: rgba(255,255,255,0.72) + blur(16px) saturate(140%) — used over champagne page background')
    bullet(doc, 'Max 3 glass layers visible simultaneously. Never put glass on glass.')

    h3(doc, '3.4 Typography')
    add_styled_table(doc,
        ['Role', 'Font', 'Weight', 'Size', 'Usage'],
        [
            ['Display', 'Poppins', '700', '32-48px', 'Hero headings, empty state H1'],
            ['Heading', 'Poppins', '600', '20-28px', 'Page titles, section headers'],
            ['Body', 'Inter', '400', '15-16px', 'General content'],
            ['Body Strong', 'Inter', '600', '15-16px', 'Labels, stat values'],
            ['Mono', 'JetBrains Mono', '400', '13-14px', 'Score values, theta display, code'],
        ],
        [1.0, 1.5, 0.8, 1.0, 3.0]
    )

    h3(doc, '3.5 Motion')
    bullet(doc, 'Spring: { type: "spring", stiffness: 220, damping: 26 }')
    bullet(doc, 'Entrance: { initial: {opacity:0, y:12}, animate:{opacity:1, y:0} }')
    bullet(doc, 'Answer reveal: 200ms delay → staggered 60ms per option → explanation slides up')
    bullet(doc, 'All animations respect prefers-reduced-motion media query')

    h3(doc, '3.6 Shape Tokens')
    bullet(doc, 'Cards: border-radius: 20px (glass cards), 16px (inline cards)')
    bullet(doc, 'Buttons: border-radius: 999px (pill shape)')
    bullet(doc, 'Inputs: border-radius: 14px')
    bullet(doc, 'Badges/tags: border-radius: 10px')

    h3(doc, '3.7 Responsive Strategy')
    bullet(doc, 'Desktop-first approach, fully responsive down to mobile')
    bullet(doc, 'Dashboard grid: 1-col mobile, 2-col tablet, 3-col desktop')
    bullet(doc, 'Sidebar collapses to bottom tab bar on mobile (5 items max)')
    bullet(doc, 'Reduce glass blur to blur(12px) on mobile for performance')

    h3(doc, '3.8 Modes')
    bullet(doc, 'Light Mode (default): Champagne page background')
    bullet(doc, 'Dark Mode: Ultra-deep emerald (#021F18) page background, glass cards adjust opacity')

    # ═══════════════════════════════════════════════════════════════════
    # 4. AUTHENTICATION & SECURITY
    # ═══════════════════════════════════════════════════════════════════
    h2(doc, '4. Authentication & Security')

    h3(doc, '4.1 Firebase Authentication')
    bullet(doc, 'Email/Password login')
    bullet(doc, 'Forgot Password flow with email reset link')
    bullet(doc, 'Remember Me — persistent session token')
    bullet(doc, 'Session management — auto-refresh, idle timeout')
    bullet(doc, 'Custom Claims for role (superadmin, admin, teacher, student) set via Cloud Functions')

    h3(doc, '4.2 Role-Based Route Protection')
    bullet(doc, 'Next.js middleware.ts validates Firebase token + custom claims on every request')
    bullet(doc, 'Unauthorized routes redirect to /login or /unauthorized')
    bullet(doc, 'No client-side privilege escalation — all sensitive operations validated server-side via Cloud Functions')

    h3(doc, '4.3 Security Measures')
    add_styled_table(doc,
        ['Measure', 'Implementation'],
        [
            ['Firestore Rules', 'Role-based read/write rules per collection. No open collections.'],
            ['Cloud Function Validation', 'All write operations for users, exams, and reports validated server-side'],
            ['Input Sanitization', 'Zod validation on all forms and API payloads before Firestore writes'],
            ['Rate Limiting', 'Cloud Functions enforce rate limits on login attempts, uploads, AI calls'],
            ['Secure File Upload', 'File type validation, size limits, virus scanning on Excel/image uploads'],
            ['JWT Validation', 'Firebase ID tokens verified on every API route and Cloud Function'],
            ['CORS', 'Strict CORS policy on all Firebase endpoints'],
            ['XSS Prevention', 'React DOM escaping + Content Security Policy headers'],
        ],
        [2.5, 5.5]
    )

    # ═══════════════════════════════════════════════════════════════════
    # 5. RBAC MATRIX
    # ═══════════════════════════════════════════════════════════════════
    h2(doc, '5. User Roles & RBAC Matrix')

    h3(doc, '5.1 Superadmin')
    bullet(doc, 'Create / Edit / Delete Admins')
    bullet(doc, 'Create / Edit / Delete Teachers')
    bullet(doc, 'Create / Edit / Delete Students')
    bullet(doc, 'View every report across all users')
    bullet(doc, 'View system-wide analytics and audit logs')
    bullet(doc, 'Manage all exams, question banks, subjects, classes')

    h3(doc, '5.2 Admin')
    bullet(doc, 'Create / Edit Teachers and Students')
    bullet(doc, 'Assign Teachers to classes')
    bullet(doc, 'Assign Students to classes')
    bullet(doc, 'Manage Classes')
    bullet(doc, 'Create Exams, View Reports')
    bullet(doc, 'CANNOT create or modify other Admins')

    h3(doc, '5.3 Teacher')
    bullet(doc, 'Upload Questions via Excel')
    bullet(doc, 'Manage personal Question Banks')
    bullet(doc, 'Create Exams, Assign Exams to classes/students')
    bullet(doc, 'View Student Analytics and Class Analytics')
    bullet(doc, 'CANNOT access administration or user management')

    h3(doc, '5.4 Student')
    bullet(doc, 'Attempt Exams in JEE-style portal')
    bullet(doc, 'View own Subject-Wise and Global Reports')
    bullet(doc, 'View AI Predictions and Recommendations')
    bullet(doc, 'View Dashboard with stats, streaks, achievements')

    h3(doc, '5.5 RBAC Permission Matrix')
    add_styled_table(doc,
        ['Permission', 'Superadmin', 'Admin', 'Teacher', 'Student'],
        [
            ['Create Admin', '✅', '❌', '❌', '❌'],
            ['Create Teacher', '✅', '✅', '❌', '❌'],
            ['Create Student', '✅', '✅', '❌', '❌'],
            ['Delete Users', '✅', '❌', '❌', '❌'],
            ['Upload Questions', '✅', '✅', '✅', '❌'],
            ['Create Exams', '✅', '✅', '✅', '❌'],
            ['Attempt Exams', '❌', '❌', '❌', '✅'],
            ['View All Reports', '✅', '✅', '❌', '❌'],
            ['View Own Reports', '—', '—', '—', '✅'],
            ['View Class Analytics', '✅', '✅', '✅', '❌'],
            ['Manage Subjects/Classes', '✅', '✅', '❌', '❌'],
            ['View Audit Logs', '✅', '❌', '❌', '❌'],
            ['System Settings', '✅', '❌', '❌', '❌'],
            ['AI Predictions', '✅', '✅', '✅ (class)', '✅ (self)'],
        ],
        [2.5, 1.2, 1.2, 1.2, 1.2]
    )

    # ═══════════════════════════════════════════════════════════════════
    # 6. FOLDER STRUCTURE
    # ═══════════════════════════════════════════════════════════════════
    h2(doc, '6. Folder Structure & Architecture')
    body(doc, 'Enterprise-grade, feature-based folder structure:')
    code_block = (
        'src/\n'
        '├── app/                         # Next.js App Router\n'
        '│   ├── (auth)/                  # Login, Register, Forgot Password\n'
        '│   ├── (dashboard)/             # All authenticated routes\n'
        '│   │   ├── student/             # Student portal pages\n'
        '│   │   ├── teacher/             # Teacher portal pages\n'
        '│   │   ├── admin/               # Admin portal pages\n'
        '│   │   └── superadmin/          # Superadmin portal pages\n'
        '│   ├── exam/[examId]/           # JEE-style exam portal (isolated layout)\n'
        '│   ├── globals.css              # Design tokens, glass classes\n'
        '│   └── layout.tsx               # Root layout\n'
        '├── components/\n'
        '│   ├── ui/                      # Reusable UI primitives (Button, Input, Card, etc.)\n'
        '│   ├── student/                 # Student-specific components\n'
        '│   ├── teacher/                 # Teacher-specific components\n'
        '│   ├── admin/                   # Admin-specific components\n'
        '│   ├── exam/                    # Exam portal components\n'
        '│   ├── charts/                  # Recharts wrappers\n'
        '│   └── shared/                  # Sidebar, Topbar, Search, Notifications\n'
        '├── hooks/                       # All data-fetching hooks (React Query)\n'
        '├── services/                    # Firebase service layer (Firestore CRUD)\n'
        '├── stores/                      # Zustand stores (UI state only)\n'
        '├── lib/\n'
        '│   ├── firebase.ts              # Firebase app initialization\n'
        '│   ├── ai/                      # Gemini API integration\n'
        '│   ├── excel/                   # Excel parsing & validation\n'
        '│   └── utils.ts                 # Shared utilities\n'
        '├── types/                       # TypeScript interfaces & types\n'
        '├── providers/                   # React Context providers\n'
        '├── middleware.ts                # Route protection middleware\n'
        '└── actions/                     # Server Actions (Next.js)\n'
    )
    doc.add_paragraph(code_block)

    # ═══════════════════════════════════════════════════════════════════
    # 7. FIRESTORE SCHEMA
    # ═══════════════════════════════════════════════════════════════════
    h2(doc, '7. Firestore Database Schema')
    body(doc, 'Every collection is documented with its fields, types, and relationships.')

    h3(doc, '7.1 Collections Overview')
    add_styled_table(doc,
        ['Collection', 'Purpose', 'Key Fields'],
        [
            ['users', 'All user accounts', 'uid, email, displayName, role, status, profileImage, createdAt'],
            ['subjects', 'Academic subjects', 'name, code, grade, description, status'],
            ['chapters', 'Chapters within subjects', 'subjectId, name, order, topicCount'],
            ['topics', 'Topics within chapters', 'chapterId, subjectId, name, order'],
            ['questions', 'Individual questions', 'subjectId, chapterId, topicId, difficulty, text, options, correctAnswer, explanation, marks, negativeMarks, type, imageUrl, createdBy'],
            ['questionBanks', 'Grouped question sets', 'name, subjectId, teacherId, questionIds, createdAt'],
            ['questionUploads', 'Upload audit trail', 'teacherId, fileName, totalQuestions, validCount, errorCount, status, uploadedAt'],
            ['classes', 'Student groups / cohorts', 'name, grade, section, teacherIds, studentIds'],
            ['exams', 'Exam definitions', 'title, subjectIds, questionIds, duration, totalMarks, negativeMarking, shuffle, instructions, status, createdBy'],
            ['examAssignments', 'Exam → class/student mapping', 'examId, classIds, studentIds, scheduledDate, startTime, endTime, password, status'],
            ['examAttempts', 'Student exam sessions', 'examId, studentId, startedAt, submittedAt, totalTime, status, score, answers[]'],
            ['answers', 'Per-question answers', 'attemptId, questionId, selectedOption, isCorrect, timeSpent, visitCount, answerChanges, skipped'],
            ['telemetry', 'Deep behavioral data', 'attemptId, questionId, timestamps[], mouseclicks, navigationPattern, idleTime, fastGuess, thinkingTime'],
            ['reports', 'Generated reports', 'studentId, examId, type (subject/global), data{}, generatedAt'],
            ['predictions', 'AI-generated predictions', 'studentId, predictedScore, predictedRank, confidence, strengths[], weaknesses[], studyPlan{}, generatedAt'],
            ['notifications', 'User notifications', 'userId, type, title, message, read, createdAt'],
            ['settings', 'App / user settings', 'userId, theme, language, notificationPrefs, examPrefs'],
            ['auditLogs', 'System audit trail', 'actorId, action, targetType, targetId, details, timestamp, ip'],
        ],
        [1.5, 1.8, 5.0]
    )

    h3(doc, '7.2 Question Document Schema (Detailed)')
    add_styled_table(doc,
        ['Field', 'Type', 'Required', 'Description'],
        [
            ['id', 'string (auto)', 'Yes', 'Firestore document ID'],
            ['subjectId', 'string (ref)', 'Yes', 'Reference to subjects collection'],
            ['chapterId', 'string (ref)', 'Yes', 'Reference to chapters collection'],
            ['topicId', 'string (ref)', 'Yes', 'Reference to topics collection'],
            ['difficulty', 'number (1|2|3)', 'Yes', 'Level 1=Easy, Level 2=Medium, Level 3=Hard'],
            ['questionText', 'string', 'Yes', 'The question body (supports basic formatting)'],
            ['options', 'array<{id, text}>', 'For MCQ', 'Array of 4 option objects'],
            ['correctAnswer', 'string | string[]', 'Yes', 'Option ID(s) for correct answer(s)'],
            ['explanation', 'string', 'No', 'Detailed explanation of the answer'],
            ['marks', 'number', 'Yes', 'Marks awarded for correct answer'],
            ['negativeMarks', 'number', 'No', 'Marks deducted for wrong answer (default 0)'],
            ['questionType', 'enum', 'Yes', 'MCQ | Integer | MultipleCorrect | Paragraph'],
            ['imageUrl', 'string', 'No', 'Firebase Storage URL for question image'],
            ['createdBy', 'string (ref)', 'Yes', 'Teacher UID who uploaded this question'],
            ['status', 'enum', 'Yes', 'active | inactive | flagged'],
            ['createdAt', 'timestamp', 'Yes', 'Auto-generated creation timestamp'],
            ['updatedAt', 'timestamp', 'Yes', 'Auto-generated update timestamp'],
        ],
        [1.5, 1.5, 0.8, 4.5]
    )

    h3(doc, '7.3 Telemetry Document Schema (Per Question)')
    add_styled_table(doc,
        ['Field', 'Type', 'Description'],
        [
            ['attemptId', 'string (ref)', 'Reference to examAttempts document'],
            ['questionId', 'string (ref)', 'Reference to questions document'],
            ['timeSpentMs', 'number', 'Total milliseconds spent on this question'],
            ['visitCount', 'number', 'How many times the student visited this question'],
            ['answerChanges', 'number', 'How many times the answer was changed'],
            ['skipCount', 'number', 'How many times skipped past without answering'],
            ['finalAnswer', 'string | null', 'The submitted answer (null if unanswered)'],
            ['openTimestamps', 'array<timestamp>', 'Every timestamp the question was opened'],
            ['closeTimestamps', 'array<timestamp>', 'Every timestamp the question was closed'],
            ['avgThinkingTimeMs', 'number', 'Average thinking time per visit'],
            ['longestPauseMs', 'number', 'Longest single pause on this question'],
            ['isFastGuess', 'boolean', 'true if answered in < 5 seconds'],
            ['isCorrect', 'boolean', 'Whether the final answer was correct'],
            ['idleTimeMs', 'number', 'Total idle/inactive time on this question'],
            ['mouseClicks', 'number', 'Total mouse click events on this question'],
            ['navigationPattern', 'string', 'Encoded nav path (e.g., "next,next,jump:15,prev")'],
        ],
        [2.0, 1.5, 5.0]
    )

    # ═══════════════════════════════════════════════════════════════════
    # 8. FIREBASE STORAGE
    # ═══════════════════════════════════════════════════════════════════
    h2(doc, '8. Firebase Storage Structure')
    body(doc, 'Organized storage buckets:')
    code_block = (
        'storage/\n'
        '├── question-images/       # Images embedded in questions\n'
        '│   └── {questionId}/      # Per-question folder\n'
        '├── excel-uploads/         # Raw Excel files from teachers\n'
        '│   └── {uploadId}/        # Per-upload folder\n'
        '├── profile-images/        # User avatars\n'
        '│   └── {userId}.webp      # Optimized profile image\n'
        '├── report-pdfs/           # Generated PDF reports\n'
        '│   └── {reportId}.pdf     # Downloadable report\n'
        '└── student-images/        # Student-uploaded images\n'
    )
    doc.add_paragraph(code_block)

    # ═══════════════════════════════════════════════════════════════════
    # 9. PAGE ARCHITECTURE
    # ═══════════════════════════════════════════════════════════════════
    h2(doc, '9. Page Architecture & Routing')

    h3(doc, '9.1 Auth Pages')
    add_styled_table(doc,
        ['Route', 'Page', 'Description'],
        [
            ['/login', 'Login', 'Email/password, Remember Me, role-based redirect after login'],
            ['/forgot-password', 'Forgot Password', 'Email-based password reset'],
            ['/unauthorized', 'Unauthorized', 'Shown when user accesses a route outside their role'],
        ],
        [2.5, 1.5, 4.5]
    )

    h3(doc, '9.2 Student Routes')
    add_styled_table(doc,
        ['Route', 'Page', 'Key Features'],
        [
            ['/student/dashboard', 'Dashboard', 'Hero banner, quick stats, upcoming exams, recent results, streak, XP'],
            ['/student/exams', 'Exam List', 'Available exams, assigned exams, past attempts'],
            ['/student/exams/[examId]', 'Exam Detail', 'Instructions, duration, question count, Start button'],
            ['/student/results', 'Results List', 'All past exam results with scores, dates'],
            ['/student/results/[attemptId]', 'Result Detail', 'Subject report: correct/incorrect/skipped, chapter analysis'],
            ['/student/analytics', 'Global Report', 'Cross-subject analysis, trends, AI predictions, radar charts'],
            ['/student/profile', 'Profile', 'Avatar, badges, achievements, rank, streak, XP, study stats'],
            ['/student/notifications', 'Notifications', 'Exam assigned, results ready, reminders'],
            ['/student/settings', 'Settings', 'Theme, notification preferences, password change'],
        ],
        [2.5, 1.2, 4.5]
    )

    h3(doc, '9.3 Teacher Routes')
    add_styled_table(doc,
        ['Route', 'Page', 'Key Features'],
        [
            ['/teacher/dashboard', 'Dashboard', 'Stats, recent uploads, class performance, upcoming exams'],
            ['/teacher/questions', 'Question Bank', 'View/search/filter all uploaded questions'],
            ['/teacher/questions/upload', 'Upload Questions', 'Excel upload with validation, preview, confirm'],
            ['/teacher/exams', 'Exam List', 'Created exams, published, draft, scheduled'],
            ['/teacher/exams/create', 'Exam Builder', 'Wizard: subjects → chapters → difficulty → settings → publish'],
            ['/teacher/exams/[examId]', 'Exam Detail', 'Preview, assign, view results, analytics'],
            ['/teacher/classes', 'Class Management', 'Roster, mastery heatmap, student detail'],
            ['/teacher/classes/[classId]', 'Class Detail', 'Student list, analytics, performance grid'],
            ['/teacher/analytics', 'Class Analytics', 'Per-subject mastery heatmap across all students'],
            ['/teacher/settings', 'Settings', 'Profile, password, notification preferences'],
        ],
        [2.5, 1.2, 4.5]
    )

    h3(doc, '9.4 Admin Routes')
    add_styled_table(doc,
        ['Route', 'Page', 'Key Features'],
        [
            ['/admin/dashboard', 'Dashboard', 'KPI cards, system health, recent activity, user counts'],
            ['/admin/users', 'User Management', 'CRUD for teachers/students, search, filters, bulk import'],
            ['/admin/users/[userId]', 'User Detail', 'Profile, activity, assigned classes, reports'],
            ['/admin/classes', 'Class Management', 'Create/edit classes, assign teachers/students'],
            ['/admin/subjects', 'Subject Management', 'CRUD for subjects, chapters, topics'],
            ['/admin/exams', 'Exam Overview', 'All exams across teachers, status, analytics'],
            ['/admin/reports', 'Reports', 'Telemetry charts, filtered by cohort/grade/subject/time'],
            ['/admin/questions', 'Question Bank Browser', 'Filterable grid of all questions, inline preview'],
            ['/admin/audit', 'Audit Logs', 'Timestamped log of all admin operations'],
            ['/admin/settings', 'System Settings', 'Platform configuration'],
        ],
        [2.5, 1.5, 4.5]
    )

    h3(doc, '9.5 Superadmin Routes')
    body(doc, 'Superadmin inherits all Admin routes plus:')
    add_styled_table(doc,
        ['Route', 'Page', 'Key Features'],
        [
            ['/superadmin/admins', 'Admin Management', 'Create/Edit/Delete admin accounts'],
            ['/superadmin/system', 'System Health', 'Firebase status, read/write counts, error rates'],
        ],
        [2.5, 1.5, 4.5]
    )

    h3(doc, '9.6 Exam Portal (Isolated Layout)')
    add_styled_table(doc,
        ['Route', 'Page', 'Key Features'],
        [
            ['/exam/[examId]', 'JEE-Style Exam', 'Fullscreen, no sidebar, progress header only, question palette, timer, telemetry'],
            ['/exam/[examId]/review', 'Exam Review', 'Post-submission review with correct answers, explanations'],
        ],
        [2.5, 1.5, 4.5]
    )

    # ═══════════════════════════════════════════════════════════════════
    # 10. DASHBOARDS
    # ═══════════════════════════════════════════════════════════════════
    h2(doc, '10. Dashboard Specifications (Per Role)')

    h3(doc, '10.1 Student Dashboard')
    bullet(doc, 'Hero Banner: Gradient (#064E3B → #0A6B52), greeting, streak count, XP, quick CTA buttons')
    bullet(doc, 'Quick Stats (4 cards): Total Exams, Average Score, Current Streak, Global Rank')
    bullet(doc, 'Upcoming Exams: List of assigned exams with countdown timers')
    bullet(doc, 'Recent Results: Horizontal scroll of test result cards with score rings')
    bullet(doc, 'Ability Radar: 6-axis Recharts RadarChart by subject')
    bullet(doc, 'Study Streak Calendar: GitHub-style heatmap, last 90 days')
    bullet(doc, 'AI Insights Card: Latest prediction summary from Gemini')

    h3(doc, '10.2 Teacher Dashboard')
    bullet(doc, 'Stats: Total Students, Active Exams, Questions Uploaded, Average Class Performance')
    bullet(doc, 'Recent Uploads: Last 5 Excel uploads with status (processing/complete/error)')
    bullet(doc, 'Class Performance: Bar chart comparing class averages')
    bullet(doc, 'Upcoming Exams: Scheduled exams with assignment status')
    bullet(doc, 'Recent Activity: Timeline of recent actions')

    h3(doc, '10.3 Admin Dashboard')
    bullet(doc, 'KPI Cards: Total Users, Active Students, Total Exams, System Health')
    bullet(doc, 'User Growth: Line chart over time')
    bullet(doc, 'Exam Activity: Bar chart of exams taken per week')
    bullet(doc, 'Recent Activity: Audit log feed')
    bullet(doc, 'Alerts Panel: System warnings, failed uploads, etc.')

    h3(doc, '10.4 Superadmin Dashboard')
    bullet(doc, 'Inherits Admin Dashboard plus:')
    bullet(doc, 'Admin Management Card: List of admins with last login')
    bullet(doc, 'System Health Panel: Firebase connection status, Firestore read/write counts, error rate')

    # ═══════════════════════════════════════════════════════════════════
    # 11. USER MANAGEMENT
    # ═══════════════════════════════════════════════════════════════════
    h2(doc, '11. User Management System')
    bullet(doc, 'Full CRUD operations on users (Create, Read, Update, Delete)')
    bullet(doc, 'Search: Real-time search by name, email, role, class')
    bullet(doc, 'Pagination: Server-side cursor-based pagination')
    bullet(doc, 'Filters: By role, status (Active/Inactive/Blocked), class, grade')
    bullet(doc, 'Bulk Import: Upload CSV/Excel of users → validate → preview → confirm')
    bullet(doc, 'Bulk Delete: Select multiple → confirmation dialog → soft delete')
    bullet(doc, 'Profile Pictures: Upload via Firebase Storage, auto-resize, WebP optimization')
    bullet(doc, 'Status Management: Active, Inactive, Blocked — with audit trail for each change')

    # ═══════════════════════════════════════════════════════════════════
    # 12. QUESTION BANK & EXCEL UPLOAD
    # ═══════════════════════════════════════════════════════════════════
    h2(doc, '12. Question Bank & Excel Upload Engine')

    h3(doc, '12.1 Supported Formats')
    bullet(doc, '.xlsx, .xls, .csv')

    h3(doc, '12.2 Excel Structure')
    body(doc, 'Teachers provide questions pre-categorized into three difficulty levels. The Excel file can be structured as:')
    bullet(doc, 'Option A: Single Excel file with 3 tabs — "Level 1", "Level 2", "Level 3"')
    bullet(doc, 'Option B: Three separate Excel files, one per difficulty level')

    h3(doc, '12.3 Required Columns per Row')
    add_styled_table(doc,
        ['Column', 'Required', 'Description'],
        [
            ['Question Text', 'Yes', 'The question body'],
            ['Option A', 'Yes (MCQ)', 'First option'],
            ['Option B', 'Yes (MCQ)', 'Second option'],
            ['Option C', 'Yes (MCQ)', 'Third option'],
            ['Option D', 'Yes (MCQ)', 'Fourth option'],
            ['Correct Answer', 'Yes', 'Letter (A/B/C/D) or value for integer type'],
            ['Explanation', 'No', 'Answer explanation'],
            ['Subject', 'Yes', 'Subject name (must match system subjects)'],
            ['Chapter', 'Yes', 'Chapter name'],
            ['Topic', 'Yes', 'Topic name'],
            ['Marks', 'Yes', 'Marks for correct answer'],
            ['Negative Marks', 'No', 'Marks deducted for wrong answer (default 0)'],
            ['Question Type', 'No', 'MCQ (default), Integer, MultipleCorrect, Paragraph'],
            ['Image', 'No', 'Path or URL to question image'],
        ],
        [1.8, 1.0, 5.5]
    )

    h3(doc, '12.4 Automatic Validation')
    body(doc, 'Before any question is stored, the system validates:')
    bullet(doc, 'Missing questions (empty question text)')
    bullet(doc, 'Duplicate questions (fuzzy match within the same upload)')
    bullet(doc, 'Empty cells in required columns')
    bullet(doc, 'Missing or invalid options')
    bullet(doc, 'Correct answer missing or not matching any option')
    bullet(doc, 'Subject/Chapter/Topic not found in system (prompt to create)')
    bullet(doc, 'Invalid question type')
    bullet(doc, 'Marks not set or negative')

    h3(doc, '12.5 Upload Flow')
    numbered(doc, 'Teacher selects Excel file(s) via drag-and-drop or file picker')
    numbered(doc, 'System parses file using SheetJS (xlsx library)')
    numbered(doc, 'Validation runs — errors shown row-by-row with ✓ / ✗ / ⚠ icons')
    numbered(doc, 'Teacher reviews validation results and fixes errors')
    numbered(doc, 'On confirmation, valid questions are written to Firestore')
    numbered(doc, 'Upload audit record created in questionUploads collection')
    numbered(doc, 'Summary displayed: X uploaded · Y failed · Z warnings')

    h3(doc, '12.6 AI Constraint (Critical)')
    body(doc, (
        'The AI (Gemini API) must NEVER generate, alter, re-categorize, or modify any uploaded question. '
        'The difficulty level (1/2/3) is set by the teacher in the Excel sheet and stored as-is. '
        'AI is used ONLY for analyzing student performance telemetry after exams are completed.'
    ))

    # ═══════════════════════════════════════════════════════════════════
    # 13. EXAM BUILDER
    # ═══════════════════════════════════════════════════════════════════
    h2(doc, '13. Exam Builder')

    h3(doc, '13.1 Wizard Steps')
    add_styled_table(doc,
        ['Step', 'Name', 'Fields'],
        [
            ['1', 'Basic Information', 'Title, Description, Instructions'],
            ['2', 'Subject & Content', 'Select subjects, chapters, topics, difficulty mix (Level 1/2/3 ratio)'],
            ['3', 'Question Selection', 'Auto-select from bank or manual pick, question count per level'],
            ['4', 'Settings', 'Duration, total marks, negative marking, shuffle questions, shuffle options'],
            ['5', 'Assignment', 'Assign to classes, individual students, schedule date, start/end time, password'],
            ['6', 'Review & Publish', 'Full preview of exam, confirmation, publish or save as draft'],
        ],
        [0.5, 1.5, 6.0]
    )

    h3(doc, '13.2 Exam Settings')
    bullet(doc, 'Duration: Set in minutes (e.g., 180 min for JEE)')
    bullet(doc, 'Negative Marking: Toggle + value (e.g., -1 for wrong, +4 for correct)')
    bullet(doc, 'Randomization: Shuffle question order, shuffle option order (per student)')
    bullet(doc, 'Password Protection: Optional password to start exam')
    bullet(doc, 'Schedule: Future date/time scheduling with start and end windows')

    # ═══════════════════════════════════════════════════════════════════
    # 14. EXAM PORTAL (JEE-STYLE)
    # ═══════════════════════════════════════════════════════════════════
    h2(doc, '14. Exam Portal (JEE-Style Interface)')

    h3(doc, '14.1 Layout')
    body(doc, (
        'The exam portal is a completely isolated layout with NO sidebar, NO navigation — only the exam interface. '
        'This replicates the National Testing Agency (NTA) JEE exam interface.'
    ))
    bullet(doc, 'Progress Header (sticky): Current question number, total questions, progress bar, remaining time, subject tabs')
    bullet(doc, 'Question Area (center, max-width 720px): Question text, options, difficulty indicator')
    bullet(doc, 'Question Palette (right sidebar): Grid of question numbers with color-coded states')
    bullet(doc, 'Bottom Bar: Previous, Next, Mark for Review, Clear Response, Save & Next, Submit buttons')

    h3(doc, '14.2 Question Palette States')
    add_styled_table(doc,
        ['State', 'Color', 'Meaning'],
        [
            ['Not Visited', 'Gray', 'Student has not opened this question yet'],
            ['Answered', 'Green (#16A34A)', 'Student has selected an answer and saved'],
            ['Not Answered', 'Red (#E05C4B)', 'Student visited but did not answer'],
            ['Marked for Review', 'Violet (#7C5CBF)', 'Student flagged for later review (no answer)'],
            ['Answered & Marked', 'Blue (#38A3D4)', 'Student answered but also flagged for review'],
        ],
        [2.0, 2.0, 4.5]
    )

    h3(doc, '14.3 Features')
    bullet(doc, 'Fullscreen Mode: Request fullscreen on exam start, warn on exit')
    bullet(doc, 'Auto Save: Save answer state every 30 seconds to Firestore')
    bullet(doc, 'Offline Recovery: Store state in localStorage, resume on reconnection')
    bullet(doc, 'Auto Resume: If browser crashes, resume from last saved state')
    bullet(doc, 'Prevent Refresh: beforeunload event listener with confirmation dialog')
    bullet(doc, 'Calculator: Built-in scientific calculator toggle')
    bullet(doc, 'Instructions Panel: Slide-out panel with exam instructions')
    bullet(doc, 'Submit Confirmation: Summary of attempted/unanswered/marked before final submit')
    bullet(doc, 'Timer: Countdown with warning at 10 min and 5 min remaining, auto-submit at 0')

    h3(doc, '14.4 Question Types Supported')
    add_styled_table(doc,
        ['Type', 'Input', 'Scoring'],
        [
            ['MCQ (Single Correct)', '4 radio options', 'Full marks for correct, negative for wrong, 0 for skip'],
            ['Integer Type', 'Numeric input field', 'Full marks for correct, 0 for wrong'],
            ['Multiple Correct', '4 checkbox options', 'Partial/full marks based on selection'],
            ['Paragraph', 'Text area', 'Manual grading by teacher (flagged for review)'],
        ],
        [2.0, 2.5, 4.0]
    )

    # ═══════════════════════════════════════════════════════════════════
    # 15. TELEMETRY ENGINE
    # ═══════════════════════════════════════════════════════════════════
    h2(doc, '15. Telemetry Engine')
    body(doc, 'The telemetry engine is the foundation of all analytics and AI predictions. It tracks everything silently in the background during an exam.')

    h3(doc, '15.1 Per-Question Metrics')
    add_styled_table(doc,
        ['Metric', 'Type', 'Description'],
        [
            ['Time Spent', 'number (ms)', 'Total milliseconds the question was visible/active'],
            ['Visit Count', 'number', 'How many times the student navigated to this question'],
            ['Answer Changes', 'number', 'How many times the selected answer was changed'],
            ['Skip Count', 'number', 'How many times the student skipped past without answering'],
            ['Final Answer', 'string | null', 'The submitted answer (null if left unanswered)'],
            ['Mouse Clicks', 'number', 'Total click events while on this question'],
            ['Navigation Pattern', 'string', 'Encoded sequence: "next,next,jump:15,prev,..."'],
            ['Open Timestamp', 'timestamp[]', 'Every time the question was opened'],
            ['Close Timestamp', 'timestamp[]', 'Every time the question was closed/navigated away'],
            ['Average Thinking Time', 'number (ms)', 'Mean time per visit to this question'],
            ['Longest Pause', 'number (ms)', 'Longest single uninterrupted time on this question'],
            ['Fast Guess Flag', 'boolean', 'true if answered in less than 5 seconds'],
            ['Accuracy', 'boolean', 'Whether the final answer was correct'],
            ['Idle Time', 'number (ms)', 'Time with no mouse/keyboard activity (>30s threshold)'],
        ],
        [2.0, 1.5, 5.0]
    )

    h3(doc, '15.2 Per-Exam Aggregate Metrics')
    bullet(doc, 'Total exam duration (actual time from start to submit)')
    bullet(doc, 'Total questions attempted / skipped / marked for review')
    bullet(doc, 'Overall accuracy percentage')
    bullet(doc, 'Average time per question')
    bullet(doc, 'Total idle time during exam')
    bullet(doc, 'Number of fast guesses')
    bullet(doc, 'Navigation pattern summary (linear vs. jumping)')

    # ═══════════════════════════════════════════════════════════════════
    # 16. AI INTEGRATION
    # ═══════════════════════════════════════════════════════════════════
    h2(doc, '16. AI Integration (Gemini API)')

    h3(doc, '16.1 Critical Constraints')
    body(doc, 'THE AI MUST:')
    bullet(doc, 'NEVER generate questions')
    bullet(doc, 'NEVER change or re-categorize uploaded questions')
    bullet(doc, 'ONLY analyze actual student telemetry data')
    bullet(doc, 'ONLY produce insights backed by real data points')
    bullet(doc, 'NEVER hallucinate or produce generic advice')

    h3(doc, '16.2 AI Input Data')
    bullet(doc, 'Complete student telemetry for the exam attempt')
    bullet(doc, 'Question difficulty levels and metadata')
    bullet(doc, 'Per-question accuracy, time spent, visit patterns')
    bullet(doc, 'Topic-level accuracy breakdown')
    bullet(doc, 'Chapter-level accuracy breakdown')
    bullet(doc, 'Historical performance data from past attempts')

    h3(doc, '16.3 AI Output')
    add_styled_table(doc,
        ['Output', 'Description'],
        [
            ['Strengths', 'Topics/chapters where student consistently performs well'],
            ['Weaknesses', 'Topics/chapters needing improvement, ranked by impact'],
            ['Study Plan', 'AI-generated prioritized study plan based on weak areas'],
            ['Risk Areas', 'Topics where student is borderline — could go either way'],
            ['Improvement Suggestions', 'Specific, actionable study recommendations'],
            ['Predicted Score', 'Estimated score in actual exam based on preparation data'],
            ['Predicted Rank', 'Estimated rank range in actual exam'],
            ['Confidence Level', 'AI confidence in its prediction (%)'],
            ['Learning Style', 'Inferred from time patterns (visual, slow-deliberate, fast-intuitive)'],
            ['Time Management Analysis', 'Whether student spends too long on hard questions, too little on easy'],
            ['Accuracy Analysis', 'Accuracy breakdown by difficulty level'],
            ['Behavior Pattern', 'Sequential vs. jumping, review habits, guess patterns'],
            ['Performance Summary', 'Overall narrative summary of student readiness'],
        ],
        [2.5, 6.0]
    )

    h3(doc, '16.4 API Architecture')
    bullet(doc, 'Gemini Simple model: Used for quick per-question insights and real-time feedback')
    bullet(doc, 'Gemini Pro model: Used for deep global analysis, predictions, and study plan generation')
    bullet(doc, 'All API calls routed through Firebase Cloud Functions (never client-side)')
    bullet(doc, 'Rate limiting and caching applied to prevent excessive API costs')

    # ═══════════════════════════════════════════════════════════════════
    # 17. REPORTS & ANALYTICS
    # ═══════════════════════════════════════════════════════════════════
    h2(doc, '17. Reports & Analytics')

    h3(doc, '17.1 Subject-Wise Report')
    bullet(doc, 'Correct / Incorrect / Skipped counts with visual breakdown')
    bullet(doc, 'Accuracy percentage with trend comparison to previous attempts')
    bullet(doc, 'Chapter Analysis: Accuracy per chapter, color-coded heatmap')
    bullet(doc, 'Topic Analysis: Drill-down into chapter topics with accuracy bars')
    bullet(doc, 'Difficulty Analysis: Accuracy split by Level 1, 2, 3')
    bullet(doc, 'Time Analysis: Avg time per correct vs. incorrect answer')
    bullet(doc, 'Question-Wise Analysis: Every question with status, time spent, correct answer')
    bullet(doc, 'Weak Chapters / Strong Chapters identification')
    bullet(doc, 'Heatmap visualization of performance across topics')

    h3(doc, '17.2 Global Report')
    bullet(doc, 'Cross-subject comparison: Radar chart comparing all subjects')
    bullet(doc, 'Historical Trends: Line charts showing accuracy over time per subject')
    bullet(doc, 'Rank Prediction: AI-generated predicted rank range')
    bullet(doc, 'Score Prediction: AI-generated predicted score')
    bullet(doc, 'Average Accuracy: Overall and per-difficulty-level')
    bullet(doc, 'Average Time: Per question, per subject, per difficulty')
    bullet(doc, 'Weak Areas: Aggregated weak topics across all subjects')
    bullet(doc, 'Improvement Timeline: Graph showing score improvement over attempts')
    bullet(doc, 'Growth Graph: Visual trajectory of student progress')

    h3(doc, '17.3 Charts (Recharts)')
    bullet(doc, 'All charts animated with smooth transitions')
    bullet(doc, 'Fully responsive using ResponsiveContainer')
    bullet(doc, 'Types: Radar Charts, Pie Charts, Bar Charts, Line Charts, Trend Lines, Heatmaps, Progress Rings')
    bullet(doc, 'Memoized data transforms with useMemo for performance')

    h3(doc, '17.4 Export')
    bullet(doc, 'Export Subject Report as PDF')
    bullet(doc, 'Export Global Report as PDF')
    bullet(doc, 'Export data as Excel')
    bullet(doc, 'Print Reports directly from browser')

    # ═══════════════════════════════════════════════════════════════════
    # 18. STUDENT PROFILE & GAMIFICATION
    # ═══════════════════════════════════════════════════════════════════
    h2(doc, '18. Student Profile & Gamification')
    bullet(doc, 'Avatar: Uploadable profile picture with gold ring on streak days')
    bullet(doc, 'Progress: XP bar with level indicator')
    bullet(doc, 'Badges: Unlockable achievement badges (First Exam, 7-Day Streak, Perfect Score, Subject Master)')
    bullet(doc, 'Achievements: Grid gallery in profile')
    bullet(doc, 'Current Rank / Previous Rank: With trend indicator (↑ / ↓)')
    bullet(doc, 'Study Streak: Daily streak counter with flame icon')
    bullet(doc, 'Hours Studied: Aggregated from exam duration telemetry')
    bullet(doc, 'Total Exams: Count of all completed attempts')
    bullet(doc, 'Average Score: Running average across all exams')
    bullet(doc, 'Weak/Strong Subjects: Color-coded subject tags')
    bullet(doc, 'AI Insights: Latest Gemini prediction summary card')

    # ═══════════════════════════════════════════════════════════════════
    # 19. NOTIFICATIONS
    # ═══════════════════════════════════════════════════════════════════
    h2(doc, '19. Notifications System')
    add_styled_table(doc,
        ['Event', 'Recipients', 'Delivery'],
        [
            ['Exam Assigned', 'Students in class', 'In-app notification + bell badge'],
            ['Exam Reminder (24h before)', 'Assigned students', 'In-app notification'],
            ['Exam Completed', 'Teacher + Student', 'In-app notification'],
            ['Reports Ready', 'Student', 'In-app notification'],
            ['Password Reset', 'User', 'Email + in-app'],
            ['Announcements', 'All users / specific roles', 'In-app notification'],
        ],
        [2.5, 2.0, 4.0]
    )
    bullet(doc, 'Real-time notifications via Firestore onSnapshot listeners')
    bullet(doc, 'Bell icon with unread count badge in topbar')
    bullet(doc, 'Notification panel: slide-out drawer with grouped notifications')

    # ═══════════════════════════════════════════════════════════════════
    # 20. GLOBAL SEARCH
    # ═══════════════════════════════════════════════════════════════════
    h2(doc, '20. Global Search')
    bullet(doc, 'Command palette style (Cmd+K / Ctrl+K to open)')
    bullet(doc, 'Search across: Users, Questions, Subjects, Exams, Reports, Students, Teachers')
    bullet(doc, 'Results grouped by category with icon indicators')
    bullet(doc, 'Keyboard navigable with Enter to select')
    bullet(doc, 'Recent searches saved in localStorage')

    # ═══════════════════════════════════════════════════════════════════
    # 21. SETTINGS
    # ═══════════════════════════════════════════════════════════════════
    h2(doc, '21. Settings')
    bullet(doc, 'Theme: Light / Dark / System')
    bullet(doc, 'Language: English (default), expandable')
    bullet(doc, 'Notification Preferences: Toggle per notification type')
    bullet(doc, 'Password Change: Current + New + Confirm')
    bullet(doc, 'Profile: Update name, email, avatar')
    bullet(doc, 'Exam Preferences (Student): Default calculator state, font size')
    bullet(doc, 'Accessibility: High contrast, reduce motion, font size')

    # ═══════════════════════════════════════════════════════════════════
    # 22. AUDIT LOGS
    # ═══════════════════════════════════════════════════════════════════
    h2(doc, '22. Audit Logs')
    body(doc, 'Track every significant system event for accountability and debugging:')
    add_styled_table(doc,
        ['Action', 'Tracked Fields'],
        [
            ['Login / Logout', 'userId, timestamp, IP, userAgent'],
            ['User Create / Edit / Delete', 'actorId, targetUserId, changes, timestamp'],
            ['Question Upload', 'teacherId, fileName, questionCount, errors, timestamp'],
            ['Exam Publish', 'teacherId, examId, assignedClasses, timestamp'],
            ['Exam Submission', 'studentId, examId, attemptId, score, timestamp'],
            ['Role Changes', 'actorId, targetUserId, oldRole, newRole, timestamp'],
            ['Password Reset', 'userId, method, timestamp'],
            ['Settings Changes', 'userId, changedFields, timestamp'],
        ],
        [2.5, 6.0]
    )

    # ═══════════════════════════════════════════════════════════════════
    # 23. PERFORMANCE
    # ═══════════════════════════════════════════════════════════════════
    h2(doc, '23. Performance Optimization')
    add_styled_table(doc,
        ['Technique', 'Implementation'],
        [
            ['Lazy Loading', 'React.lazy + Suspense for heavy components (Recharts, Exam Portal)'],
            ['Virtual Tables', 'Virtualized lists for large datasets (question banks, user lists)'],
            ['Infinite Scroll', 'Cursor-based pagination with intersection observer'],
            ['Image Optimization', 'next/image with automatic WebP, lazy loading, priority for above-fold'],
            ['Code Splitting', 'Route-based splitting via Next.js App Router'],
            ['Server Components', 'Default server components, "use client" only when needed'],
            ['Caching', 'React Query staleTime/gcTime, Firestore offline persistence'],
            ['Memoization', 'useMemo for chart data transforms, React.memo for expensive components'],
            ['Prefetching', 'next/link prefetch for likely navigation targets'],
            ['Optimistic Updates', 'React Query optimistic mutations for instant UI feedback'],
            ['Glass Performance', 'backdrop-filter only on visible elements via IntersectionObserver, reduced blur on mobile'],
        ],
        [2.0, 6.5]
    )

    # ═══════════════════════════════════════════════════════════════════
    # 24. ACCESSIBILITY
    # ═══════════════════════════════════════════════════════════════════
    h2(doc, '24. Accessibility')
    bullet(doc, 'Keyboard Navigation: All interactive elements focusable and operable via keyboard')
    bullet(doc, 'ARIA: Proper labels, roles, and states on all components')
    bullet(doc, 'Screen Reader: Meaningful alt text, aria-live regions for dynamic content')
    bullet(doc, 'Focus Indicators: Visible focus ring (2px solid #064E3B, 2px offset)')
    bullet(doc, 'High Contrast: Meets WCAG 2.1 AA contrast ratios (4.5:1 minimum)')
    bullet(doc, 'Reduced Motion: @media (prefers-reduced-motion) disables all animations')
    bullet(doc, 'Exam Portal: Arrow keys for option navigation, Enter to submit, Tab through palette')

    # ═══════════════════════════════════════════════════════════════════
    # 25. UI COMPONENT LIBRARY
    # ═══════════════════════════════════════════════════════════════════
    h2(doc, '25. UI Component Library')
    body(doc, 'All reusable components live in src/components/ui/ and follow the glass design system:')
    add_styled_table(doc,
        ['Component', 'Variants / Notes'],
        [
            ['Button', 'Primary, Secondary, Ghost, Danger, Disabled — all pill-shaped'],
            ['Input', 'Text, Number, Search, Password — 14px radius, focus ring'],
            ['Select', 'Radix Select with glass styling'],
            ['Dialog', 'Radix Dialog with animated backdrop + glass card'],
            ['Drawer', 'Slide-out panel for notifications, filters'],
            ['Tabs', 'Radix Tabs with animated underline indicator'],
            ['Toast', 'Bottom-right notifications, 3s auto-dismiss'],
            ['Table', 'Sortable, searchable, paginated with virtual scroll'],
            ['Card', 'glass-warm and glass-dark variants with card-hover effect'],
            ['Skeleton', 'Loading skeleton matching exact card shapes'],
            ['Avatar', 'With streak ring (gold border), status indicator'],
            ['Badge', 'Subject, Grade, Status, Difficulty, Achievement variants'],
            ['Progress', 'Linear bar and radial ring variants'],
            ['Breadcrumb', 'Page navigation context in topbar'],
            ['Command Palette', 'Cmd+K global search overlay'],
            ['Sidebar', 'Collapsible, glass-dark active states, bottom user dock'],
            ['Topbar', 'Blur background, breadcrumb, search, notifications, avatar'],
            ['Heatmap', 'GitHub-style activity calendar for streak display'],
            ['Floating Action Button', 'For quick actions on mobile views'],
            ['Empty State', 'Icon + Poppins heading + Inter description + CTA button'],
            ['Error Page', 'Branded 404, 403, 500 pages with helpful navigation'],
            ['Timeline', 'Vertical activity feed with timestamps'],
        ],
        [2.5, 6.0]
    )

    # ═══════════════════════════════════════════════════════════════════
    # 26. EXTRA FEATURES
    # ═══════════════════════════════════════════════════════════════════
    h2(doc, '26. Extra Features')
    bullet(doc, 'Export Reports as PDF (client-side generation)')
    bullet(doc, 'Export Data as Excel')
    bullet(doc, 'Print Reports directly')
    bullet(doc, 'Bulk User Import via CSV/Excel')
    bullet(doc, 'Bulk Question Import via Excel')
    bullet(doc, 'Dark Mode / Light Mode toggle')
    bullet(doc, 'Keyboard Shortcuts (Cmd+K search, Esc close dialogs)')
    bullet(doc, 'Autosave in exam portal and exam builder')
    bullet(doc, 'Undo / Redo in exam builder wizard')
    bullet(doc, 'Real-time Sync: Firestore onSnapshot for live data updates')

    # ═══════════════════════════════════════════════════════════════════
    # 27. IMPLEMENTATION ROADMAP
    # ═══════════════════════════════════════════════════════════════════
    h2(doc, '27. Implementation Phases & Roadmap')

    add_styled_table(doc,
        ['Phase', 'Name', 'Duration', 'Deliverables'],
        [
            ['1', 'Foundation', '2 weeks', 'Next.js setup, Firebase init, design system (globals.css, glass classes, tokens), authentication (login, forgot password, session management), role-based middleware, base layout (sidebar, topbar)'],
            ['2', 'User Management & RBAC', '2 weeks', 'User CRUD, role management, Superadmin admin-creation, bulk import, profile images, status management, search/filter/pagination'],
            ['3', 'Subject & Question Engine', '2 weeks', 'Subject/Chapter/Topic CRUD, Excel upload engine with validation, question storage in Firestore, image upload to Storage, question bank browser with filters'],
            ['4', 'Exam Builder', '2 weeks', 'Wizard UI (6 steps), question selection, settings (shuffle, timer, negative marking), assignment to classes/students, scheduling, password protection, preview, publish'],
            ['5', 'Exam Portal', '3 weeks', 'JEE-style isolated layout, question palette with states, timer, fullscreen, auto-save, offline recovery, calculator, telemetry engine (all 14 metrics), submit flow'],
            ['6', 'Reports & Analytics', '3 weeks', 'Subject-wise report (chapter/topic/difficulty/time analysis), Global report (cross-subject, trends), Recharts dashboards (radar, pie, bar, line, heatmap), export as PDF/Excel'],
            ['7', 'AI Integration', '2 weeks', 'Gemini API integration via Cloud Functions, telemetry analysis pipeline, prediction engine (score, rank, confidence), study plan generation, strength/weakness identification'],
            ['8', 'Dashboards & Polish', '2 weeks', 'Role-specific dashboards (Student, Teacher, Admin, Superadmin), notifications system, global search, settings, audit logs, student profile & gamification'],
            ['9', 'Testing & Hardening', '2 weeks', 'End-to-end testing, security audit, performance optimization, accessibility audit, edge case handling, error states, loading states, empty states'],
            ['10', 'Deployment & Launch', '1 week', 'Firebase Hosting deployment, CI/CD setup, production monitoring, documentation, handoff'],
        ],
        [0.6, 1.5, 1.0, 5.5]
    )
    body(doc, 'Total estimated timeline: 21 weeks (approximately 5 months)')

    # ═══════════════════════════════════════════════════════════════════
    # 28. FINAL ACCEPTANCE CRITERIA
    # ═══════════════════════════════════════════════════════════════════
    h2(doc, '28. Final Acceptance Criteria')
    body(doc, (
        'This application must behave like a polished commercial SaaS product, not a demo. '
        'The following criteria must be met before the platform is considered production-ready:'
    ))
    numbered(doc, 'Every button, form, upload flow, exam interaction, analytics view, and AI insight is fully implemented with real Firebase persistence.')
    numbered(doc, 'No placeholder pages, dummy actions, broken navigation, or unfinished components.')
    numbered(doc, 'Robust validation on all user inputs (Zod schemas for every form).')
    numbered(doc, 'Responsive UI across desktop, tablet, and mobile breakpoints.')
    numbered(doc, 'All loading states use skeleton loaders (not spinners).')
    numbered(doc, 'All error states show user-friendly messages (no raw Firebase errors).')
    numbered(doc, 'All empty states show branded illustrations with helpful CTA buttons.')
    numbered(doc, 'Dark mode and light mode both fully functional.')
    numbered(doc, 'Keyboard navigation works throughout the application.')
    numbered(doc, 'Audit logs track every significant user action.')
    numbered(doc, 'AI predictions are strictly data-driven with zero hallucination.')
    numbered(doc, 'Exam portal telemetry captures all 14 per-question metrics.')
    numbered(doc, 'Firebase security rules enforce role-based access on every collection.')
    numbered(doc, 'The system is scalable, maintainable, and ready for production deployment.')

    # ─── SAVE ──────────────────────────────────────────────────────────
    doc_path = os.path.join(r'e:\1. Skillizee\Zee Prep', 'ZeePrep_Implementation_Plan.docx')
    doc.save(doc_path)
    print(f'SUCCESS — saved to {doc_path}')

if __name__ == '__main__':
    main()
