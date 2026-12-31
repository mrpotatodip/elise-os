# 0041: The dashboard is a shadcn project on Base UI

**Status:** accepted and built, 2026-12-31 (issues 88 to 93).

## Decision

- `apps/elise-os-web` is a shadcn project (`components.json`, style `base-vega`), so its components are built on `@base-ui/react`, not Radix.
- Its components are its own files in `src/components/ui`, styled like the ts-elise-lab dashboard with only that app's Default theme. Tables use TanStack Table v9 through one shared data table, and toasts use `sonner`.
- The terminal keeps its own look. Its button, input and select are in `apps/elise-pos-web`, and `@repo/web` holds no components. **Replaced by ADR 0042:** the terminal wears the same theme.

## Why

- **One look for the two dashboards,** taken from one reference.
- **Base UI** is what the dashboard's dialogs and menus already used, and what the reference is written on.
- **A terminal is not a laptop:** it is a tablet pressed with a finger, with 48px targets and its own sizes. One set of components would carry both sets of variants.
- **A second app no longer uses these components,** so they do not stay shared (Shared packages 1.1).

## Costs

- `shadcn add` writes a file that imports `cn` from the `cn` package. Each added component needs its import changed and that dependency removed, then restyling.
- A fix to a control may be needed in both apps.

## Options not taken

- **shadcn's Radix styles,** as ts-elise-lab's `components.json` names: a second primitive library beside Base UI.
- **Shared components with a density prop,** as before: every dashboard change could move a terminal screen.
