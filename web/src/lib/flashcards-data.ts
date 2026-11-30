export interface Flashcard {
  id: string;
  subject: "Physics" | "Chemistry" | "Mathematics";
  grade: string;
  topic: string;
  front: string; // Question / Concept
  back: string;  // Formula & Solution
  keyFormula?: string;
}

export const FLASHCARD_DECK: Flashcard[] = [
  // Physics
  {
    id: "fc_phy_1",
    subject: "Physics",
    grade: "Class 10",
    topic: "Electricity & Ohm's Law",
    front: "What is Ohm's Law and its mathematical expression?",
    back: "The electric current I flowing through a metallic conductor is directly proportional to potential difference V across its ends, provided temperature remains constant.",
    keyFormula: "V = I × R   (R = V / I)",
  },
  {
    id: "fc_phy_2",
    subject: "Physics",
    grade: "Class 10",
    topic: "Joule's Heating Effect",
    front: "State Joule's Law of Heating and its formula for heat energy H.",
    back: "Heat produced in a resistor is directly proportional to the square of current, resistance, and time duration of current flow.",
    keyFormula: "H = I² × R × t = V × I × t = (V² / R) × t",
  },
  {
    id: "fc_phy_3",
    subject: "Physics",
    grade: "Class 10",
    topic: "Light - Mirror Formula",
    front: "Write the Mirror Formula relating object distance (u), image distance (v), and focal length (f).",
    back: "For spherical mirrors, the focal length is related to object and image distances using Cartesian sign conventions.",
    keyFormula: "1/f = 1/v + 1/u",
  },
  {
    id: "fc_phy_4",
    subject: "Physics",
    grade: "Class 10",
    topic: "Light - Lens Formula & Power",
    front: "Write the Lens Formula and expression for Power of a Lens (P).",
    back: "Power of a lens is the reciprocal of its focal length in meters (unit: Dioptre, D). Convex lenses have positive power, concave have negative power.",
    keyFormula: "1/f = 1/v - 1/u   |   P = 1 / f(in meters)",
  },

  // Chemistry
  {
    id: "fc_chem_1",
    subject: "Chemistry",
    grade: "Class 10",
    topic: "Acids, Bases & pH Scale",
    front: "What is the pH formula and how does it define acidic vs basic solutions?",
    back: "pH is a measure of hydrogen ion concentration [H⁺]. pH < 7 is Acidic, pH = 7 is Neutral, pH > 7 is Basic/Alkaline.",
    keyFormula: "pH = -log₁₀[H⁺]",
  },
  {
    id: "fc_chem_2",
    subject: "Chemistry",
    grade: "Class 10",
    topic: "Chemical Reactions & Equations",
    front: "What is a Combination Reaction vs Decomposition Reaction?",
    back: "Combination: A + B → AB (Single compound formed). Decomposition: AB → A + B (Single compound breaks down into simpler substances upon heating/electricity).",
    keyFormula: "CaO + H₂O → Ca(OH)₂  (Slaked Lime)",
  },

  // Mathematics
  {
    id: "fc_math_1",
    subject: "Mathematics",
    grade: "Class 10",
    topic: "Quadratic Equations",
    front: "What is the Quadratic Formula and Discriminant (D)?",
    back: "For ax² + bx + c = 0, Discriminant D = b² - 4ac. If D > 0 (Two real distinct roots), D = 0 (Two equal real roots), D < 0 (No real roots).",
    keyFormula: "x = (-b ± √(b² - 4ac)) / (2a)",
  },
  {
    id: "fc_math_2",
    subject: "Mathematics",
    grade: "Class 10",
    topic: "Arithmetic Progressions (AP)",
    front: "Write the formula for nth term (aₙ) and sum of first n terms (Sₙ) of an AP.",
    back: "Where 'a' is first term, 'd' is common difference, 'n' is total terms, and 'l' is last term.",
    keyFormula: "aₙ = a + (n - 1)d   |   Sₙ = (n/2)[2a + (n - 1)d] = (n/2)[a + l]",
  },
  {
    id: "fc_math_3",
    subject: "Mathematics",
    grade: "Class 10",
    topic: "Trigonometry Identities",
    front: "List the 3 fundamental Pythagorean Trigonometric Identities.",
    back: "These identities hold true for any angle θ in right triangles.",
    keyFormula: "sin²θ + cos²θ = 1   |   1 + tan²θ = sec²θ   |   1 + cot²θ = cosec²θ",
  },
];
