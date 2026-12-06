# DealDrop Frontend: Design Specification

| | |
|---|---|
| **Scope** | Visual design, layout, components, motion and copy for `apps/web` |
| **Companion docs** | `frontend-requirements.md` (what to build), `requirements.md` (full Must scope) |
| **Direction in one line** | A quiet, precise, monochrome interface where the product, the price and the clock are the only things that carry color or weight. |

---

## 1. Design Principles

1. **Product first.** The deal image, price and remaining stock are the content. Chrome stays out of the way.
2. **One accent, used rarely.** Neutral surfaces, near-black ink, a single blue accent for interaction. Color is information, not decoration.
3. **Structure from lines and space, not effects.** 1px borders, consistent spacing and alignment do the work. No shadows for hierarchy, no gradients, no blur.
4. **Urgency through typography and data.** Large tabular countdown, a plain stock bar, direct copy. Never through flashing, confetti or alarm colors everywhere.
5. **Density matches the job.** Customers get generous space. Staff get compact, scannable tables.
6. **Honest states.** Loading, empty, error, pending and expired states are designed as carefully as the happy path. A pending payment never looks like a failure.
7. **Plain language.** Short sentences, sentence case, no exclamation marks, no personality theatrics.

---

## 2. Reference Apps (what to borrow, and what not to)

| App | Borrow | Do not borrow |
|---|---|---|
| **Linear** | Dense, quiet staff UI. Hairline borders, subtle hover states, compact tables, property lists on detail pages, restrained status indicators. | Command-palette dependence, purple branding |
| **Stripe Dashboard** | Trustworthy data tables, tinted status badges, clear money formatting, a visible "test mode" strip, reconciliation-style summaries. | Marketing-style gradient headers |
| **Vercel** | Monochrome palette, ink-colored primary button, confident type, generous whitespace on customer-like pages. | Dark-only bias |
| **Shopify Polaris (admin)** | Resource-list patterns, form layout, destructive action patterns, banner usage. | Heavy green branding |
| **Dice (events app)** | Calm, typographic countdowns and availability messaging for time-limited inventory. | Full-bleed image overlays |
| **Nike SNKRS / drop-style storefronts** | Product-first imagery, large type for price and time, clear sold-out treatment. | Dark hero overlays, aggressive motion |
| **GOV.UK Design System** | Error messaging patterns: summary plus per-field message, plain wording. | Visual style |

Use these as pattern references only. The result must look like one coherent product, not a collage.

---

## 3. Anti-Slop Rules (hard constraints)

These are checked in review. Any violation is a defect.

| Rule | Detail |
|---|---|
| No emojis | Not in UI, toasts, empty states, buttons, headings, seed copy, README screenshots. |
| No gradients | Not on backgrounds, buttons, text, borders, charts, skeletons or image overlays. Solid colors only. |
| No glassmorphism or blur | No `backdrop-filter`, no frosted panels. |
| No glow, no colored shadows | Shadows only on floating layers (menus, dialogs), neutral and subtle. |
| No decorative icons | Icons appear only where they aid recognition or action (section 7). Never in a circle, never as a card header ornament, never in empty states or section titles. |
| No stock illustrations or mascots | No blobs, abstract shapes, robots, 3D renders. |
| No default purple/indigo/teal "AI" palette | Palette in section 4 only. |
| No oversized radii | Maximum 12px. No pill buttons. Pills only for small badges. |
| No bounce, wiggle, shake, confetti | Motion is functional (section 9). |
| No uppercase letter-spaced micro-labels everywhere | Sentence case labels. All-caps allowed only for tiny table column headers if needed, at most one style. |
| No three-up feature cards | This is an app, not a landing page. |
| No center-aligned page layouts | Left-aligned content. Center only for empty and auth states. |
| No fake social proof | No "1,234 people viewing", no fake urgency. Only real server data. |
| No filler copy | Every sentence earns its place. |

---

## 4. Color System

One neutral scale, one accent, four semantic colors used only for status and feedback. All colors are CSS variables so light and dark themes swap values only.

### 4.1 Tokens (light)

