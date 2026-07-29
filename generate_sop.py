import os
from docx import Document
from docx.shared import Pt, Inches, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH

def main():
    doc = Document()

    # Title
    title = doc.add_heading('Standard Operating Procedure (SOP)', 0)
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    subtitle = doc.add_heading('ZeePrep: AI-Powered Exam Preparation & Analytics Platform', 1)
    subtitle.alignment = WD_ALIGN_PARAGRAPH.CENTER

    doc.add_paragraph()

    # 1. Introduction
    doc.add_heading('1. Introduction & Purpose', level=2)
    doc.add_paragraph(
        "This Standard Operating Procedure (SOP) outlines the architecture, roles, functional workflows, and technical stack for the development and operation of ZeePrep—an advanced, AI-driven exam preparation and analysis platform. "
        "Designed for competitive exams like JEE, SAT, and Pre-Boards, the platform leverages AI to process teacher-uploaded questions, simulate real exam environments, and provide deep, predictive analytics on student performance."
    )

    # 2. Tech Stack
    doc.add_heading('2. Technology Stack', level=2)
    doc.add_paragraph("The platform will be built using a modern, scalable, and highly responsive technology stack aligned with current best practices:")
    doc.add_paragraph("Frontend Framework: Next.js 16 (App Router) with React 19.", style='List Bullet')
    doc.add_paragraph("Styling & UI: Tailwind CSS v4, Radix UI Primitives, and Framer Motion for liquid-glass animations.", style='List Bullet')
    doc.add_paragraph("State Management: Zustand v5 (Client UI) and TanStack React Query v5 (Server Data).", style='List Bullet')
    doc.add_paragraph("Backend & Database: Firebase & Firestore v12 for real-time syncing and secure data storage.", style='List Bullet')
    doc.add_paragraph("AI & Analytics: Gemini API (Simple & Pro models) for question classification and deep predictive analysis. Recharts for telemetry and data visualization.", style='List Bullet')

    # 3. Roles and Permissions
    doc.add_heading('3. User Roles and Access Management', level=2)

    doc.add_heading('3.1 Superadmin', level=3)
    doc.add_paragraph("Capabilities: Highest level of access. Responsible for overall platform health. Can add, modify, or remove Admins, Teachers, and Students. Can view system-wide analytics.", style='List Bullet')

    doc.add_heading('3.2 Admin', level=3)
    doc.add_paragraph("Capabilities: Created only by Superadmins. Responsible for cohort and user management. Can add, onboard, and manage Teachers and Students. Cannot create other Admins.", style='List Bullet')

    doc.add_heading('3.3 Teacher', level=3)
    doc.add_paragraph("Capabilities: Uploads raw questions via Excel sheets. Assigns tests to cohorts, reviews class analytics, and tracks student progress. Does not have access to system administration.", style='List Bullet')

    doc.add_heading('3.4 Student', level=3)
    doc.add_paragraph("Capabilities: Takes exams in the simulated portal. Views their own global and subject-wise reports, AI-driven predictions, and recommended study plans.", style='List Bullet')

    # 4. Core Workflows
    doc.add_heading('4. Core System Workflows', level=2)

    doc.add_heading('4.1 Question Bank Upload via Excel', level=3)
    doc.add_paragraph("1. Excel Upload: Teachers upload question banks in Excel format. The questions are pre-categorized by the teachers into three difficulty levels: Level 1 (Easy), Level 2 (Medium), and Level 3 (Hard).", style='List Number')
    doc.add_paragraph("2. Format: The upload can be processed either as three distinct Excel sheets or as a single Excel file with three separate tabs corresponding to each difficulty level.", style='List Number')
    doc.add_paragraph("3. Data Processing: The system securely stores these tiered questions to create adaptive assessments.", style='List Number')
    doc.add_paragraph("4. AI Role: The AI does not alter, generate, or re-categorize the uploaded questions. AI is strictly reserved for analyzing actual student performance telemetry to generate deep insights and score predictions.", style='List Number')

    doc.add_heading('4.2 The Exam Execution Portal (JEE-Style Environment)', level=3)
    doc.add_paragraph("1. Interface: A focused, distraction-free environment mirroring professional exams (e.g., JEE). Includes a question panel, options, and a total question tracking grid (Attempted, Unattempted, Marked for Review).", style='List Number')
    doc.add_paragraph("2. Time Tracking: Precise background tracking of the exact time (in seconds/minutes) the student spends on each individual question.", style='List Number')
    doc.add_paragraph("3. Behavioral Logging: Tracks if a question was skipped, visited multiple times, or changed before submission.", style='List Number')

    doc.add_heading('4.3 Deep Reporting and Analytics', level=3)

    doc.add_heading('4.3.1 Subject-Wise Report', level=4)
    doc.add_paragraph("Provides granular feedback for a specific subject exam.")
    doc.add_paragraph("Accuracy metrics: Number of correct, incorrect, and left unattempted questions.", style='List Bullet')
    doc.add_paragraph("Strength/Weakness mapping: Breakdown by exact chapter and topic names to highlight areas needing improvement.", style='List Bullet')
    doc.add_paragraph("Time analysis: Average time taken on correct vs. incorrect answers in that subject.", style='List Bullet')

    doc.add_heading('4.3.2 Global Report', level=4)
    doc.add_paragraph("Aggregates data across all subjects and past exams to create a holistic student profile.")
    doc.add_paragraph("Subject Comparison: Identifies the strongest and weakest subjects relative to each other.", style='List Bullet')
    doc.add_paragraph("Predictive AI Analysis: Uses the Gemini API to analyze the actual behavioral data (accuracy, speed, complexity of questions solved) to predict the student's final score in the actual exam (e.g., predicted SAT/JEE score).", style='List Bullet')
    doc.add_paragraph("No Hallucinations: Ensures that the analysis is strictly based on actual exam telemetry and data points, avoiding random or generic advice.", style='List Bullet')

    # 5. Implementation Roadmap
    doc.add_heading('5. Implementation Roadmap', level=2)
    
    doc.add_paragraph("Phase 1: Foundation & User Management", style='List Bullet')
    p1 = doc.add_paragraph("Setup Next.js, Firebase, and basic UI design system (Emerald Ink x Champagne Liquid Glass). Implement Superadmin, Admin, and Teacher/Student authentication and RBAC (Role-Based Access Control).")
    p1.paragraph_format.left_indent = Inches(0.5)

    doc.add_paragraph("Phase 2: Question Engine & Upload System", style='List Bullet')
    p2 = doc.add_paragraph("Build the Excel bulk upload tool for Teachers, supporting multi-tab or multi-sheet ingestion of Level 1, 2, and 3 questions.")
    p2.paragraph_format.left_indent = Inches(0.5)

    doc.add_paragraph("Phase 3: The Exam Portal", style='List Bullet')
    p3 = doc.add_paragraph("Develop the JEE-style distraction-free exam UI. Implement background telemetry for time tracking, skip tracking, and question states.")
    p3.paragraph_format.left_indent = Inches(0.5)

    doc.add_paragraph("Phase 4: Analytics & Prediction Engine", style='List Bullet')
    p4 = doc.add_paragraph("Build Recharts-based dashboards for Subject and Global Reports. Connect Gemini API to generate the predictive analysis based on the collected telemetry.")
    p4.paragraph_format.left_indent = Inches(0.5)

    # Save document
    doc_path = os.path.join(r"e:\1. Skillizee\Zee Prep", 'ZeePrep_SOP.docx')
    doc.save(doc_path)
    print("SUCCESS")

if __name__ == '__main__':
    main()
