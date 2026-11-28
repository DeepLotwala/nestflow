# UI guidelines

**Feel:** calm, spacious, content-first. Few colors, clear hierarchy, no decoration for its own sake.

## Foundations
- **Typeface:** one sans-serif family (Inter or Geist), weights 400/500/600 only.
- **Type scale:** 14 / 16 / 20 / 24 / 32 / 48 px. Body text is 16px, line-height 1.5.
- **Spacing:** an 8px grid. Generous padding: cards 24px, page sections 64-96px.
- **Layout:** max content width 1120px, centered; a 12-column grid on desktop, one column on mobile.
- **Radius and depth:** 8-12px radius, 1px borders in a light gray, very soft shadows only on hover or overlays.

## Color (tokens, not hard-coded values)
- Neutrals: background, surface, border, muted text, text (a 5-step gray ramp).
- **One accent color** for primary buttons, links, and active states.
- Status colors (success, warning, danger) used only for status, always paired with an icon or text.
- Contrast: body text at least 4.5:1, large text and UI borders at least 3:1. Check every token pair.
- Support light and dark mode through CSS variables.

## Components
- **Buttons:** one primary per view, secondary as outline, 44px minimum height, clear hover and focus states.
- **Forms:** visible labels above fields (never placeholder-only), inline error messages linked with `aria-describedby`.
- **Cards and tables:** plenty of whitespace, subtle row separators, sticky header, sortable columns announced to screen readers.
- **Pipeline board:** columns as cards, with a stage dropdown on every card as the keyboard alternative to dragging.
- **Empty and loading states:** every list has a friendly empty state and a skeleton loader.

## Behavior
- Visible focus ring (2px, accent color, 2px offset) on every interactive element.
- Respect `prefers-reduced-motion`; keep animations under 200ms.
- Never rely on color alone to convey meaning.
- Test every new screen at 360px, 768px, and 1280px widths.

## Page patterns
- **Public pages:** short headline, one-sentence subtext, one primary call to action, then proof (a case study or numbers), then the form.
- **App shell:** left sidebar navigation, a top bar with search, and a main content area with a clear page title and one primary action.

## Tooling
shadcn/ui on top of Tailwind is recommended: it provides accessible dialogs, menus, and form primitives.