| Token | Hex | Use |
|---|---|---|
| `--bg` | `#FAFAF8` | App background |
| `--surface` | `#FFFFFF` | Cards, tables, inputs, dialogs |
| `--surface-subtle` | `#F3F3F0` | Table header, hover, code blocks, skeleton base |
| `--surface-inset` | `#ECECE8` | Pressed state, progress track |
| `--border` | `#E3E3DE` | Default 1px borders |
| `--border-strong` | `#CFCFC8` | Input borders, hover borders |
| `--text` | `#171715` | Primary text, primary button background |
| `--text-muted` | `#5E5E57` | Secondary text |
| `--text-subtle` | `#8B8B83` | Placeholders, meta, disabled text |
| `--ink` | `#171715` | Primary button fill |
| `--ink-contrast` | `#FFFFFF` | Text on ink |
| `--accent` | `#1F4FD8` | Links, focus ring, selected states, discount text |
| `--accent-subtle` | `#E9EEFC` | Selected row, info badge background |
| `--success` | `#1B7A48` | Live, confirmed, balanced |
| `--success-subtle` | `#E5F2EA` | Success badge background |
| `--warning` | `#9A5B00` | Held, low stock, pending |
| `--warning-subtle` | `#FBF0DC` | Warning badge background |
| `--danger` | `#B93A24` | Sold out, expired, errors, destructive |
| `--danger-subtle` | `#FAE9E5` | Danger badge background |

### 4.2 Tokens (dark)

| Token | Hex |
|---|---|
| `--bg` | `#0F0F0E` |
| `--surface` | `#171716` |
| `--surface-subtle` | `#1F1F1D` |
| `--surface-inset` | `#292926` |
| `--border` | `#2B2B28` |
| `--border-strong` | `#3C3C38` |
| `--text` | `#F3F3EF` |
| `--text-muted` | `#A6A69E` |
| `--text-subtle` | `#7A7A73` |
| `--ink` | `#F3F3EF` |
| `--ink-contrast` | `#171715` |
| `--accent` | `#7C9BF2` |
| `--accent-subtle` | `#1B2440` |
| `--success` | `#4DB57F` |
| `--success-subtle` | `#16291F` |
| `--warning` | `#E0A24B` |
| `--warning-subtle` | `#2E2412` |
| `--danger` | `#E8705A` |
| `--danger-subtle` | `#341B16` |

### 4.3 Usage rules

- Backgrounds are neutral. Large areas are never colored.
- The primary button is **ink** (near-black in light, near-white in dark), not the accent. The accent is for links, focus, selection and the discount figure.
- Semantic colors appear as text color plus a subtle tinted background in badges and inline alerts. Never as large filled blocks.
- Contrast: body text meets WCAG AA (4.5:1) on every surface in both themes; large text and UI boundaries meet 3:1.

---

## 5. Typography

| Item | Choice |
|---|---|
| Sans | **Inter** (variable), self-hosted via `@fontsource-variable/inter` to avoid layout shift. Fallback: system UI stack. |
| Mono | **JetBrains Mono** or **Geist Mono**, used for IDs, card numbers, ledger numerals only |
| Numerals | `font-variant-numeric: tabular-nums` on all prices, countdowns, stock counts, table numbers |
| Rendering | `-webkit-font-smoothing: antialiased`; no text shadows |

### 5.1 Scale

| Role | Size / line height | Weight | Letter spacing |
|---|---|---|---|
| Countdown (hero) | 56 / 60 | 600 | -0.02em |
| Display (page title, customer) | 32 / 38 | 600 | -0.015em |
| Title (page title, staff) | 24 / 30 | 600 | -0.01em |
| Heading | 18 / 26 | 600 | -0.005em |
| Body large | 16 / 24 | 400 | 0 |
| Body | 14 / 22 | 400 | 0 |
| Label / table text | 13 / 20 | 500 | 0 |
| Caption / meta | 12 / 16 | 400 | 0 |
| Price (large) | 28 / 32 | 600 | -0.01em |

Rules: two weights in most views (400 and 600), 500 for labels. Sentence case everywhere. Line length for body text is capped at 68 characters. No italics for emphasis.

---

## 6. Layout, Spacing and Shape

### 6.1 Spacing scale (px)

