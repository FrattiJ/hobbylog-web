---
name: Hobbylog
description: One calm logbook for everything played, watched, read, built and cooked, with a mech-hangar edge.
colors:
  hangar-night: "#080a0e"
  panel-night: "#090c10"
  plate-night: "#0d1117"
  seam-night: "#1a2a3a"
  rivet-night: "#2a3d52"
  field-edge-night: "#46607a"
  text-bright-night: "#f0f4f8"
  text-steady-night: "#a9b4c2"
  text-quiet-night: "#7590ab"
  hangar-day: "#dde4ec"
  panel-day: "#e4eaf1"
  plate-day: "#eef2f7"
  seam-day: "#b4c2d2"
  rivet-day: "#94a6ba"
  field-edge-day: "#71869d"
  text-bright-day: "#10161d"
  text-steady-day: "#3e4c5c"
  text-quiet-day: "#44607c"
  signal-violet: "#a577f2"
  signal-violet-fill: "#6d3fd6"
  signal-violet-fill-hover: "#7a4ce0"
  focus-violet-night: "#c4b5fd"
  focus-violet-day: "#5b21b6"
  alarm-red-night: "#f15959"
  alarm-red-day: "#a42727"
  alarm-red-fill: "#c62828"
  hobby-games: "#a577f2"
  hobby-movies: "#e66565"
  hobby-tv: "#5f8df1"
  hobby-books: "#d97706"
  hobby-projects: "#05a271"
  hobby-fitness: "#f25b0c"
  hobby-art: "#8183f4"
  hobby-cooking: "#0ea194"
  status-wishlist: "#ed539f"
  status-backlog: "#8691a1"
  status-in-progress: "#4f8ef7"
  status-completed: "#22c55e"
  status-dropped: "#f15959"
typography:
  display:
    fontFamily: "Orbitron, sans-serif"
    fontSize: "24px"
    fontWeight: 900
    lineHeight: 1.15
    letterSpacing: "0.04em"
  entry-title:
    fontFamily: "Orbitron, sans-serif"
    fontSize: "28px"
    fontWeight: 900
    lineHeight: 1.15
    letterSpacing: "0.02em"
  section:
    fontFamily: "Barlow, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 600
    lineHeight: 1.3
  body:
    fontFamily: "Barlow, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Barlow, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: 1.3
  figure:
    fontFamily: "Share Tech Mono, monospace"
    fontSize: "26px"
    fontWeight: 400
    lineHeight: 1.1
rounded:
  none: "0px"
  chamfer-sm: "8px"
  chamfer: "12px"
  chamfer-dialog: "14px"
spacing:
  xs: "6px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  section: "40px"
components:
  button:
    textColor: "{colors.text-bright-night}"
    rounded: "{rounded.none}"
    padding: "0 16px"
    height: "40px"
  button-primary:
    backgroundColor: "{colors.signal-violet-fill}"
    textColor: "#ffffff"
    rounded: "{rounded.chamfer-sm}"
    padding: "0 16px"
    height: "40px"
  button-primary-hover:
    backgroundColor: "{colors.signal-violet-fill-hover}"
  chip:
    textColor: "{colors.text-steady-night}"
    rounded: "{rounded.none}"
    padding: "0 12px"
    height: "34px"
  input:
    backgroundColor: "{colors.hangar-night}"
    textColor: "{colors.text-bright-night}"
    rounded: "{rounded.none}"
    padding: "0 12px"
    height: "40px"
  card:
    backgroundColor: "{colors.plate-night}"
    rounded: "{rounded.none}"
    padding: "20px"
  dialog:
    backgroundColor: "{colors.plate-night}"
    rounded: "{rounded.chamfer-dialog}"
    width: "480px"
---

# Design System: Hobbylog

## Overview

**Creative North Star: "The Hangar Logbook"**

Hobbylog is the logbook a pilot keeps in the hangar: kept every day, written in quickly, and trusted because it is plain. The mech heritage stays in two places only, the Orbitron wordmark and page titles, and one signature shape, the chamfered corner. Everything you work in is quiet: Barlow text, flat plates, hairline seams, no scanlines, no blueprint grid. The grid survives only on the landing and sign-in pages, where the app introduces itself.

