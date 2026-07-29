export type StreamType =
  | "pcm"
  | "pcb"
  | "pcmb"
  | "commerce"
  | "humanities"
  | "ib_dp";

export interface StreamSubject {
  name: string;
  code: string;
  isOptional?: boolean;
}

export const CLASS_6_8_SUBJECTS_LIST = [
  "Mathematics",
  "Science",
  "Social Science (History, Geography, Political Life)",
  "English (Language and Literature)",
  "Hindi (Language and Literature)",
  "Third Language (Sanskrit / Regional / Foreign)",
  "Computer / Information Technology",
  "Artificial Intelligence",
  "General Knowledge",
  "Health & Physical Education",
  "Art Education",
];

export const CLASS_9_10_SUBJECTS_LIST = [
  "Mathematics",
  "Science (Physics, Chemistry, Biology)",
  "Physics",
  "Chemistry",
  "Biology",
  "Social Science (History, Geography, Political Science, Economics)",
  "Language 1 (English Communicative / Language & Literature)",
  "Language 2 (Hindi Course A / Course B / Regional)",
  "Information Technology",
  "Artificial Intelligence",
  "Skill Subjects",
];

export const CLASS_11_12_SUBJECTS_LIST = [
  "Physics",
  "Chemistry",
  "Mathematics",
  "Biology",
  "English Core / Literature",
  "Accountancy",
  "Business Studies",
  "Economics",
  "Applied Mathematics",
  "History",
  "Political Science",
  "Geography",
  "Sociology",
  "Psychology",
  "Computer Science",
  "Informatics Practices",
  "Physical Education",
  "Fine Arts",
  "Home Science",
  "Entrepreneurship",
];

export function getClassSpecificSubjectsList(grade: string): string[] {
  const gradeNum = parseInt(grade, 10);
  if (isNaN(gradeNum)) return CLASS_6_8_SUBJECTS_LIST;

  if (gradeNum >= 6 && gradeNum <= 8) {
    return CLASS_6_8_SUBJECTS_LIST;
  }
  if (gradeNum === 9 || gradeNum === 10) {
    return CLASS_9_10_SUBJECTS_LIST;
  }
  if (gradeNum === 11 || gradeNum === 12) {
    return CLASS_11_12_SUBJECTS_LIST;
  }

  return CLASS_6_8_SUBJECTS_LIST;
}

export const STREAM_SUBJECTS_MAP: Record<StreamType, StreamSubject[]> = {
  pcm: [
    { name: "Physics", code: "PHY-11-12" },
    { name: "Chemistry", code: "CHEM-11-12" },
    { name: "Mathematics", code: "MATH-11-12" },
    { name: "English Core", code: "ENG-11-12" },
    { name: "Computer Science", code: "CS-11-12", isOptional: true },
    { name: "Physical Education", code: "PE-11-12", isOptional: true },
  ],
  pcb: [
    { name: "Physics", code: "PHY-11-12" },
    { name: "Chemistry", code: "CHEM-11-12" },
    { name: "Biology", code: "BIO-11-12" },
    { name: "English Core", code: "ENG-11-12" },
    { name: "Psychology", code: "PSY-11-12", isOptional: true },
    { name: "Physical Education", code: "PE-11-12", isOptional: true },
  ],
  pcmb: [
    { name: "Physics", code: "PHY-11-12" },
    { name: "Chemistry", code: "CHEM-11-12" },
    { name: "Mathematics", code: "MATH-11-12" },
    { name: "Biology", code: "BIO-11-12" },
    { name: "English Core", code: "ENG-11-12" },
  ],
  commerce: [
    { name: "Accountancy", code: "ACCT-11-12" },
    { name: "Business Studies", code: "BST-11-12" },
    { name: "Economics", code: "ECO-11-12" },
    { name: "Mathematics", code: "MATH-11-12" },
    { name: "Informatics Practices", code: "IP-11-12", isOptional: true },
  ],
  humanities: [
    { name: "History", code: "HIST-11-12" },
    { name: "Political Science", code: "POL-11-12" },
    { name: "Geography", code: "GEO-11-12" },
    { name: "Economics", code: "ECO-11-12" },
    { name: "Psychology", code: "PSY-11-12" },
    { name: "English Core", code: "ENG-11-12" },
  ],
  ib_dp: [
    { name: "IB Physics HL/SL", code: "IB-PHY" },
    { name: "IB Chemistry HL/SL", code: "IB-CHEM" },
    { name: "IB Mathematics Analysis & Approaches", code: "IB-MATH" },
    { name: "IB Biology HL/SL", code: "IB-BIO" },
    { name: "IB English Literature", code: "IB-ENG" },
    { name: "Theory of Knowledge (TOK)", code: "IB-TOK" },
  ],
};

export const CLASS_6_8_SUBJECTS: StreamSubject[] = CLASS_6_8_SUBJECTS_LIST.map((name, i) => ({
  name,
  code: `SUB-${i + 1}`,
}));

export function getAssignedSubjectsForStudent(grade: string, stream?: StreamType): StreamSubject[] {
  const gradeNum = parseInt(grade, 10);
  if (isNaN(gradeNum) || gradeNum <= 10) {
    return CLASS_6_8_SUBJECTS;
  }
  const streamKey = stream || "pcm";
  return STREAM_SUBJECTS_MAP[streamKey] || STREAM_SUBJECTS_MAP.pcm;
}
