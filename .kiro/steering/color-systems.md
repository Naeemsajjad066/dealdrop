# UI Color System: Gypsum / Prussian / Traffic Orange

Source of truth for every color in the app. Follow it on every page and component.
Do not introduce any color that is not defined here.

## 1. The 60-30-10 rule

| Share | Role | Family | Base |
|-------|------|--------|------|
| 60% | Canvas: page backgrounds, cards, inputs, whitespace | Gypsum White | `#ECE8E0` |
| 30% | Structure and ink: navbar, sidebar, footer, hero bands, headings, body text, secondary buttons, table headers | Prussian Velvet | `#213A5C` |
| 10% | Action and attention: primary CTA, active state, focus ring, key number, one highlight per view | Traffic Orange | `#FF5F00` |

Think of it as: **gypsum is the room, navy is the furniture and writing, orange is the one lamp that's switched on.**

## 2. Tokens (CSS variables, put in the global stylesheet)

```css
:root {
  /* ---- 60% Gypsum (canvas) ---- */
  --bg:            #ECE8E0;  /* page background */
  --bg-sunken:     #E2DDD3;  /* wells, table header on light, code blocks */
  --surface:       #F5F2EC;  /* cards, panels, dropdowns, modals */
  --surface-raise: #FFFFFF;  /* inputs, popovers, highest elevation */
  --divider:       #D6D0C4;  /* decorative hairlines, card borders */
  --border-input:  #6B7686;  /* form control borders (3:1+ against bg) */

  /* ---- 30% Prussian (structure + ink) ---- */
  --navy-900: #0F1B2D;  /* strongest ink, text on orange */
  --navy-800: #162840;  /* deep sections, footer, dark cards */
  --navy-700: #213A5C;  /* BRAND NAVY: navbar, sidebar, headings, secondary btn */
  --navy-600: #2C4A73;  /* hover on navy surfaces, selected row on navy */
  --ink-body:  #3F4F66; /* body paragraphs on gypsum */
  --ink-muted: #556277; /* captions, helper text, placeholders */
  --navy-300:  #9FB3CC; /* muted text ON navy surfaces */
  --navy-100:  #DCE3EC; /* navy tint fill for neutral chips, hover on light rows */

  /* ---- 10% Orange (accent) ---- */
  --accent:         #FF5F00;  /* primary CTA fill, focus ring, active indicator */
  --accent-hover:   #E65500;
  --accent-press:   #CC4C00;
  --accent-ink:     #AD3F00;  /* orange TEXT/links/icons on light backgrounds */
  --accent-on-dark: #FF7A2E;  /* orange text/icons on navy backgrounds */
  --accent-tint:    #FFE9DB;  /* soft badge / highlight background */
  --on-accent:      #0F1B2D;  /* text on orange fill, never white */

  /* ---- Semantic (kept muted so orange stays the loudest color) ---- */
  --success: #1F7A4D;  /* use on --surface / white only */
  --warning: #8A5A00;
  --danger:  #B3261E;
  --info:    #213A5C;  /* reuse brand navy, no extra blue */

  --focus-ring: 0 0 0 3px rgba(255, 95, 0, .45);
}
```

### Tailwind mapping (v3 `tailwind.config`; for v4 use the same names in `@theme`)

```js
colors: {
  bg: 'var(--bg)', sunken: 'var(--bg-sunken)', surface: 'var(--surface)',
  raise: 'var(--surface-raise)', divider: 'var(--divider)',
  navy: { 900:'var(--navy-900)', 800:'var(--navy-800)', 700:'var(--navy-700)',
          600:'var(--navy-600)', 300:'var(--navy-300)', 100:'var(--navy-100)' },
  ink: { body:'var(--ink-body)', muted:'var(--ink-muted)' },
  accent: { DEFAULT:'var(--accent)', hover:'var(--accent-hover)', press:'var(--accent-press)',
            ink:'var(--accent-ink)', dark:'var(--accent-on-dark)', tint:'var(--accent-tint)' },
}
```

