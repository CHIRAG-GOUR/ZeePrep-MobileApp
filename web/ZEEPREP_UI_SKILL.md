# ZeePrep UI Skill — Emerald Ink × Champagne Liquid Glass
**SkilliZee LMS Design System v1.0**

---

## 0. Identity

ZeePrep is an AI-powered adaptive exam platform for school students (Grades 6–12). Every visual decision should answer: *does this help a 13-year-old feel confident, focused, and motivated to keep learning?* The platform is used daily — it must feel fast, trustworthy, and progressively rewarding without being childish.

---

## 1. Canonical Design Tokens

### Color Palette

| Token | Hex | Role |
|---|---|---|
| `--ink-deep` | `#064E3B` | **Emerald Ink** — primary brand, headers, sidebar bg, CTA fill |
| `--ink-mid` | `#0A6B52` | Secondary green — hover states, pressed buttons |
| `--ink-muted` | `#1A8068` | Tertiary green — borders on dark surfaces, icon fills |
| `--champagne` | `#F8E7C9` | **Champagne** — warm light surface, page background base |
| `--champagne-deep` | `#EDD5A8` | Champagne border, card dividers on light surfaces |
| `--champagne-text` | `#7A5C2E` | Text on champagne background |
| `--surface-glass` | `rgba(255,255,255,0.11)` | Glass card fill (on dark backgrounds) |
| `--surface-glass-light` | `rgba(248,231,201,0.18)` | Glass card fill (on light/champagne backgrounds) |
| `--glass-border-dark` | `rgba(255,255,255,0.18)` | Glass border (on dark) |
| `--glass-border-light` | `rgba(6,78,59,0.15)` | Glass border (on light) |
| `--white` | `#FFFFFF` | Pure white — text on dark, icon fills |
| `--text-on-dark` | `rgba(255,255,255,0.92)` | Body text on ink-deep backgrounds |
| `--text-on-dark-muted` | `rgba(255,255,255,0.55)` | Muted / meta text on dark |
| `--text-on-light` | `#1C3A2F` | Body text on champagne / white |
| `--text-on-light-muted` | `#4A6B5C` | Muted text on light backgrounds |
| `--accent-gold` | `#D4A017` | Achievement badges, streak highlights, premium indicators |
| `--accent-coral` | `#E05C4B` | Incorrect answers, error states, destructive actions |
| `--accent-sky` | `#38A3D4` | Info callouts, AI tutor bubbles, link colors |
| `--accent-violet` | `#7C5CBF` | IRT ability score indicator, advanced topic tags |

### Semantic Aliases

```css
:root {
  --color-primary: #064E3B;
  --color-primary-hover: #0A6B52;
  --color-surface-page: #F8E7C9;
  --color-surface-card: rgba(255,255,255,0.11);
  --color-text-primary: rgba(255,255,255,0.92);
  --color-text-secondary: rgba(255,255,255,0.55);
}
```

---

### Liquid Glass System

> Glass is applied to **cards and modals that float over a textured or colored background**. It is never used on plain white/champagne pages alone — it needs a rich layer beneath it to work.

#### Two Glass Contexts

**Context A — Dark Glass** (used over `#064E3B` or deep gradient backgrounds)
```css
.glass-dark {
  background: rgba(255, 255, 255, 0.10);
  backdrop-filter: blur(20px) saturate(160%);
  -webkit-backdrop-filter: blur(20px) saturate(160%);
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 20px;
  box-shadow:
    0 8px 32px rgba(0, 0, 0, 0.24),
    inset 0 1px 0 rgba(255, 255, 255, 0.22);
}
```

**Context B — Warm Glass** (used over champagne / page background)
```css
.glass-warm {
  background: rgba(255, 255, 255, 0.72);
  backdrop-filter: blur(16px) saturate(140%);
  -webkit-backdrop-filter: blur(16px) saturate(140%);
  border: 1px solid rgba(6, 78, 59, 0.12);
  border-radius: 20px;
  box-shadow:
    0 4px 24px rgba(6, 78, 59, 0.08),
    inset 0 1px 0 rgba(255, 255, 255, 0.9);
}
```