`2, 4, 8, 12, 16, 20, 24, 32, 40, 56, 80`. Use the scale only; no arbitrary values.

### 6.2 Shape

| Element | Radius | Border | Elevation |
|---|---|---|---|
| Button, input, select | 6 | 1px | none |
| Card, table container | 8 | 1px `--border` | none |
| Dialog, popover, menu | 10 | 1px `--border` | one neutral shadow: `0 8px 24px rgb(0 0 0 / 0.08)` (light), `0 8px 24px rgb(0 0 0 / 0.5)` (dark) |
| Badge | 4 (not pill) | none | none |
| Image | 8 | 1px `--border` | none |

### 6.3 Grids and containers

| Area | Layout |
|---|---|
| Customer | Top bar 56px, content max-width 1120px, 12-column grid, 24px gutters (16px on mobile) |
| Auth | Single column, max-width 380px, left-aligned form on a plain page, vertically offset slightly above center |
| Staff | Left sidebar 232px (drawer under 1024px), content max-width 1280px, page padding 24px |
| Checkout | Two columns 7/5 on desktop, single column on mobile with the payment panel first |

### 6.4 Page structure

Every page: title (Display or Title), one line of supporting text if needed, primary action aligned right of the title on desktop, then content. No hero banners, no decorative backgrounds.

---

## 7. Iconography

- **Set:** Lucide (outline), 16px default, 1.5px stroke, color inherits text color.
- **Allowed:** sidebar and top navigation items, row action menu trigger, dialog close, show/hide password, sort direction, external link, copy, theme toggle, input affordances such as search, and toast dismiss.
- **Not allowed:** icons in card headers, section titles, empty states, badges (use a 6px dot only where noted), page titles, table cells other than actions, buttons that already have clear text.
- **Buttons:** text-only by default. An icon is added only when it removes ambiguity (for example a trailing arrow on "Continue to payment" is not needed; text suffices).
- **Never:** icons inside colored circles or squares, duplicated icon-plus-label pairs everywhere, animated icons.

---

## 8. Components

### 8.1 Buttons

| Variant | Style | Use |
|---|---|---|
| Primary | `--ink` fill, `--ink-contrast` text | One per view or section (Reserve, Pay, Save) |
| Secondary | `--surface`, 1px `--border-strong`, `--text` | Common alternative actions |
| Ghost | transparent, `--text-muted`, hover `--surface-subtle` | Tertiary, toolbar |
| Danger | `--surface`, 1px `--danger`, `--danger` text; in confirm dialogs filled `--danger` with white text | Cancel hold, delete, deactivate |
| Link | `--accent` text, underline on hover | Inline navigation |

Sizes: 32 (dense/staff), 36 (default), 40 (customer primary). Horizontal padding 14px. Focus ring: 2px `--accent`, 2px offset. Disabled: 45% opacity, `cursor: not-allowed`. Loading: text stays, a 14px spinner (plain rotating arc, no gradient) replaces the leading position, button width does not change.

### 8.2 Inputs

Height 36px (40px on checkout and auth). 1px `--border-strong`, radius 6, `--surface` fill. Hover darkens border slightly. Focus: border `--accent` plus 2px focus ring in `--accent` at 25% opacity. Label above, 13px 500. Helper text below, 12px `--text-muted`. Error: border `--danger`, message 12px `--danger` below, linked with `aria-describedby`. Placeholder `--text-subtle`.

Card number input: mono font, 18px, groups of four, large and calm. Money inputs show the currency code as a quiet suffix.

### 8.3 Badges and status

Compact, 22px high, 4px radius, 12px text weight 500, tinted background plus matching text. A 6px solid dot precedes the text only for **Live** and **Pending** (Live dot is static; Pending dot pulses its opacity slowly, 1.6s).

