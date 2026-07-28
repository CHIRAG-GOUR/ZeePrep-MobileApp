# ZeePrep UI Revamp — Master Prompt
**Use this prompt at the start of every ZeePrep UI development session.**

---

## Context

You are building the UI for **ZeePrep**, an AI-powered adaptive exam preparation platform for school students (Grades 6–12) built by SkilliZee. The platform has three portals: Student, Teacher, and Admin. It uses an IRT-based (Item Response Theory) adaptive testing engine that adjusts question difficulty in real time.

**Tech stack:** Next.js 16 (App Router), TypeScript 5, Tailwind CSS v4, Firebase/Firestore, Zustand v5, TanStack React Query v5, Radix UI, Framer Motion, Recharts, Zod v4.

**Project root:** `src/app/(dashboard)/` contains all portals. Components are in `src/components/[role]/`. All data access goes through hooks in `src/hooks/`. No direct Firestore calls in components. Zustand for client UI state only.

---

## Design System — Non-Negotiable Tokens

### Colors
```
Primary brand:    #064E3B  (Emerald Ink)
Primary hover:    #0A6B52
Page background:  #F8E7C9  (Champagne)
Champagne border: #EDD5A8
Text on dark:     rgba(255,255,255,0.92)
Text muted dark:  rgba(255,255,255,0.55)
Text on light:    #1C3A2F
Text muted light: #4A6B5C
Accent gold:      #D4A017  (achievements, streaks)
Accent coral:     #E05C4B  (errors, incorrect answers)
Accent sky:       #38A3D4  (AI tutor, info)
Accent violet:    #7C5CBF  (IRT ability, advanced)
```

### Liquid Glass Classes (define in globals.css)
```css
/* Use on cards floating over dark (#064E3B) backgrounds */
.glass-dark {
  background: rgba(255,255,255,0.10);
  backdrop-filter: blur(20px) saturate(160%);
  -webkit-backdrop-filter: blur(20px) saturate(160%);
  border: 1px solid rgba(255,255,255,0.18);
  border-radius: 20px;
  box-shadow: 0 8px 32px rgba(0,0,0,0.24), inset 0 1px 0 rgba(255,255,255,0.22);
}

/* Use on cards floating over champagne (#F8E7C9) page backgrounds */
.glass-warm {
  background: rgba(255,255,255,0.72);
  backdrop-filter: blur(16px) saturate(140%);
  -webkit-backdrop-filter: blur(16px) saturate(140%);
  border: 1px solid rgba(6,78,59,0.12);
  border-radius: 20px;
  box-shadow: 0 4px 24px rgba(6,78,59,0.08), inset 0 1px 0 rgba(255,255,255,0.9);
}
```

### Typography
- Display / Headings: **Poppins** (600, 700)
- Body / UI: **Inter** (400, 500, 600)
- Scores / Numbers: **JetBrains Mono** (400)

### Motion
```js
// All Framer Motion transitions use this spring
const spring = { type: "spring", stiffness: 220, damping: 26 }
// Card entrance
const entrance = { initial: {opacity:0, y:12}, animate:{opacity:1, y:0}, transition: spring }
```

### Shape
- Cards: `border-radius: 20px` (glass cards), `16px` (inline cards)
- Buttons: `border-radius: 999px` (pill shape)
- Inputs: `border-radius: 14px`
- Badges/tags: `border-radius: 10px`

---

## Layout Rules

1. **Sidebar** — solid `#064E3B`, 240px, sticky. Active nav item = `glass-dark`. Bottom = user avatar with streak ring.
2. **Topbar** — `rgba(248,231,201,0.85)` + `backdrop-filter: blur(20px)`, 64px height, sticky, z-index 100.
3. **Page canvas** — `#F8E7C9` (champagne). Content padding 24px. Cards use `glass-warm`.
4. **Max content width** — 1200px centered.
5. **Grid** — Dashboard widgets: `grid-cols-1 md:grid-cols-2 lg:grid-cols-3` with `gap-6`.

---

## Coding Rules

- Use **Tailwind v4 CSS variables** (no tailwind.config.js). Custom tokens via `bg-[--ink-deep]` syntax.
- Always use **`motion.div`** (Framer Motion) for cards and panels that animate in.
- **No `position: fixed`** for modals — use Radix Dialog which handles portal correctly.
- **Skeleton loaders** (not spinners) for loading states — use existing `LoadingSkeleton` component.
- **Never expose raw Firestore errors** — show user-friendly messages.
- **`use client`** directive only on components that use hooks, event handlers, or browser APIs.
- Data fetching: always via existing hooks with React Query. State: existing Zustand stores.
- File structure: role-separated components (`src/components/student/`, `/teacher/`, `/admin/`).

---

## Current Build Status

**Done (82%):** Auth, layout, student dashboard/test/results/tutor/resources/analytics, teacher dashboard/roster/content/assessments, admin dashboard/hierarchy/bulk-upload, all 14 hooks, 4 Zustand stores, IRT engine, 13 UI primitives.

