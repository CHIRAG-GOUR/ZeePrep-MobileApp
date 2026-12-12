# Zee Prep design system

**Direction:** indigo (`primary` #4F46E5) + navy (`navy` #0F172A) + warm white (`canvas` #FAF8F5).

## Tokens: one file for app and web

`design/tokens.json` is the only place colours, radii and motion values are defined. After editing it run:

```
npm run tokens
```

This regenerates:

| Output | Used by | How to use |
|---|---|---|
| `src/constants/tokens.ts` | Mobile app | `import { C, motion } from "../constants/tokens"`, then `color: C.primary` |
| `web/src/lib/design-tokens.ts` | Web (JS values: charts, SVG, GSAP) | `import { C, motion } from "@/lib/design-tokens"` |
| `web/src/app/tokens.css` | Web (Tailwind classes) | `bg-canvas`, `text-navy`, `bg-primary`, `ring-ink-mid`, `bg-indigo-600`… |

CI fails if the generated files are out of date (`node scripts/sync-tokens.mjs --check`).

Rules:
- No new hex literals in components. Pick a semantic name (`primary`, `ink`, `inkMuted`, `canvas`, `border`, `success`, `danger`…) or a palette step.
- Text and icons on white use `inkMuted` (slate-500, 4.8:1) or darker, never `slate400` (2.6:1).
- Illustration-only colours (the login character, Google brand colours) may stay as literals.

## Motion spec

Values live in `tokens.json → motion`.

| Token | Value | Use |
|---|---|---|
| `duration.fast` / `base` / `slow` | 160 / 240 / 400 ms | Hover and press / enter and exit / large panels |
| `easing.standard` | cubic-bezier(0.2, 0, 0, 1) | Default |
| `spring` | damping 18, stiffness 220 | Press feedback, sheets |
| `distance.press` | 0.97 | Scale on press |
| `distance.enter` | 12 px | Slide-in distance |
| `distance.bobIdle` / `bobActive` | 7 / 16 px | Login character idle bob / bob while the form is in use |
| `duration.idleLoop` / `activeLoop` | 1300 / 320 ms | Login character bob speed |

Libraries:
- **Web:** framer-motion for components, GSAP for tweens such as `AnimatedCounter`.
- **App:** react-native-reanimated.

Reduced motion:
- **Web:** `MotionConfig reducedMotion="user"` wraps the app, the CSS media query zeroes transitions, and GSAP tweens check `useReducedMotion`.
- **App:** use reanimated's `useReducedMotion`.

The login character behaves the same on both platforms: an idle bob, and an excited face plus a faster bob while the user is in the form (mouse hover or keyboard/tap focus on web, input focus on the app).