#### Glass Rules
- Max 3 glass layers visible simultaneously
- Never put glass on glass — use a solid surface (`#064E3B` or `#fff`) for nested content inside a glass card
- On mobile, reduce blur to `blur(12px)` for performance
- Always test legibility: minimum 4.5:1 contrast on any text over glass

---

### Typography

| Role | Font | Weight | Size | Usage |
|---|---|---|---|---|
| Display | `Poppins` | 700 | 32–48px | Hero headings, empty state H1 |
| Heading | `Poppins` | 600 | 20–28px | Page titles, section headers |
| Subheading | `Poppins` | 500 | 16–18px | Card titles, widget headers |
| Body | `Inter` | 400 | 15–16px | General content |
| Body Strong | `Inter` | 600 | 15–16px | Labels, stat values |
| Caption | `Inter` | 400 | 12–13px | Timestamps, metadata, hints |
| Mono | `JetBrains Mono` | 400 | 13–14px | Score values, IRT theta display, code |

**Import:**
```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Poppins:wght@500;600;700&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400&display=swap" rel="stylesheet">
```

---

### Motion & Animation

| Token | Value | Usage |
|---|---|---|
| `--spring-stiffness` | `220` | Primary UI interactions |
| `--spring-damping` | `26` | Cards, modals, panels |
| `--ease-out` | `cubic-bezier(0.16, 1, 0.3, 1)` | Entrances |
| `--ease-in-out` | `cubic-bezier(0.45, 0, 0.55, 1)` | State transitions |
| `--dur-fast` | `120ms` | Micro-interactions (hover) |
| `--dur-base` | `240ms` | Component transitions |
| `--dur-slow` | `400ms` | Page/modal entrance |
| `--dur-answer` | `600ms` | Answer reveal animations |

**Framer Motion defaults:**
```js
const spring = { type: "spring", stiffness: 220, damping: 26 }
const entrance = { initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: spring }
```

---

### Spacing & Shape

```css
/* Radius */
--radius-sm: 10px;   /* Chips, tags, badges */
--radius-md: 16px;   /* Buttons, inputs */
--radius-lg: 20px;   /* Cards, panels */
--radius-xl: 28px;   /* Modals, full-screen sheets */
--radius-pill: 999px; /* Progress pills, avatar rings */

/* Spacing scale */
--space-1: 4px;
--space-2: 8px;
--space-3: 12px;
--space-4: 16px;
--space-5: 24px;
--space-6: 32px;
--space-8: 48px;
--space-10: 64px;
```

---

## 2. Layout Architecture

### Page Structure

```
┌─────────────────────────────────────────────────────────────────┐
│  SIDEBAR (240px, bg: #064E3B)                                   │
│  ┌─────────────────┐  ┌───────────────────────────────────┐    │
│  │ Logo + ZeePrep  │  │ TOPBAR (bg: white/glass, 64px h)  │    │
│  │                 │  │ Page title · Search · Notifications│    │
│  │ Nav items       │  └───────────────────────────────────┘    │
│  │ (glass-dark     │  │                                         │
│  │  active item)   │  │  PAGE CONTENT AREA                      │
│  │                 │  │  bg: #F8E7C9 (champagne)               │
│  │                 │  │  padding: 24px                          │
│  │                 │  │                                         │
│  │ ─────────────── │  │                                         │
│  │ User avatar     │  │                                         │
│  │ + streak badge  │  │                                         │
│  └─────────────────┘  └───────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────────┘
```

### Sidebar Design Rules
- Background: `#064E3B` (solid, no glass)
- Logo: white wordmark + ZeePrep logotype, 28px
- Nav items: `glass-dark` container on active state; hover = `rgba(255,255,255,0.07)`
- Icons: Lucide outline icons, 20px, `rgba(255,255,255,0.70)` default, white active
- Active label: white, weight 600
- Inactive label: `rgba(255,255,255,0.60)`, weight 400
- Bottom dock: student avatar ring (gold border on streak days), streak flame icon + count
- On mobile: collapses to bottom tab bar (5 items max)