| Entity / status | Style |
|---|---|
| Deal `DRAFT` | `--surface-inset` bg, `--text-muted` |
| Deal `SCHEDULED` | `--accent-subtle`, `--accent` |
| Deal `LIVE` | `--success-subtle`, `--success`, dot |
| Deal `SOLD_OUT` | `--danger-subtle`, `--danger` |
| Deal `ENDED` | `--surface-inset`, `--text-subtle` |
| Reservation `HELD` | `--warning-subtle`, `--warning` |
| Reservation `PAYMENT_PENDING` | `--accent-subtle`, `--accent`, pulsing dot |
| Reservation `CONFIRMED` | `--success-subtle`, `--success` |
| Reservation `CANCELLED` | `--surface-inset`, `--text-muted` |
| Reservation `EXPIRED` | `--danger-subtle`, `--danger` |
| Role `ADMIN` / `DEAL_MANAGER` / `CUSTOMER` | all `--surface-inset` with `--text`; role is not a color-coded concept |
| Deactivated user | `--danger-subtle`, `--danger` |

Labels use readable text: "Live", "Sold out", "Payment pending", "Held", "Confirmed". Never show raw enum strings.

### 8.4 Countdown

The signature element of the product.

- Format `HH:MM:SS` (or `D days HH:MM:SS` over 24 hours), tabular numerals, colons in `--text-subtle`.
- Hero size (56px) on deal detail and checkout; Title size on cards and rows; inline size in tables.
- A small caption below in 12px: "until it goes live", "left to pay", "until the deal ends".
- State colors: normal `--text`; under 2 minutes for a hold `--warning`; under 30 seconds `--danger`. Color change only, no blinking, no shake.
- At zero: shows "Finalizing..." in `--text-muted` until the server confirms the new state (see frontend requirements FE-TIME-4/5).
- Screen readers get a text equivalent and periodic (not per-second) announcements.

### 8.5 Stock bar

4px high track `--surface-inset`, fill is a **solid** color: `--text` when healthy (above 30 percent), `--warning` from 30 to 10 percent, `--danger` below 10 percent. Radius 2. Label above or beside: "12 of 50 left" with tabular numerals. Width transitions at 300ms ease-out. No stripes, no animated shine.

### 8.6 Cards

Plain `--surface`, 1px `--border`, radius 8. Hover on interactive cards: border becomes `--border-strong` (no lift, no scale, no shadow). Padding 16 or 20.

**Deal card anatomy (customer):**

```
+------------------------------------------+
| [ image, 4:3, 1px border, radius 8     ] |
|                                          |
| Live                          12 of 50 left
| Sony WH-1000XM5 Headphones               |
| $249.00   $399.00   -38%                 |
| ---------------------------------- bar   |
| Limit 1 per customer                     |
+------------------------------------------+
```

The badge sits in the text area, not on top of the image. The discount figure uses `--accent` text. Original price is `--text-subtle` with strike-through. Scheduled cards replace the stock line with the go-live countdown. Sold-out cards reduce image opacity to 55% and replace the stock line with "Sold out".

### 8.7 Tables (staff)

Container card with 1px border. Header row `--surface-subtle`, 12px 500 `--text-muted`, sticky. Rows 44px, 1px bottom border `--border`, hover `--surface-subtle`, selected `--accent-subtle`. Numerals right-aligned and tabular. First column carries the primary label (title) with 13px 500 text and secondary meta in 12px muted beneath. Row actions collapse into a single "..." menu except one primary inline action. Empty state: left-aligned text block inside the table container with one sentence and one action, no illustration. Loading: skeleton rows with a static `--surface-subtle` fill and a slow opacity pulse (not a moving gradient shimmer).

### 8.8 Dialogs, menus, toasts

- **Dialog:** max-width 440px (confirm) or 560px (forms), radius 10, 24px padding, title 18px 600, plain description in `--text-muted`, buttons right-aligned with the primary action last. Backdrop `rgb(0 0 0 / 0.4)` without blur.
- **Confirm for destructive actions:** the dialog states the consequence in one sentence ("Ending this deal releases all held units.") and the confirm button is labeled with the verb ("End deal", "Deactivate user"), never "OK".
- **Menu / popover:** radius 8, 1px border, the neutral shadow, 32px items.
- **Toast:** bottom-right on desktop, bottom full-width on mobile, 360px max, `--surface`, 1px border, 12px padding, 3px left border in the semantic color, plain text, no icon, dismiss with a small close control, auto-dismiss 5s (errors persist until dismissed).
- **Inline alert (banner):** `--*-subtle` background, 1px border in the semantic color at low opacity, text in `--text`, no icon, optional action link.

