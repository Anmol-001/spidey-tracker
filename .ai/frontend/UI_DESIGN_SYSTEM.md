# UI Design System & Tokens

CivicPulse uses a light, calm civic look: white surfaces on a soft grey canvas, one teal brand colour, and status colours used only for meaning.

## 1. Color Palette

### Neutrals (Tailwind `slate`)

- `slate-50`: Page canvas (`body`, layout background)
- `white`: Surfaces (cards, navbar, inputs)
- `slate-200`: Borders and dividers; `slate-300` for input borders
- Text: `slate-900` headings, `slate-700` body, `slate-600` secondary, `slate-500` captions, `slate-400` hints and placeholders

### Brand (`brand`, CivicPulse teal, defined in `tailwind.config.ts`)

- `brand-600`: `#147a70` (primary buttons, logo, scan circle; white text passes WCAG AA)
- `brand-700`: `#13625b` (hover, links and accent text)
- `brand-50` / `brand-200`: tinted backgrounds and borders (badges, icon tiles, outline buttons)
- `brand-500`: focus rings

### Meaning

- Status: `amber` open, `sky` in progress / info, `emerald` resolved / healthy, `red` errors, dismissed and critical
- Tints follow the pattern `bg-<colour>-50 text-<colour>-700 border-<colour>-200`
- Map markers use the darker 600 shades so they read on light map tiles

---

## 2. Typography

- **Headings & wordmark**: `Outfit`, sans-serif (`font-heading`)
- **Body & Controls**: `Inter`, sans-serif (`font-sans`)
- **Code & technical values**: `JetBrains Mono`, monospace (`font-mono`), used sparingly

---

## 3. Surfaces

- `.surface-card`: `bg-white border border-slate-200 shadow-sm` (defined in `styles/index.css`)
- `.surface-card-hover`: border turns `brand-300` and the shadow lifts on hover, for clickable cards
- Rounded corners: `rounded-xl` for cards, `rounded-lg` for controls, `rounded-full` for badges

## 4. Language

- Users see "issues" and "reports", not "incidents"; roles show as Resident, Field officer and Admin (`ROLE_LABELS`). The API keeps the generic names (`incidents`, `citizen`, `responder`).
- Write for residents of Indian cities: plain words, Indian place names in examples, dates in the viewer's locale.