### Topbar Design Rules
- Background: `rgba(248,231,201,0.85)` + `backdrop-filter: blur(20px)`  
- Left: breadcrumb (page name only — no full path)
- Center (student only): global search bar (`glass-warm`, pill shape)
- Right: notification bell, theme toggle (optional), user avatar
- Height: 64px, sticky, `z-index: 100`
- Bottom border: `1px solid rgba(6,78,59,0.08)`

---

## 3. Component System

### Card Variants

#### Stat Card (Dashboard metrics)
```
┌──────────────────────────────┐
│  📚  Subjects Mastered       │
│                               │
│      7 / 12                  │  ← Mono 32px bold, #064E3B
│                               │
│  ████████░░ 58%              │  ← Progress bar, ink-deep fill
└──────────────────────────────┘
```
- Surface: `glass-warm` on champagne page
- Icon: 32px emoji OR Lucide icon in `rgba(6,78,59,0.12)` circle
- Value: `JetBrains Mono`, 32px, `--ink-deep`
- Subtext: Inter 13px, `--text-on-light-muted`
- Progress bar: `--ink-deep` fill on `rgba(6,78,59,0.10)` track, `border-radius: 999px`, height 6px

#### Content Card (Resource / Assessment listing)
```
┌───────────────────────────────────────────┐
│  [Subject tag]          [Status badge]    │
│                                            │
│  Assessment Title — Poppins 600 18px      │
│  Grade 10 · Physics · 25 questions        │
│                                            │
│  ████████████░░░  12/25 answered          │
│                                   [Start] │
└───────────────────────────────────────────┘
```
- Surface: `glass-warm` OR white card with `1px solid --champagne-deep`
- Hover lift: `transform: translateY(-2px)`, `box-shadow: 0 12px 32px rgba(6,78,59,0.12)`
- Border-radius: `--radius-lg` (20px)

#### Glass Hero Banner (Student dashboard top)
```
┌─────────────────────────────────────────────────────────┐
│  bg: linear-gradient(135deg, #064E3B 0%, #0A6B52 100%)  │
│                                                          │
│  Good morning, Arjun! 👋                                │
│  You're on a 7-day streak. Keep it going!               │
│                                                          │
│  [Take Today's Test]    [Review Weak Topics]            │
│                                    🔥 7  ⭐ 1240 pts    │
└─────────────────────────────────────────────────────────┘
```
- Full-width, `border-radius: 0 0 28px 28px` if at top
- Text: white family throughout
- CTAs: glass-dark buttons OR champagne-fill primary button

### Button System

```css
/* Primary — champagne fill on dark, ink-deep fill on light */
.btn-primary {
  background: #F8E7C9;
  color: #064E3B;
  font-family: 'Poppins', sans-serif;
  font-weight: 600;
  font-size: 15px;
  padding: 12px 24px;
  border-radius: 999px;
  border: none;
  transition: all 120ms ease-out;
}
.btn-primary:hover {
  background: #EDD5A8;
  transform: translateY(-1px);
  box-shadow: 0 6px 20px rgba(6,78,59,0.25);
}

/* Secondary — glass-dark, white text */
.btn-secondary {
  background: rgba(255,255,255,0.12);
  color: #fff;
  border: 1px solid rgba(255,255,255,0.22);
  backdrop-filter: blur(12px);
  /* same shape and font as primary */
}

/* Ghost — for less prominent actions on light backgrounds */
.btn-ghost {
  background: transparent;
  color: #064E3B;
  border: 1.5px solid rgba(6,78,59,0.25);
  font-weight: 500;
}
.btn-ghost:hover {
  background: rgba(6,78,59,0.06);
  border-color: rgba(6,78,59,0.45);
}

/* Danger */
.btn-danger {
  background: #E05C4B;
  color: #fff;
  border: none;
}

/* Disabled — never use opacity alone */
.btn:disabled {
  background: rgba(6,78,59,0.08);
  color: rgba(6,78,59,0.35);
  cursor: not-allowed;
  transform: none;
  box-shadow: none;
}
```