### 8.9 Tabs and filters

Underline tabs: 2px `--text` underline for the active tab, `--text-muted` for inactive, 40px height. Filter chips are rectangular 6px radius, `--surface` with border; selected chips use `--ink` fill with `--ink-contrast` text. No pill shapes.

### 8.10 Lifecycle stepper (staff deal detail)

Horizontal text steps: Draft, Scheduled, Live, Sold out, Ended. Past steps in `--text-muted`, the current step in `--text` with a 2px ink underline and 600 weight, future steps in `--text-subtle`. Thin 1px connector lines. No numbered circles.

### 8.11 Timeline (reservation history)

Vertical 1px line in `--border`, a 6px dot per event, text "Held", "Payment pending", "Confirmed" with the timestamp in `--text-subtle` and actor ("You", "System"). No icons.

### 8.12 Key-value property list (staff detail pages)

Two columns: label in 13px `--text-muted` (fixed 160px) and value in 14px `--text`. 1px separators between groups. This is the main detail pattern, in the Linear style.

### 8.13 Test-card helper (dev/demo only)

A collapsible "Test cards" block under the payment form, 1px dashed `--border-strong`, `--surface-subtle` background, a small "Demo only" text label. A compact table of four cards, number in mono, outcome in text, a "Use" ghost button that fills the field. This mirrors Stripe's test-mode convention and visibly separates it from the real UI.

---

## 9. Motion

| Item | Spec |
|---|---|
| Duration | 120ms (hover, focus), 180ms (menus, dialogs), 300ms (stock bar width) |
| Easing | `cubic-bezier(0.2, 0, 0, 1)` (ease-out); no spring, no bounce |
| Page transitions | None. Content swaps instantly with skeletons for slow loads |
| Dialog | Fade plus 4px upward translate, 180ms |
| Skeleton | Static fill with 1.4s opacity pulse between 100% and 60% |
| Countdown | No animation; digits change in place |
| Reduced motion | `prefers-reduced-motion: reduce` disables the pulses and translations |
| Forbidden | Confetti, shaking on errors, animated checkmarks, parallax, hover lift, scale on hover |

---

## 10. Screen Designs

### 10.1 Auth (login, register)

Plain page, `--bg`. Left-aligned column 380px wide, wordmark "DealDrop" (Inter 600, 20px) above a Title heading ("Sign in"). Fields stacked, full-width ink primary button, one line link to switch screens. No illustration, no side panel. Demo account helper as a small dashed block beneath the form ("Demo accounts"), same pattern as the test-card helper.

### 10.2 Customer deal list

```
DealDrop        Deals    My reservations            Name  v
----------------------------------------------------------------
Deals
Limited-stock offers. Prices and stock update live.

[ All ] [ Live ] [ Upcoming ] [ Sold out ] [ Ended ]

+---------+  +---------+  +---------+
| card    |  | card    |  | card    |
+---------+  +---------+  +---------+
```

Top bar: wordmark left, two text nav links, user menu right (name, role in muted text, theme toggle, sign out). Grid: 3 columns on desktop, 2 on tablet, 1 on mobile. Live deals first.

### 10.3 Customer deal detail

Two columns on desktop (7/5). Left: large image (4:3), title (Display), description in Body large. Right: sticky panel (card) containing the status badge, price block (28px price, struck original, accent discount), the countdown (go-live or end) in Title size, stock bar with label, a definition list (per-customer limit, hold time), the quantity stepper (square 36px buttons, number in the middle), line total, and the full-width ink "Reserve" button. Beneath the button, one line in muted text: "You will have 10 minutes to pay after reserving." Disabled reasons appear as a one-line banner above the button, never as a disabled button without explanation.

### 10.4 Checkout

```
Left (7)                              Right (5, sticky)
-----------------------------         -----------------------------
Order summary                          Time left to pay
 [img] Sony WH-1000XM5                 04:32            (hero size)
 Quantity 1   Unit $249.00             left to pay
 Total        $249.00
                                       Card number
 Hold details                          [ 4242 4242 4242 4242 ]
 Held until 10:10 PM                   [ Pay $249.00 ]
                                       [ Cancel reservation ]  (ghost)
                                       Test cards (collapsible)
```

