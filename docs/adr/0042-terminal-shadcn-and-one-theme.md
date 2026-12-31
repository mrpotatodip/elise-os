# 0042: The terminal is a shadcn project too, and both web apps wear one theme

**Status:** accepted and built, 2026-12-31. Replaces the third point of ADR 0041's decision.

## Decision

- `apps/elise-pos-web` is a shadcn project (`components.json`, style `base-vega`), with its components on `@base-ui/react`, styled like the dashboard's.
- The theme (colors, radii, shadows, system font stacks) is in `@repo/web/styles.css`, which both apps import. The terminal keeps its dark theme, so each token has a dark value.
- The components stay in each app. The terminal's are sized for a finger: nothing it presses is under 48px.
- The terminal's dropdowns are Base UI selects, not native ones.

## Why

- **One look across the product,** so staff who use both see the same states and controls.
- **The theme is used by both apps,** so it is shared (Shared packages 1.1).
- **A terminal is pressed with a finger,** so its sizes stay its own.

## Costs

- A theme change moves both apps. Check both.
- A tablet no longer shows its own dropdown picker.
- A fix to a control may be needed in both apps.

## Options not taken

- **Native selects with the new style:** a second dropdown behaviour beside the dashboard's.
- **Shared components with a density prop:** every dashboard change could move a terminal screen (ADR 0041).