### Input System

```css
.input {
  background: rgba(255,255,255,0.80);
  border: 1.5px solid rgba(6,78,59,0.18);
  border-radius: 14px;
  padding: 12px 16px;
  font-family: 'Inter', sans-serif;
  font-size: 15px;
  color: #1C3A2F;
  transition: border-color 120ms, box-shadow 120ms;
}
.input:focus {
  outline: none;
  border-color: #064E3B;
  box-shadow: 0 0 0 4px rgba(6,78,59,0.10);
  background: #fff;
}
.input::placeholder {
  color: rgba(6,78,59,0.35);
}
```

### Badge / Tag System

| Variant | Fill | Text | Usage |
|---|---|---|---|
| Subject tag | `rgba(6,78,59,0.10)` | `#064E3B` | Subject name on cards |
| Grade tag | `rgba(248,231,201,0.80)` | `#7A5C2E` | Grade indicator |
| Status: Published | `rgba(22,163,74,0.12)` | `#15803D` | Assessment status |
| Status: Draft | `rgba(245,158,11,0.12)` | `#B45309` | Assessment status |
| Status: Adaptive | `rgba(124,92,191,0.12)` | `#6D3EB8` | Test type |
| Achievement | `rgba(212,160,23,0.15)` | `#92600A` | Badges, milestones |
| Streak | `#D4A017` | `#fff` | Day count pill |
| Difficulty: Easy | `rgba(22,163,74,0.10)` | `#166534` | Question difficulty |
| Difficulty: Medium | `rgba(245,158,11,0.10)` | `#92400E` | Question difficulty |
| Difficulty: Hard | `rgba(224,92,75,0.10)` | `#9B1C1C` | Question difficulty |

All badges: `border-radius: --radius-sm (10px)`, `padding: 4px 10px`, `font-size: 12px`, `font-weight: 600`

---

## 4. Portal-Specific UI Patterns

### Student Portal

#### Dashboard Layout
```
┌─── Hero Banner (gradient, full width) ───────────────┐
│ Greeting · Streak · XP · Quick CTA buttons           │
└───────────────────────────────────────────────────────┘

┌─── Today's Plan ─────┐  ┌─── Ability Radar ─────────┐
│ 3 recommended tasks  │  │ Recharts RadarChart        │
│ (glass-warm cards)   │  │ 6-axis: subjects           │
└──────────────────────┘  │ Ink-deep fill, champagne   │
                          │ bg                         │
                          └────────────────────────────┘

┌─── Recent Tests ──────────────────────────────────────┐
│ Scrollable horizontal row — test result cards         │
│ Each: subject, score ring, date, [Review] button      │
└───────────────────────────────────────────────────────┘

┌─── Study Streak Calendar ─────────────────────────────┐
│ GitHub-style heatmap: champagne → ink-deep gradient   │
│ Last 90 days · Tooltip on hover                       │
└───────────────────────────────────────────────────────┘
```

#### Test Session UI — Critical Design
The test session is ZeePrep's core experience. Design it like a focused exam environment:

```
┌── Progress header (sticky) ────────────────────────────┐
│  Q 7 / ~20   [Progress bar]   Theta: ██░░░ Avg        │
│  Mathematics · Algebra        [Pause] [Flag]           │
└────────────────────────────────────────────────────────┘

┌── Question card (centered, max-width 720px) ───────────┐
│                                                        │
│  Difficulty: ●●●○○  [Hard]                            │
│                                                        │
│  If 2x + 5 = 17, what is the value of x?              │
│  Poppins 500, 20px, #1C3A2F                           │
│                                                        │
│  ┌──────────────────────────────────┐                 │
│  │  A)  x = 4                      │  ← Option card  │
│  └──────────────────────────────────┘                 │
│  ┌──────────────────────────────────┐                 │
│  │  B)  x = 6   ← Selected (filled)│                 │
│  └──────────────────────────────────┘                 │
│  ┌──────────────────────────────────┐                 │
│  │  C)  x = 8                      │                 │
│  └──────────────────────────────────┘                 │
│  ┌──────────────────────────────────┐                 │
│  │  D)  x = 12                     │                 │
│  └──────────────────────────────────┘                 │
│                                                        │
│                              [Submit Answer →]         │
└────────────────────────────────────────────────────────┘
```