## 3. Contrast (WCAG, measured)

AA needs 4.5:1 for normal text, 3:1 for large text (24px, or 18.66px bold) and UI boundaries.

| Pair | Ratio | Verdict |
|------|-------|---------|
| Navy 700 on Gypsum | 9.42 | Pass (headings) |
| Navy 900 on Gypsum | 14.14 | Pass |
| Ink body on Gypsum | 6.82 | Pass |
| Ink muted on Gypsum | 5.06 | Pass |
| Gypsum on Navy 700 | 9.42 | Pass (text on navbar/footer) |
| Navy 300 on Navy 800 | 6.94 | Pass (muted text on dark) |
| Navy 900 on Orange | 5.67 | Pass (button label) |
| Accent ink on Gypsum | 4.93 | Pass (orange links on light) |
| Accent ink on Surface | 5.39 | Pass |
| Accent on-dark on Navy 800 | 5.72 | Pass |
| Orange on Navy 800 | 4.88 | Pass |
| **Orange on Gypsum** | **2.49** | **FAIL for text. Never use for text or thin icons on light** |
| **White on Orange** | **3.05** | **FAIL for normal text. Do not use** |
| Border input on Gypsum | 3.77 | Pass (3:1 UI) |

Consequences:
- Orange fill buttons carry **navy-900 text**, not white.
- Orange on a light background is only allowed as a large fill, a bar, a dot, or a focus ring. For orange-looking text or icons on light, use `--accent-ink`.
- Success green `#1F7A4D` is 4.35 on raw gypsum, so use success text only on `--surface` or white.

## 4. Where each color goes

### Surfaces
| Element | Color |
|---------|-------|
| `body` / page | `--bg` |
| Cards, panels, list items, dropdown menus | `--surface` with 1px `--divider` border |
| Modal, popover, input fields | `--surface-raise` |
| Alternate page sections (zebra) | alternate `--bg` and `--bg-sunken` |
| Navbar (top) | `--navy-700`, text gypsum |
| Sidebar | `--navy-700`, active item `--navy-600` plus 3px left bar `--accent` |
| Footer | `--navy-800`, text `--navy-300`, links gypsum |
| Hero / feature band (max one per page) | `--navy-700` to `--navy-800` subtle gradient, gypsum text, one orange CTA |

### Text
| Element | Color |
|---------|-------|
| H1-H3 | `--navy-700` (or `--navy-900` for the largest H1) |
| Body | `--ink-body` |
| Caption, helper, placeholder | `--ink-muted` |
| Links on light | `--accent-ink`, underline on hover |
| Links on navy | `--accent-on-dark` |
| Text on navy | gypsum `#ECE8E0` (primary), `--navy-300` (secondary) |

### Buttons
| Type | Default | Hover | Pressed | Disabled |
|------|---------|-------|---------|----------|
| **Primary** (max 1 per view/section) | bg `--accent`, text `--on-accent` | `--accent-hover` | `--accent-press` | bg `--navy-100`, text `--ink-muted` |
| **Secondary** | bg `--navy-700`, text gypsum | `--navy-600` | `--navy-800` | same as above |
| **Outline / tertiary** | transparent, 1.5px `--navy-700` border, text `--navy-700` | bg `--navy-100` | bg `--navy-100` darker | muted |
| **Ghost / text** | text `--accent-ink` | underline | n/a | muted |
| **Destructive** | bg `--danger`, white text | darken 8% | n/a | muted |

On a navy section the secondary button flips: gypsum fill, navy text. Primary stays orange.

### Forms
- Input: bg `--surface-raise`, 1px `--border-input`, text `--navy-900`, placeholder `--ink-muted`
- Hover: border `--navy-700`
- Focus: border `--accent` plus `--focus-ring` (this is the one place orange appears on every form)
- Error: border and message `--danger`, plus icon, never color alone
- Checkbox/radio/toggle on: `--navy-700` fill (keep orange for CTAs); thumb gypsum

