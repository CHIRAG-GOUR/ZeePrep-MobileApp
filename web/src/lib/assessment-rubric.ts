/**
 * Assessment Rubric Configuration
 * Based on CBSE Class 10 sample paper analysis.
 */

export interface TopicConfig {
  topicId: string;
  name: string;
}

export interface SubjectConfig {
  subjectId: string;
  name: string;
  grade: string;
  topics: TopicConfig[];
}

export interface SectionConfig {
  section: "A" | "B" | "C";
  label: string;
  difficultyMin: number;
  difficultyMax: number;
  weightPercent: number;
}

export const SECTION_CONFIGS: SectionConfig[] = [
  { section: "A", label: "Easy", difficultyMin: -3, difficultyMax: -0.5, weightPercent: 30 },
  { section: "B", label: "Medium", difficultyMin: -0.5, difficultyMax: 1.0, weightPercent: 50 },
  { section: "C", label: "Hard", difficultyMin: 1.0, difficultyMax: 3.0, weightPercent: 20 },
];

export const SUBJECTS_CONFIG: SubjectConfig[] = [
  {
    subjectId: "mathematics-10",
    name: "Mathematics",
    grade: "10",
    topics: [
      { topicId: "math-number-systems", name: "Real Numbers" },
      { topicId: "math-polynomials", name: "Polynomials" },
      { topicId: "math-linear-equations", name: "Pair of Linear Equations" },
      { topicId: "math-quadratic-equations", name: "Quadratic Equations" },
      { topicId: "math-ap", name: "Arithmetic Progressions" },
      { topicId: "math-triangles", name: "Triangles" },
      { topicId: "math-coordinate-geometry", name: "Coordinate Geometry" },
      { topicId: "math-trigonometry", name: "Trigonometry" },
      { topicId: "math-circles", name: "Circles" },
      { topicId: "math-mensuration", name: "Surface Areas & Volumes" },
      { topicId: "math-statistics", name: "Statistics" },
      { topicId: "math-probability", name: "Probability" },
    ],
  },
  {
    subjectId: "science-10",
    name: "Science",
    grade: "10",
    topics: [
      { topicId: "sci-chemical-reactions", name: "Chemical Reactions & Equations" },
      { topicId: "sci-acids-bases", name: "Acids, Bases & Salts" },
      { topicId: "sci-metals", name: "Metals & Non-metals" },
      { topicId: "sci-life-processes", name: "Life Processes" },
      { topicId: "sci-control-coordination", name: "Control & Coordination" },
      { topicId: "sci-heredity", name: "Heredity & Evolution" },
      { topicId: "sci-light", name: "Light - Reflection & Refraction" },
      { topicId: "sci-electricity", name: "Electricity" },
      { topicId: "sci-magnetic-effects", name: "Magnetic Effects of Current" },
      { topicId: "sci-environment", name: "Our Environment" },
    ],
  },
  {
    subjectId: "social-science-10",
    name: "Social Science",
    grade: "10",
    topics: [
      { topicId: "ss-nationalism-india", name: "Nationalism in India" },
      { topicId: "ss-resources-development", name: "Resources & Development" },
      { topicId: "ss-agriculture", name: "Agriculture" },
      { topicId: "ss-minerals-energy", name: "Minerals & Energy Resources" },
      { topicId: "ss-water-resources", name: "Water Resources" },
      { topicId: "ss-manufacturing", name: "Manufacturing Industries" },
      { topicId: "ss-democracy-diversity", name: "Democracy & Diversity" },
      { topicId: "ss-political-parties", name: "Political Parties" },
      { topicId: "ss-outcomes-democracy", name: "Outcomes of Democracy" },
      { topicId: "ss-development", name: "Development" },
      { topicId: "ss-sectors-economy", name: "Sectors of the Indian Economy" },
      { topicId: "ss-money-credit", name: "Money & Credit" },
    ],
  },
  {
    subjectId: "english-10",
    name: "English",
    grade: "10",
    topics: [
      { topicId: "eng-reading-comprehension", name: "Reading Comprehension" },
      { topicId: "eng-grammar", name: "Grammar" },
      { topicId: "eng-creative-writing", name: "Creative Writing" },
      { topicId: "eng-literature-prose", name: "Literature - Prose" },
      { topicId: "eng-literature-poetry", name: "Literature - Poetry" },
    ],
  },
  {
    subjectId: "hindi-10",
    name: "Hindi",
    grade: "10",
    topics: [
      { topicId: "hin-vyakaran", name: "Grammar" },
      { topicId: "hin-rachna", name: "Creative Writing" },
      { topicId: "hin-sahitya", name: "Literature" },
      { topicId: "hin-apathit", name: "Unseen Passage" },
    ],
  },
];

export function getSubjectConfig(subjectId: string): SubjectConfig | undefined {
  return SUBJECTS_CONFIG.find((s) => s.subjectId === subjectId);
}

export function getSubjectTopics(subjectId: string): TopicConfig[] {
  return getSubjectConfig(subjectId)?.topics ?? [];
}

export function getValidTopicIds(subjectId: string): string[] {
  return getSubjectTopics(subjectId).map((t) => t.topicId);
}

export function getSectionForDifficulty(difficulty: number): SectionConfig | undefined {
  return SECTION_CONFIGS.find((s) => difficulty >= s.difficultyMin && difficulty <= s.difficultyMax);
}

export function getAllSubjectIds(): string[] {
  return SUBJECTS_CONFIG.map((s) => s.subjectId);
}

export function getAllTopics(): TopicConfig[] {
  return SUBJECTS_CONFIG.flatMap((s) => s.topics.map((t) => ({ ...t })));
}