**Option card states:**
- Default: `glass-warm` surface, `1px solid --glass-border-light`
- Hover: `background: rgba(6,78,59,0.06)`, slight left-border accent
- Selected: `background: rgba(6,78,59,0.10)`, `border: 2px solid #064E3B`, checkmark icon
- Correct (revealed): `background: rgba(22,163,74,0.12)`, `border: 2px solid #16A34A`, ✓ green icon
- Incorrect (revealed): `background: rgba(224,92,75,0.10)`, `border: 2px solid #E05C4B`, ✗ coral icon

**Answer reveal animation:** 200ms delay → option cards animate in sequence (staggered 60ms each) → explanation panel slides up from bottom.

**Theta indicator:** A horizontal 5-dot bar (`● ● ● ○ ○`) labeled Below Avg → Avg → Above Avg, updating after each answer with a spring animation.

#### AI Tutor Chat
- Chat bubbles: user = `#064E3B` fill, white text; AI = `glass-warm`, ink-dark text
- AI avatar: 32px circle, emerald gradient fill, "Z" monogram
- Input: bottom-pinned, glass-warm, pill shape with send button
- Typing indicator: 3-dot animation in champagne bubble

### Teacher Portal

#### Roster Table
- Replace plain table with card-row hybrid: each student row is a touch target
- Mastery columns: color-coded `●` dots (red/amber/green) per subject
- Row hover: subtle champagne highlight, right-side chevron appears
- Sort headers: inline arrow, `--ink-deep` color when active

#### Assessment Creator (Missing page — highest priority)
```
┌── Sidebar: Step progress ───┐  ┌── Main editor area ──────┐
│                              │  │                           │
│  ● 1. Basic info             │  │  [Step content renders   │
│  ○ 2. Select cohorts         │  │   here]                  │
│  ○ 3. Question bank          │  │                           │
│  ○ 4. Settings               │  │                           │
│  ○ 5. Review & publish       │  │                           │
│                              │  │                           │
│  glass-dark sidebar          │  │  champagne bg             │
│  step numbers in circles     │  │  glass-warm cards         │
└──────────────────────────────┘  └───────────────────────────┘
```
Steps are linear — Next/Back navigation. Never show all steps on one scroll — wizard pattern only.

### Admin Portal

#### Dashboard Telemetry
- KPI cards: 4-up grid, glass-warm, ink-deep accent borders
- Trend sparklines: inline Recharts `<Sparkline>`, `#064E3B` stroke
- Alerts panel: coral-tinted glass card, icon + description rows
- Quick-action buttons: pill-shaped, champagne fill

#### Bulk Upload Panel
- Drag-and-drop zone: dashed border `rgba(6,78,59,0.25)`, champagne fill, file icon centered
- Upload progress: full-width progress bar, ink-deep fill
- Validation results: row-by-row, green ✓ / coral ✗ / amber ⚠ icons
- Summary at bottom: `X uploaded · Y failed · Z warnings` in colored stat chips

---

## 5. Gamification & Motivation System (UX Layer)

### Elements to implement (not yet in codebase)

#### XP & Level System
- Students earn XP per question answered (correct = base XP + difficulty bonus)
- XP bar visible in sidebar under avatar: `████░░ Lv.4 · 1,240 / 2,000 XP`
- Level-up animation: full-screen celebration overlay (confetti, new badge reveal)

#### Streak System
- Daily streak: days in a row student completes ≥1 test
- Streak icon: flame 🔥 in sidebar with day count
- Streak badge: gold ring around avatar on active streak days
- Streak freeze: consumable item — "Protect your streak for 1 day"

