# UI Design System & Tokens

CivicPulse is modern and minimal: one white plane, structure from whitespace and hairlines, one teal brand colour, and type borrowed from Indian street signage. Tokens live in `client/tailwind.config.ts`; shared component classes in `client/src/styles/index.css`.

## 1. Principles

1. **The kerb.** Every issue walks three painted segments: Open, In progress, Resolved. The kerb is the one recurring signature: small beside each list row (`KerbMark`), large with dates on the issue page (`IncidentKerb`), as the key of the whole service on the landing page (`KerbStages mode="legend"`), as the status split on the dashboard, and in the map's markers. It always sits beside the status in words; colour never carries it alone.
2. **Signage type names things.** Anek's condensed width is for anything that names a place, a problem or a page (titles, section headings, the wordmark). Everything people read runs at normal width.
3. **Yellow waits, teal works.** Kerb yellow means an issue is waiting for the ward; teal means the ward is on it, or marks something you can do. Neither is used as decoration.
4. **Quiet until it matters.** The service status shows as a banner only when something is wrong; verification shows only when it says something (verified, dismissed); empty screens say what to do next.
5. **One moment of motion.** The landing page paints its kerb in, once. Elsewhere motion only answers an action (menus open, a toast rises, a kerb segment changes colour). `prefers-reduced-motion` turns it off.

## 2. Colour

| Token          | Hex                   | Use                                                                |
| -------------- | --------------------- | ------------------------------------------------------------------ |
| `white`        | `#ffffff`             | The page and every surface                                         |
| `ink`          | `#17302c`             | Text and headings (13.9:1 on white)                                |
| `ink-muted`    | `#52635f`             | Secondary text (6.3:1)                                             |
| `ink-faint`    | `#687874`             | Meta, hints, placeholders (4.6:1, still AA)                        |
| `line`         | `#e2e8e6`             | Hairlines between regions                                          |
| `line-strong`  | `#869792`             | Borders of form controls (3:1, WCAG 1.4.11)                        |
| `mist`         | `#f2f6f5`             | Hover wash, the staff actions panel, icon tiles                    |
| `brand-600`    | `#147a70`             | Primary buttons, links, focus ring, resolved                       |
| `brand-700`    | `#0f5f57`             | Hover, link text                                                   |
| `brand-400`    | `#5db4a9`             | In progress (kerb segments, map ring)                              |
| `brand-100/50` | `#ddf0ec` / `#effaf8` | Selected and active tints                                          |
| `kerb`         | `#f5b700`             | Open: waiting for the ward. A fill with ink text on it, never text |
| `brick`        | `#b3261e` / `#fbeeed` | Errors, destructive actions, critical severity                     |

Status, in one place (`STATUS_STYLES` in `features/incidents/components/IncidentBadges.tsx`):

- **Open**: kerb yellow plate, ink text; map marker solid yellow with an ink ring.
- **In progress**: `brand-100` plate, `brand-800` text; map marker a hollow teal ring.
- **Resolved**: solid teal plate with a check, white text; map marker solid teal.
- Map clusters are ink circles with a white count (they mix statuses).

Dashboard charts follow the dataviz rules: one teal for single series, an ordinal teal ramp for severity (`#78c2b8`, `#3f9b90`, `#1c776d`, `#0e4f49`, validated), the status colours for the status split, values at the bar tips, a table view for the daily chart, and tooltips on hover and keyboard focus.

## 3. Typography

- **Family**: Anek Latin (Ek Type), self-hosted from `@fontsource-variable/anek-latin` with its width axis. Anek Devanagari (`@fontsource-variable/anek-devanagari`) is the per-glyph fallback, so Marathi or Hindi that residents type renders in the same voice; each subset downloads only when a page uses it. No external font requests.
- **Display**: `.heading-display` = condensed (`font-stretch: 75%`), semibold, slightly tight. Width utilities: `stretch-condensed`, `stretch-semicondensed`, `stretch-normal`.
- **Scale** (px): 12, 14, 16, 18, 21, 24, 36, 48, 60, 72 (`text-xs` … `text-6xl`). Body is 16; controls 15; meta 13–14. Page titles are `text-3xl sm:text-4xl`; the landing headline goes to 84.
- **Figures**: proportional for standalone numbers; `tabular-nums` only where numbers line up (tables, coordinates).
- Sentence case everywhere; no all-caps labels; no monospace except code.

## 4. Layout & surfaces

- Content widths: `max-w-page` (72rem) for lists, dashboards and the landing page; `max-w-reading` (45rem) for forms and reading. Everything is left-aligned.
- No cards. Regions are separated by space and `border-line` hairlines; lists are rows with hairlines.
- Radius by role: 2px kerb segments, 4px plates (`rounded`), 6px controls and buttons (`rounded-md`), 8px panels and photos (`rounded-lg`), 12px maps (`rounded-xl`).
- Shadows only on floating layers: the account menu, toasts, map popups.
- Focus: `:focus-visible` shows a 2px teal ring with a 2px offset; pointer focus shows nothing.

## 5. Components

- `Button` / `buttonClass`: `primary` (one per screen), `secondary`, `outline` (actions on the ward's work: "Me too", after photos, "Use my location"), `ghost`, `danger`. Sizes `sm` 32px, `md` 40px, `lg` 48px. Buttons default to `type="button"`.
- Fields: `Input`, `Select`, `Textarea` share `FieldFrame` (label, optional `hint`, error wired to `aria-describedby`).
- `InlineSelect`: compact select with its label inside, for filters, sort and distance; `active` tints it when it narrows the results.
- `SegmentedControl`: List / Map.
- `PageHeader`, `EmptyState`, `Alert` (`error`, `info`, `success`), `Badge` (small plates for roles), `StatusIndicator` (dot + word), `Pagination`, `Spinner`.
- Incidents: `StatusPlate`, `KerbMark`, `StatusMark`, `SeverityMeter` (rising bars; critical turns red), `VerificationNote`, `KerbStages` / `IncidentKerb`, `MapLegend`.

## 6. Language

- Users see "issues" and "reports", not "incidents"; roles show as Resident, Field officer and Admin (`ROLE_LABELS`). The API keeps the generic names (`incidents`, `citizen`, `responder`).
- An action keeps its name through the flow: "Start work" → "Work started", "Mark resolved" → "Resolved", "Me too" → "You backed this".
- Write for residents of Indian cities: plain words, Indian place names in examples, dates in Indian English (`en-IN`), relative times in lists.