On mobile the right column renders first. Result states replace the right panel content in place:

- **Processing:** a plain 20px spinner arc, heading "Confirming your payment", one sentence "This can take up to a minute. Do not pay again or close this page.", the hold countdown remains visible but muted. After 60 seconds an additional line: "Still confirming with the payment provider."
- **Declined / invalid card:** inline danger banner above the field, field keeps its value, button re-enabled. Banner text from the message map.
- **Success:** heading "Order confirmed", the order summary, a key-value list (order reference in mono, quantity, total, time), two actions: "View my reservations" (primary) and "Back to deals" (secondary). No illustration, no check animation, no confetti.
- **Expired:** heading "Your hold expired", one sentence that the units were released, primary action "Back to the deal".

### 10.5 My reservations

A list of full-width rows inside one bordered container, not a grid. Each row: small image (56px, radius 6), title and "Quantity 1, Total $249.00" beneath, status badge, the hold countdown if `HELD`, primary row action (Pay) and a ghost "Cancel". Expandable "History" reveals the vertical timeline. Tabs above the list for filters.

### 10.6 Staff shell and deal list

Sidebar: wordmark, nav items (Deals, Reservations, Users for admin) with 16px icons, user block pinned at the bottom (name, role, sign out). Active nav item: `--surface-subtle` background with `--text` 500. Page header: Title and "New deal" ink button. Under it: tab filters, a search field, and a "My deals" toggle. Then the table (8.7). On small screens the sidebar becomes a drawer.

### 10.7 Staff deal detail

Header row: title, status badge, then the available actions as buttons (only valid ones, per the role/status matrix). Below it the lifecycle stepper. Then a two-column area: left the key-value properties (prices, stock, limits, schedule with live countdown), right a small stat block (available, held, confirmed) in plain numerals with muted labels. Beneath: "Recent reservations" table and a link "View ledger".

### 10.8 Deal form

Single column, max-width 640px, sections separated by 1px lines with Heading titles ("Basics", "Pricing", "Inventory"). Live preview of the discount percent as plain text beside the price fields. Image URL field with a 120px preview. Footer bar with "Save draft" (ink) and "Cancel" (ghost). No stepper wizard.

### 10.9 Ledger and reconciliation

Top: reconciliation card with four figures in a row (Initial, Current, Net change, Expected) as large tabular numerals with 12px muted labels, and a result line: "Balanced" in `--success` text with a tinted badge, or "Does not balance, difference of N" in `--danger`. Under it a compact breakdown table by entry type. Then the ledger table with mono numerals; deltas colored `--success` for positive, `--danger` for negative, `--text-subtle` for zero; type chips use the neutral inset badge (types are not color-coded to avoid a rainbow).

### 10.10 Admin users

Table (8.7) with a "New staff user" ink button. Role is shown as a neutral badge and edited through an inline select. Deactivate opens a confirm dialog stating that the user is signed out immediately. The admin's own row shows controls disabled with a tooltip explaining why.

### 10.11 Error, 403, 404

Left-aligned plain text pages: Title ("You don't have access to this page"), one sentence, one link. No illustrations.

---

## 11. Content and Microcopy

| Rule | Example |
|---|---|
| Sentence case, no exclamation marks | "Order confirmed" not "Success!!" |
| State what happened, then what to do | "Your hold expired. The units were released. Back to the deal." |
| Verbs on buttons | "Reserve 1 unit", "Pay $249.00", "End deal" |
| Numbers with units | "10 minutes", "12 of 50 left" |
| No apologies theatre | "We couldn't load deals. Try again." not "Oops! Something went wrong" |
| Neutral tone for failures | Payment declined is stated plainly, with the next step |
| No marketing hype | No "Hurry!", no "Don't miss out" |

Empty states: "No deals right now. New deals appear here when they are scheduled." and similar, one sentence plus one action when relevant.

---

## 12. Theming and Implementation Notes