#### Achievement Badges
- Unlockable per milestone (First Test, 7-Day Streak, Perfect Score, Subject Master, etc.)
- Badge gallery: grid in student profile
- Toast notification on unlock: slides in from bottom-right, 3s auto-dismiss

#### Leaderboard (per cohort)
- Weekly board, resets Monday
- Shows rank, avatar, name, XP — top 10
- Podium visualization for top 3: custom SVG podium (gold/silver/bronze)
- Student's own rank always visible (pinned at bottom even if outside top 10)

#### IRT Ability Meter (unique to ZeePrep)
- Visual: horizontal gradient bar (`violet → sky → green`) with a moving indicator
- Label: `Your ability: Proficient (θ = 0.8)` in mono font
- This replaces raw scores on result screens — shows calibrated ability, not just % correct
- Explanation tooltip on hover: "This score adapts to question difficulty"

---

## 6. Missing Features to Add

These are features NOT in the current codebase that the UI should plan for:

### Student Portal
1. **Study Plan Generator** — AI-generated weekly plan based on weak topics from `StudentAnalytics`. Card on dashboard with daily task slots.
2. **Revision Mode** — View all past incorrect answers across tests, re-attempt them. Accessible from Results page.
3. **Topic Progress Map** — Visual tree of topics per subject (unlocks as mastered). Replaces flat resource list.
4. **Peer Comparison** — Anonymous class rank, distribution chart of scores.
5. **Notification Center** — Bell icon with unread count. Items: new assignment posted, streak risk (missed yesterday), achievement unlocked, teacher feedback on a session.
6. **Download / Share Result** — PDF or image of test result with score, rank, subject breakdown.
7. **Dark Mode** — System-aware toggle. Dark bg becomes `#021F18` (ultra-deep emerald), glass cards adjust.

### Teacher Portal
1. **Assessment Creator** (already marked missing) — wizard UI detailed in Section 4.
2. **Class Analytics Dashboard** — per-subject mastery heatmap across all students in roster.
3. **Assignment Scheduler** — assign a specific test to a cohort with a deadline and notifyStudents flag.
4. **Student Detail View** — Click a student in roster → full analytics breakdown (their `StudentAnalytics` object rendered visually).
5. **Feedback / Annotations** — Teacher can flag questions in bulk upload for review (quality control).
6. **Export Reports** — Download class performance as CSV/PDF.

### Admin Portal
1. **Reports Page** (already marked missing) — telemetry charts by cohort, grade, subject, time range. Recharts-based.
2. **Single File Upload** (already marked missing) — simpler UI for uploading one question at a time vs. bulk.
3. **Question Bank Browser** — filterable grid of all questions (by grade, subject, topic, section, difficulty). Inline preview + edit.
4. **Audit Log** — timestamp, actor, action for all admin operations (user creation, question upload, assessment publish).
5. **School Hierarchy Viz** — interactive org-chart of grades → cohorts → teachers → students.
6. **System Health Panel** — Firebase connection status, Firestore read/write counts, error rate.

### Cross-Portal
1. **Global Search** — search questions, students, assessments, resources from topbar. Powered by Firestore full-text or Algolia.
2. **Onboarding Flow** — first-login wizard for each role (student: set subjects; teacher: import roster; admin: create cohorts).
3. **Offline / PWA Support** — cache last-viewed resources for mobile students with poor connectivity.

---

## 7. Accessibility & Performance Rules

### Accessibility
- All interactive elements: visible focus ring (`outline: 2px solid #064E3B; outline-offset: 2px`)
- Color is never the only communicator — always pair with icon or label
- Glass cards must maintain ≥4.5:1 text contrast ratio at all blur levels
- Animate only with `prefers-reduced-motion` check:
  ```css
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after { animation-duration: 0.01ms !important; }
  }
  ```
- All images: descriptive `alt` text
- Test session: keyboard navigable (arrow keys for options, Enter to submit)