**Missing (what to build next):**
1. `/teacher/assessments/create/page.tsx` — wizard: Basic Info → Cohorts → Question Bank → Settings → Review & Publish
2. `/admin/reports/page.tsx` — telemetry charts, Recharts, filterable by cohort/grade/subject
3. `/admin/upload/page.tsx` — single question upload form
4. Test session `[assessmentId]/page.tsx` — wire to IRT engine, option card states, theta indicator
5. `dropdown-menu.tsx` and `popover.tsx` — Radix wrappers (packages already installed)

---

## Component Patterns to Follow

### Stat Card
```tsx
<motion.div className="glass-warm p-6 card-hover" {...entrance}>
  <div className="flex items-center gap-3 mb-4">
    <div className="w-10 h-10 rounded-full bg-[rgba(6,78,59,0.08)] flex items-center justify-center">
      <Icon size={20} className="text-[#064E3B]" />
    </div>
    <span className="text-[#4A6B5C] text-sm font-medium">{label}</span>
  </div>
  <p className="font-mono text-3xl font-bold text-[#064E3B]">{value}</p>
  <div className="mt-3 h-1.5 rounded-full bg-[rgba(6,78,59,0.10)]">
    <div className="h-full rounded-full bg-[#064E3B]" style={{ width: `${pct}%` }} />
  </div>
</motion.div>
```

### Hero Banner
```tsx
<div className="w-full rounded-b-[28px] bg-gradient-to-br from-[#064E3B] to-[#0A6B52] p-8 text-white">
  <h1 className="font-['Poppins'] text-3xl font-bold mb-1">Good morning, {name}! 👋</h1>
  <p className="text-white/70 mb-6">{motivationalLine}</p>
  <div className="flex gap-3">
    <button className="bg-[#F8E7C9] text-[#064E3B] font-semibold rounded-full px-6 py-3">
      Take Today's Test
    </button>
    <button className="glass-dark text-white rounded-full px-6 py-3">
      Review Weak Topics
    </button>
  </div>
</div>
```

### Option Card (Test Session)
```tsx
// States: 'default' | 'selected' | 'correct' | 'incorrect'
const optionStyles = {
  default: 'glass-warm hover:bg-[rgba(6,78,59,0.04)] cursor-pointer',
  selected: 'bg-[rgba(6,78,59,0.10)] border-2 border-[#064E3B]',
  correct:  'bg-[rgba(22,163,74,0.10)] border-2 border-[#16A34A]',
  incorrect:'bg-[rgba(224,92,75,0.08)] border-2 border-[#E05C4B]',
}
<motion.button
  key={option.id}
  className={`w-full text-left p-4 rounded-[16px] transition-all ${optionStyles[state]}`}
  whileTap={{ scale: 0.99 }}
  onClick={() => !isRevealed && onSelect(option.id)}
>
  <span className="font-semibold text-[#064E3B] mr-3">{letter})</span>
  {option.text}
</motion.button>
```

---

## UX Principles for ZeePrep

1. **Focused exam environment** — test session has zero distractions. No sidebar. Progress header only.
2. **Always show the student where they stand** — theta indicator, XP bar, streak count are persistent.
3. **Immediate, clear feedback** — correct/incorrect revealed with color + icon + explanation. No ambiguity.
4. **Adaptive transparency** — students know difficulty adjusts. Surface it: "This question is harder because you're doing well."
5. **Motivate through progress, not pressure** — show what was mastered, not just what's missing. Celebrate streaks and milestones.
6. **Mobile-first for students** — students often test on phones. 1-column layout, large tap targets (min 48px), bottom-nav on mobile.
7. **Clarity for teachers** — data tables must be scannable. Use color dots, not numbers alone, for mastery grids.
8. **Power for admins** — density matters. Admin tables can be more compact. Batch actions must be visible, not buried.

---

## Additional Features to Plan For (Not Yet Built)

These should be considered in routing and data model design even if not built immediately:

- **Revision Mode** (`/student/revision`) — re-attempt all past wrong answers
- **Study Plan** — AI-generated weekly schedule on student dashboard
- **Topic Progress Map** — visual unlockable topic tree per subject
- **Notifications** — bell in topbar, items: new assignment, streak risk, achievement unlock
- **Class Analytics** (`/teacher/analytics`) — cohort-level mastery heatmap
- **Student Detail** (`/teacher/roster/[studentId]`) — individual analytics breakdown
- **Question Bank Browser** (`/admin/questions`) — filterable grid with preview
- **Reports** (`/admin/reports`) — multi-dimension telemetry (already in missing list)
- **Leaderboard** — per-cohort weekly XP ranking in student portal
- **Onboarding flow** — first-login wizard (role-gated)

---

## Session Protocol

**When asked to build a new page or component:**
1. State the file path you're creating
2. List what data hooks you'll use (from existing 14 hooks or new hook if needed)
3. Describe the layout before writing code (2-3 sentences)
4. Write the full component with all states (loading, empty, error, data)
5. Confirm: does it follow the glass system? Does it use Poppins/Inter/Mono correctly? Is motion applied?

**When asked to revamp an existing component:**
1. Identify the current pattern being used
2. Map the existing data to the new design tokens
3. Replace layout, keep all business logic unchanged
4. Preserve all existing prop interfaces

---

*ZeePrep Master Prompt v1.0 — SkilliZee · Emerald Ink × Champagne Liquid Glass*