- Tokens live in `styles/tokens.css` under `:root` and `[data-theme="dark"]`; Tailwind config maps semantic names (`bg-surface`, `text-muted`, `border-default`, `accent`) to the variables. No raw hex values in components.
- Theme toggle stores choice in `localStorage`; default follows `prefers-color-scheme`. Set `data-theme` before first paint to avoid a flash.
- Fonts self-hosted; use `font-display: swap`; preload the primary weight.
- Component library: shadcn/ui primitives restyled to these tokens (override default radii and shadows; remove any default gradient or icon decorations).
- A single `<Badge status>` and `<Countdown>` component own their styles; screens never restyle them.
- Images: `loading="lazy"`, fixed aspect ratio box to prevent layout shift, neutral `--surface-subtle` placeholder with the text "No image" on failure.

```css
:root {
  --bg: #FAFAF8;
  --surface: #FFFFFF;
  --surface-subtle: #F3F3F0;
  --surface-inset: #ECECE8;
  --border: #E3E3DE;
  --border-strong: #CFCFC8;
  --text: #171715;
  --text-muted: #5E5E57;
  --text-subtle: #8B8B83;
  --ink: #171715;
  --ink-contrast: #FFFFFF;
  --accent: #1F4FD8;
  --accent-subtle: #E9EEFC;
  --success: #1B7A48;
  --success-subtle: #E5F2EA;
  --warning: #9A5B00;
  --warning-subtle: #FBF0DC;
  --danger: #B93A24;
  --danger-subtle: #FAE9E5;
  --radius-sm: 4px;
  --radius-md: 6px;
  --radius-lg: 8px;
  --radius-xl: 10px;
}
[data-theme="dark"] {
  --bg: #0F0F0E;
  --surface: #171716;
  --surface-subtle: #1F1F1D;
  --surface-inset: #292926;
  --border: #2B2B28;
  --border-strong: #3C3C38;
  --text: #F3F3EF;
  --text-muted: #A6A69E;
  --text-subtle: #7A7A73;
  --ink: #F3F3EF;
  --ink-contrast: #171715;
  --accent: #7C9BF2;
  --accent-subtle: #1B2440;
  --success: #4DB57F;
  --success-subtle: #16291F;
  --warning: #E0A24B;
  --warning-subtle: #2E2412;
  --danger: #E8705A;
  --danger-subtle: #341B16;
}
```

---

## 13. Responsive Behavior

| Breakpoint | Behavior |
|---|---|
| < 640 | Single column, 16px gutters, top bar collapses to wordmark plus a menu button, deal grid 1 column, checkout stacks with payment first, tables become stacked rows (label/value pairs) |
| 640 to 1023 | Deal grid 2 columns, staff sidebar becomes a drawer, tables scroll horizontally inside their container |
| 1024 and up | Full layouts as specified |
| Touch targets | Minimum 40x40px on mobile for buttons, steppers and row actions |

---

## 14. Accessibility (design level)

- Visible focus ring on every interactive element (2px accent, 2px offset), never removed.
- Minimum text size 12px, body 14px.
- Status uses text plus color, never color alone.
- Error messages tied to fields and summarized at the top of long forms.
- Countdown announcements are periodic, not per-second.
- Dialogs trap focus and return it on close.
- Respect `prefers-reduced-motion` and `prefers-color-scheme`.

---

## 15. Design QA Checklist

Run before every demo and before submission.

- [ ] No emojis anywhere in UI, copy, seeds or screenshots.
- [ ] No gradients, blur, glow, colored shadows or image overlays (search the CSS for `gradient`, `backdrop-filter`, `box-shadow` outside menus and dialogs).
- [ ] Only the tokens in section 4 are used; no raw hex in components.
- [ ] Exactly one primary (ink) button per section.
- [ ] Icons only in the allowed places (section 7).
- [ ] All numerals tabular; prices and countdowns do not jitter.
- [ ] Every status badge uses readable text, not enum strings.
- [ ] Each data screen has designed loading, empty and error states.
- [ ] Pending payment looks neutral and informative, never like a failure.
- [ ] Light and dark themes both pass contrast checks.
- [ ] Layout verified at 360, 768 and 1280 px.
- [ ] Copy follows section 11: sentence case, no exclamation marks, no hype.
- [ ] Hover states change border or background only; nothing lifts or scales.