### Performance
- Framer Motion: lazy-load with `React.lazy` + `Suspense`
- Glass `backdrop-filter`: only apply to visible-in-viewport elements (IntersectionObserver)
- Recharts: wrap in `ResponsiveContainer`, memoize data transforms with `useMemo`
- Avatar images: next/image with `priority` only for above-fold
- Skeleton loaders (not spinners): match card shape exactly using `LoadingSkeleton` component

---

## 8. Code Conventions (UI additions)

### Tailwind v4 CSS Variables

Since the project uses Tailwind v4 (CSS-first), define the design tokens in `src/app/globals.css`:

```css
@layer base {
  :root {
    --ink-deep: #064E3B;
    --ink-mid: #0A6B52;
    --champagne: #F8E7C9;
    --champagne-deep: #EDD5A8;
    --glass-dark: rgba(255,255,255,0.10);
    --glass-border-dark: rgba(255,255,255,0.18);
    --glass-warm: rgba(255,255,255,0.72);
    --glass-border-light: rgba(6,78,59,0.12);
  }
}
```

Then use as `bg-[--ink-deep]`, `border-[--glass-border-dark]`, etc.

### Component File Template

```tsx
// src/components/[role]/ComponentName.tsx
'use client'

import { motion } from 'framer-motion'

interface ComponentNameProps {
  // typed props here
}

export function ComponentName({ ...props }: ComponentNameProps) {
  return (
    <motion.div
      className="glass-warm rounded-[20px] p-6"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 220, damping: 26 }}
    >
      {/* content */}
    </motion.div>
  )
}
```

### Shared CSS Classes to define in globals.css

```css
.glass-dark {
  background: rgba(255, 255, 255, 0.10);
  backdrop-filter: blur(20px) saturate(160%);
  -webkit-backdrop-filter: blur(20px) saturate(160%);
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 20px;
  box-shadow: 0 8px 32px rgba(0,0,0,0.24), inset 0 1px 0 rgba(255,255,255,0.22);
}

.glass-warm {
  background: rgba(255, 255, 255, 0.72);
  backdrop-filter: blur(16px) saturate(140%);
  -webkit-backdrop-filter: blur(16px) saturate(140%);
  border: 1px solid rgba(6, 78, 59, 0.12);
  border-radius: 20px;
  box-shadow: 0 4px 24px rgba(6,78,59,0.08), inset 0 1px 0 rgba(255,255,255,0.9);
}

.card-hover {
  transition: transform 200ms cubic-bezier(0.16,1,0.3,1), box-shadow 200ms;
}
.card-hover:hover {
  transform: translateY(-2px);
  box-shadow: 0 12px 32px rgba(6,78,59,0.12);
}
```

---

## 9. Page-by-Page UI Audit Checklist

Use this when building or reviewing any page:

| Check | Rule |
|---|---|
| ☐ Page background | Champagne `#F8E7C9` (not white, not gray) |
| ☐ Primary surfaces | `glass-warm` cards on champagne |
| ☐ Dark surfaces | `#064E3B` or deep gradient + `glass-dark` cards |
| ☐ Headings | Poppins 600+, ink-deep color |
| ☐ Body text | Inter 400, `--text-on-light` |
| ☐ Score / numeric values | JetBrains Mono |
| ☐ CTA buttons | Champagne fill (on dark bg) or ink-deep fill (on light bg) |
| ☐ Spacing | Minimum 24px content padding, 16px between cards |
| ☐ Empty states | Icon + Poppins heading + Inter description + action button |
| ☐ Loading states | Skeleton shimmer, matches card shape |
| ☐ Error states | Coral-tinted, no raw error strings exposed |
| ☐ Responsive | 1-col mobile, 2-col tablet, 3-col desktop (dashboard widgets) |
| ☐ Focus rings | Emerald ink outline, 2px offset |
| ☐ Reduced motion | All animations conditionally applied |
| ☐ Glass contrast | ≥4.5:1 text contrast over blur |

---

*End of ZeePrep UI Skill v1.0 — Emerald Ink × Champagne Liquid Glass*