Colour carries meaning, not decoration. Each hobby owns one accent and each status owns one colour, so a violet chip always means Video Games and a green dot always means Completed. The brand violet marks the one main action on a screen. The dark theme is the home theme; the light theme is a full sibling with its own values, not a filter over the dark one.

Screens are built to be closed. The phone is for logging in the moment (one tap to Log, notes that save as you type), the laptop for planning. A screen should answer its question and let you leave.

**Key Characteristics:**
- Orbitron for page titles and the wordmark only; Barlow for everything you read or type.
- One signature shape: two corners cut at 45 degrees, each cut drawn as a line.
- Flat plates separated by hairline seams; depth comes only from dialogs and toasts.
- Accent colours always mean a hobby or a status.
- One violet main action per screen.

## Colors

A near-black navy hangar lit by one violet signal, with eight hobby colours and five status colours that each mean exactly one thing.

### Primary
- **Signal Violet** (#a577f2): the brand. Wordmark, focus of the main action, text links in an accent. Also Video Games' colour.
- **Signal Violet Fill** (#6d3fd6, hover #7a4ce0): the background of the one main button on a screen, the phone's Add button and the avatar. White text on it holds 6.3:1.

### Neutral
- **Hangar** (#080a0e night, #dde4ec day): the page behind everything, and the inside of text fields at night.
- **Panel** (#090c10 night, #e4eaf1 day): the sidebar, the phone's top and bottom bars.
- **Plate** (#0d1117 night, #eef2f7 day): cards, dialogs, toasts, rows.
- **Seam** (#1a2a3a night, #b4c2d2 day): the hairline between plates and around cards.
- **Rivet** (#2a3d52 night, #94a6ba day): stronger edges: buttons, chips, dialogs.
- **Field Edge** (#46607a night, #71869d day): text field outlines, the only thing that marks a field, so they hold 3:1.
- **Text Bright / Steady / Quiet** (#f0f4f8, #a9b4c2, #7590ab night; #10161d, #3e4c5c, #44607c day): titles and values, body and controls, labels and hints.

### Hobby and status accents
Hobby colours: Video Games #a577f2, Movies #e66565, TV Shows #5f8df1, Books #d97706, Projects #05a271, Fitness #f25b0c, Art #8183f4, Cooking #0ea194. Status colours: Wishlist #ed539f, Backlog #8691a1, In Progress #4f8ef7, Completed #22c55e, Dropped #f15959.

### Named Rules
**The One Meaning Rule.** An accent colour means one hobby or one status, everywhere. Never use a hobby colour as decoration on a screen about something else.

**The Ink Rule.** Accent text is never written as a raw hex. It goes through `.ink` (or `ink()` inline), which keeps the accent at full strength on the dark theme and mixes it 60% with black on the light one, so every hobby and status colour clears 4.5:1 on both.

## Typography

**Display Font:** Orbitron (sans-serif fallback). Wide, mechanical, uppercase. The hangar's stencil.
**Body Font:** Barlow (system-ui fallback). Narrow-shouldered and legible small; sits beside Orbitron without competing.
**Figure Font:** Share Tech Mono (monospace fallback). Numbers that line up: figures, percentages, counts.

### Hierarchy
- **Display** (900, 24px, 1.15, 0.04em, uppercase; 20px on a phone): page titles only.
- **Entry Title** (900, 28px, 1.15, 0.02em, no uppercase; 22px on a phone): the title on an entry's page.
- **Section** (600, 17px, 1.3): section, card and dialog titles. Sentence case, Barlow.
- **Body** (400, 15px, 1.5): everything read. Prose capped near 48 characters in empty states.
- **Label** (500, 13px, 1.3): field labels, figure labels, hints.
- **Figure** (400, 26px mono, 1.1; 22px on a narrow phone): the numbers in a row of figures.

### Named Rules
**The Stencil Rule.** Orbitron appears on page titles, the entry title and the wordmark. Nowhere else: not on buttons, labels, section titles or inputs.

**The Case Rule.** Headings and labels are sentence case. Buttons are Title Case ("Log Session", "Keep Editing").

## Layout

A fixed 232px sidebar on a laptop; below 768px it becomes a drawer, with a 52px top bar (brand and Search) and a 64px bottom bar (Home, What Next, Add, Log, Menu). Pages sit in a centred column: 1280px wide, 1040px for an entry, 820px for narrow reading pages, with 32px by 40px padding (20px by 16px on a phone). Sections are 40px apart; inside cards, controls step in 12px and 16px. Cover grids fill columns of about 160px. Phone dialogs become sheets from the bottom edge, and a page's sort and filter controls move behind one Filters button with a count.

## Elevation & Depth

Flat by default: plates on a hangar, separated by 1px seams. Nothing on the page casts a shadow. Depth is reserved for things that float above the page: dialogs (a drop shadow on a wrapper, so the chamfer stays crisp) and toasts.

### Shadow Vocabulary
- **Pop** (`0 18px 40px #00000080, 0 2px 8px #00000059` night; `0 18px 40px #10161d2e, 0 2px 8px #10161d1a` day): toasts, the open drawer, the selection bar.
- **Dialog drop** (`drop-shadow(0 18px 36px #00000073)` night; `#10161d33` day): on `.dialog-shadow`, around chamfered dialogs.

## Shapes

Square everywhere (0px radius) except one signature form: the chamfer, two opposite corners (top left, bottom right) cut at 45 degrees, with the cut drawn as a 1.5px line in the edge colour. Primary buttons cut 8px corners on all four sides; cards and covers use 10 to 12px; dialogs 14px. Avatars and status dots are the only circles.

### Named Rules
**The One Shape Rule.** The chamfer is the only decorative shape. No rounded corners, no pills, no side stripes on cards or rows.

## Components

### Buttons
Plain and outlined, one height (40px, 44px on touch). `.btn` is a Rivet outline with Text Bright; hover fills Hover and lightens the edge. `.btn-primary` is the one main action: Signal Violet Fill, chamfered, focus ring inset in white. `.btn-accent` tints with the current hobby. `.btn-ghost` drops the outline. `.btn-danger` is a red outline; `.btn-danger-solid` (Alarm Red Fill) confirms a destructive choice. Disabled is 45% opacity.

### Chips
Filters and choices. 34px (40px on touch), Rivet outline, Text Steady. Pressed takes the accent: a 14% accent tint, accent edge and ink-coloured text, weight 600. Status chips carry their status colour.

### Tabs
Views of one page. Text only, 44px; the current tab is Text Bright, weight 600, with a 2px accent underline.

### Cards and figures
`.card` is a Plate with a Seam edge and 20px padding (16px on a phone). `.figures` is a row of numbers sharing 1px seams: a label above a mono figure, and the whole cell is a link when it filters something.

### Inputs
Barlow, 40px, Hangar fill at night, white by day, a Field Edge outline that turns Focus violet on focus. No radius. Fields that save themselves show "Saving…", "Saved" or "Not saved. Try again" beside them.

### Navigation
Sidebar groups: Add and Log, then Home, Search (key `/`) and What Next, then Hobbies (each in its colour), then History, Lists, Notes and Friends, with profile and Settings at the foot. The current item gets a selected fill and a 3px accent bar on its left edge.

### Dialogs
One component everywhere: a chamfered Plate over a dimmed page on a laptop, a sheet from the bottom on a phone. Escape, the backdrop and the close button close it; Tab stays inside; focus returns to what opened it. A dialog holding unsaved work asks before it closes.

### Cover tile (signature)
The poster grid: a 2:3 chamfered frame with the cover, its edge tinted by the hobby. Rank and rating sit on a dark plate over the art in both themes; progress runs as a 4px bar along the bottom. No artwork shows the title itself instead of a fake cover.

## Do's and Don'ts

### Do:
- **Do** use `.ink` or `ink()` for any text in a hobby or status colour.
- **Do** keep one `.btn-primary` per screen: the one thing that screen is for.
- **Do** build new screens from `ui.css` classes (`.page`, `.page-head`, `.card`, `.chip`, `.tabs`, `.figures`, `.dialog`) before writing inline styles.
- **Do** keep notes one tap away and saving as you type; a review is separate from notes.
- **Do** give both themes real values when adding a colour token.

### Don't:
- **Don't** use Orbitron outside page titles, the entry title and the wordmark.
- **Don't** bring back scanlines, the blueprint grid on working screens, gradients on surfaces, or glows.
- **Don't** round corners or add side stripes; the chamfer is the only shape.
- **Don't** use a hobby colour to decorate a screen that is not about that hobby.
- **Don't** write an accent hex straight into `color:`; it fails contrast on the light theme.
