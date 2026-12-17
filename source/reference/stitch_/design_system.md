---
name: "三磚益智 — Neo-Brutalist Puzzle Arcade"
description: "Tactile comic-card design system with bold 3px-4px ink borders, hard offset shadows, warm paper surfaces, and four distinct game accent colors."
---

## Overview

**三磚益智** is a friendly, tactile Neo-Brutalist puzzle arcade designed for both solo daily challenges and lively multiplayer party sessions. The interface feels like a set of printed tabletop game cards and chunky letterpress tiles resting on a light drafting-paper dot grid.

Every surface is crisp, high-contrast, and physical: warm cream paper cards, bold dark-ink outlines, hard offset drop shadows without blur, and four distinct game-specific accent colors (Sudoku Gold, Hashi Green, Minesweeper Orange, Akari Blue) that give each puzzle its own clear identity.

## Colors

The palette preserves the arcade's signature warm cream paper, deep slate ink, and four vibrant game-tile hues, paired with accessible neutral surfaces and semantic status tones.

- **Ink (`ink`):** `#1E293B` is used for all card borders, hard offset shadows, primary headings, and high-contrast text on bright game tiles.
- **Paper (`surface`, `surface-card`):** `#FFFAF0` warm cream paper for primary container cards and `#FFFFFF` for elevated interactive tiles and badges.
- **Game Accents:**
  - `sudoku` (`#FFCC00`): Sudoku Gold
  - `hashi` (`#4ADE80`): Hashi Mint Green
  - `mines` (`#FB923C`): Minesweeper Tangerine
  - `akari` (`#60A5FA`): Akari Sky Blue

```yaml
colors:
  primary: "#FFCC00"
  on-primary: "#1E293B"
  secondary: "#4ADE80"
  on-secondary: "#1E293B"
  tertiary: "#60A5FA"
  on-tertiary: "#1E293B"
  mines: "#FB923C"
  on-mines: "#1E293B"
  surface: "#F1F5F9"
  on-surface: "#1E293B"
  surface-card: "#FFFAF0"
  on-surface-card: "#1E293B"
  surface-elevated: "#FFFFFF"
  on-surface-elevated: "#1E293B"
  surface-muted: "#E2E8F0"
  on-surface-muted: "#475569"
  ink: "#1E293B"
  on-ink: "#FFFFFF"
  outline: "#1E293B"
  outline-subtle: "#CBD5E1"
  success: "#16A34A"
  on-success: "#272727"
  warning: "#D97706"
  on-warning: "#2A2A2A"
  error: "#DC2626"
  on-error: "#FFFFFF"
```

## Typography

Use **Boogaloo** for playful display tiles and game titles, **Truculenta** for clean UI labels and body copy, and **Courier Prime** for room codes, timers, and tabular stats. On CJK text, system sans-serif fallback renders cleanly alongside these Latin display/UI faces.

Icons: Inline SVG (2.5px `#1E293B` stroke, round caps and joins; never use raw system emojis or icon fonts for primary UI navigation icons).

```yaml
typography:
  display-lg:
    fontFamily: "Boogaloo"
    fontSize: 44px
    fontWeight: 700
    lineHeight: 52px
    letterSpacing: 1px
  display-lg-mobile:
    fontFamily: "Boogaloo"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: 0.5px
  headline-lg:
    fontFamily: "Boogaloo"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 42px
    letterSpacing: 0.5px
  headline-lg-mobile:
    fontFamily: "Boogaloo"
    fontSize: 26px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: 0px
  headline-md:
    fontFamily: "Truculenta"
    fontSize: 22px
    fontWeight: 800
    lineHeight: 28px
    letterSpacing: 0px
  title-md:
    fontFamily: "Truculenta"
    fontSize: 18px
    fontWeight: 800
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Truculenta"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Truculenta"
    fontSize: 14px
    fontWeight: 800
    lineHeight: 18px
    letterSpacing: 0.25px
  label-sm:
    fontFamily: "Truculenta"
    fontSize: 12px
    fontWeight: 700
    lineHeight: 16px
    letterSpacing: 0.25px
  mono-md:
    fontFamily: "Courier Prime"
    fontSize: 14px
    fontWeight: 700
    lineHeight: 18px
    letterSpacing: 0.5px
```

## Layout & Spacing

The hub uses a **Centered Max-Width Grid** (`max-w-4xl` / ~896px on desktop) over a subtle drafting-paper dot-grid canvas, collapsing to a single-column stack on mobile (`390px`) with comfortable edge breathing room (`16px`).

- On desktop, the 4 puzzle games sit in a balanced **2×2 grid** inside the main paper card, with the **Multiplayer Party Banner** spanning full width below them.
- On mobile, the 4 puzzle games stack cleanly in a single column (or compact 2×2 / stacked cards with no horizontal overflow), and the 4 title bricks stay on **one single row** without wrapping.
- Spacing follows a strict `4px` / `8px` step rhythm.

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  2xl: 48px
```

## Elevation & Depth

No soft blur shadows or glassmorphism (`backdrop-blur` is forbidden). Depth is expressed exclusively through **solid `#1E293B` borders** (`2px`–`4px`) and **hard offset shadows** (`2px 2px 0 #1E293B` for pills/badges, `4px 4px 0 #1E293B` for game buttons and tiles, `8px 8px 0 #1E293B` for the main paper card).

Outer container cards and interactive buttons remain level (no random `-rotate-1` / `rotate-1` wobble on every button); only the 4 header logo bricks carry subtle playful tilts (`rotate-2` / `-rotate-2`).

## Shapes

Crisp, slightly rounded comic-card corners with consistent inner-outer nesting.

```yaml
rounded:
  sm: 6px
  DEFAULT: 12px
  md: 12px
  lg: 16px
  xl: 20px
  full: 9999px
```

## Motion & Micro-interaction

Tactile, springy press feedback: hovering a game card lifts it slightly (`-translate-y-0.5`), and pressing it pushes it down into its hard offset shadow (`translate-y-[2px]` / `translate-x-[2px]` with reduced shadow). Keep transitions fast (`120ms ease-out`) and honor `prefers-reduced-motion`.

```yaml
motion:
  press:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.22, 1, 0.36, 1)
```

## Voice & Content Strategy

- **Tone:** Friendly, upbeat, concise Traditional Chinese (台灣慣用語), paired with clear English game subtitles (`Sudoku`, `Hashi`, `Minesweeper`, `Akari`).
- **Action-oriented labels:** Show concrete status and actions directly on the card (`今日待挑戰`, `今日已完成 ✓`, `連勝 5 天`, `進入大廳`, `輸入 4 碼房號`) rather than vague parenthetical hints.
- **Consistency:** Keep numbers (`tabular-nums`), streaks, and room codes in crisp monospace or bold tabular figures.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