### Data and status
- Table header: bg `--navy-700`, text gypsum (or `--bg-sunken` with navy text for light tables)
- Row hover: `--navy-100`; selected row: `--accent-tint` with 3px `--accent` left bar
- Badges: neutral = `--navy-100` bg + navy text; highlight = `--accent-tint` bg + `--accent-ink` text; success/warning/danger = 12% tint bg + the semantic color as text
- Progress/active tab underline/stepper current step: `--accent`; completed or track: `--navy-700` / `--divider`
- Charts: series 1 `--navy-700`, series 2 `--accent`, series 3 `--navy-300`, series 4 `#8C96A6`; gridlines `--divider`. Orange is for the series that matters most.

### Elevation (no heavy black shadows)
Tint shadows with navy: `0 1px 2px rgba(15,27,45,.08), 0 4px 12px rgba(15,27,45,.06)`. Cards on gypsum mostly use the 1px divider and rely on the lighter `--surface` for lift.

## 5. Orange budget (the 10%)

Allowed: primary CTA, active nav indicator, focus ring, one key metric or highlight per screen, progress, notification dot, link hover on dark.
Not allowed: large backgrounds, body text, multiple competing CTAs in one view, decorative borders on every card, icons everywhere, gradients.

Quick test: squint at any page. If more than about 1 in 10 of the visible area is orange, or two orange things compete for attention, remove one.

## 6. Don'ts
- No pure `#FFFFFF` page backgrounds and no pure `#000000` text. Gypsum is the canvas, navy-900 is the darkest ink.
- No new blues, greys or purples. Neutrals come only from the gypsum and navy ramps.
- No white text on orange.
- No orange text on gypsum (2.49 fails). Use `--accent-ink`.
- No color as the only signal for state. Pair with icon, label or shape.
- No hard-coded hex values in components. Use the tokens.

## 7. Checklist per page
1. Background is `--bg`; cards are `--surface`.
2. Navbar/sidebar/footer are navy; hero is the only large navy block.
3. Exactly one primary orange CTA in the first viewport.
4. All text passes the table in section 3.
5. Focus ring visible on every interactive element via keyboard.
6. Hover, pressed, disabled and empty/loading states styled.
7. Responsive check at 360px, 768px, 1280px.

## 8. Dark theme

Dark mode uses the `[data-theme="dark"]` selector with the following semantic tokens:

```css
[data-theme="dark"] {
  --bg:             #0F1B2D;            /* page */
  --surface:        #162840;            /* cards, sidebar, panels, dropdowns */
  --surface-raise:  #213A5C;            /* hover, active nav tile, popovers, selected rows */
  --divider:        rgba(236, 232, 224, 0.12);
  --border-input:   #7F93AE;
  --text-strong:    #ECE8E0;            /* headings, titles, primary text */
  --text-body:      #ECE8E0;
  --text-secondary: #9FB3CC;
  --text-tertiary:  #8497B3;            /* placeholders, ids, captions */
  --accent:         #FF5F00;            /* fills only; button label stays #0F1B2D */
  --accent-text:    #FF7A2E;            /* orange text/icons on --bg or --surface only */
  --success:        #4CC38A;
  --warning:        #F2B84B;
  --danger:         #FF8A80;
}
```

Dark theme rules:
- Semantic badge backgrounds: semantic color at 14% opacity on `--surface`.
- Shadows: replace with `1px --divider` borders; no black drop shadows.
- Orange text (`--accent-text`) is never placed on `--surface-raise` (4.4:1 fails for small text); use gypsum `#ECE8E0` there.
- Never use light navy tints (`#9FB3CC`, `#DCE3EC`, `#A9BBD2`) as a background in dark mode.