# UI guidelines

**Feel:** premium, calm, fast. Premium comes from restraint: generous space, precise type, few colors, no visual noise.

## Design tokens (define once as CSS variables; never hard-code colors)
| Token | Value | Use |
|---|---|---|
| `--bg` | `#F7F6F3` | App background |
| `--surface` | `#FFFFFF` | Cards, inputs |
| `--ink` | `#16181D` | Primary text |
| `--muted` | `#5B5F66` | Secondary text |
| `--hairline` | `#ECEAE4` | Card borders, dividers |
| `--control-border` | `#8B8F96` | Input and select borders (3:1 contrast) |
| `--sidebar` | `#14161A` | Sidebar background |
| `--sidebar-active` | `#22262D` | Active nav item |
| `--sidebar-text` | `#A3A7AE` | Sidebar text |
| `--accent` | `#1F4D3F` | Primary buttons, links, active states |
| `--accent-soft` | `#E6EEE9` | Neutral chips |
| `--warm-soft` / `--warm-ink` | `#F3EBDD` / `#6B4E1D` | Urgent chips |

Support dark mode later through the same variables. Check every text/background pair for 4.5:1 contrast.

## Typography
- One family: Inter, self-hosted through `next/font`. Weights 400, 500, 600 only.
- Scale: 12 / 14 / 16 / 20 / 24 / 32 / 48 px. Body 16px, line-height 1.5.
- Headings: weight 600, letter-spacing -0.02em to -0.025em. Column labels: 12px uppercase, +0.06em tracking.

## Layout and surfaces
- 8px spacing grid. Cards 18-24px padding, page padding 40-48px on desktop.
- Radius: 10px controls, 14px cards. 1px hairline borders. Shadow only `0 1px 2px rgba(20,22,29,.04)`.
- App shell: dark left sidebar (232px), main area with page title and one primary action.

## Components
- Buttons: one primary per view, 44px minimum height. Forms: visible labels, errors linked with `aria-describedby`.
- Status chips: pill shape, always text (never color alone).
- Pipeline board: every card has a stage select as the keyboard alternative to dragging.
- Every list has a skeleton loader and a friendly empty state.

## Performance rules (no lag)
- No blur or backdrop-filter, no large shadows, no gradients, no autoplay motion.
- Motion: color and opacity only, 150ms or less. Respect `prefers-reduced-motion`.
- Server-render pages; fetch only what each screen needs; paginate long lists.
- Use `next/image` for images and `next/font` for fonts. Keep client JavaScript small; load heavy components lazily.
- Budget: Lighthouse mobile 90+ on public pages; no layout shift on load.

## Accessibility
- WCAG 2.2 AA. Visible 2px focus ring in the accent color, offset 2px, on every interactive element.
- Never rely on color alone. Test at 360px, 768px, and 1280px.
