---
name: browse-review
description: Review the running preview UI in Brave with the `browse` CLI (Anomaly's browse extension). Use when asked to review, check or show a screen, or after changing UI in apps/elise-pos-web, apps/elise-os-web or packages/web.
---

# Browse review

Review the **live page** in the user's Brave through `browse`, run with Bash. `browse <tool> --help` gives any tool's options.

## 1. Connected

`browse status` shows `Extension: connected` and a Brave browser. Otherwise relay its next step to the user and stop.

## 2. Page up

A URL from the user wins. Otherwise pick by what is under review, and start it in the background if the port is silent:

| Under review | Start | URL |
| --- | --- | --- |
| Terminal, before sign-in (no API needed) | `pnpm --filter elise-pos-web screens` | `http://localhost:3002/?screen=<name>`; `/` lists the names |
| Terminal, signed in | API and app, per `apps/elise-pos-web/README.md` | `http://localhost:3001` |
| Dashboard | API and app, per `apps/elise-os-web/README.md` | `http://localhost:3000/dashboard` |

The server must run from the checkout under review: `lsof -a -d cwd -p $(lsof -ti tcp:<port> | head -1)`. A server from another worktree shows other code.

Open your own tab, then start both captures before the first real load:

```bash
browse tabs new <url> --id ui-review --group ui-review
browse console ui-review start
browse network ui-review start --bodies false
browse navigate --tab ui-review --action reload --waitUntil settle
```

A sign-in wall is the user's to pass: `browse handoff ui-review --message "Sign in, then click Continue."`

Done when `browse snapshot ui-review` shows the route's own content.

## 3. Review

The routes are the ones the user named, or every one the diff changes. Run each pass on each route; each ends with a finding or "clean".

- **Look**: `browse screenshot ui-review --output <scratchpad>/<route>.png`, then Read the file. Desktop, then a second width: `browse emulate ui-review --viewport '{"width":W,"height":H,"mobile":true}'`, with 390 by 844 for the dashboard and 820 by 1180 (tablet) for the terminal. Restore with `--viewport reset`.
- **Measure**: run the shared script, and cite its numbers in any finding on size or contrast. `needsEyes.textOnGlass` counts text it cannot judge: check that on the screenshot.
  ```bash
  browse eval ui-review "($(sed -e '/^\/\//d' -e '$s/;$//' .claude/skills/chrome-review/measure.js))()"
  ```
- **Behaviour**: drive the changed flow with `click`, `fill` and `press`, using refs from `snapshot`. Include the empty, error and offline states the change reaches (`emulate --offline`). The screens gallery's API is in memory and its data is made up (`gallery/main.tsx`): `--offline` proves nothing there, and check there whether odd text comes from the gallery before reporting it.
- **Console**: `browse console ui-review read`. Account for every error and warning.
- **Network**: account for every failed request:
  ```bash
  browse network ui-review stop | jq '[.exchanges[] | select(.response.status >= 400) | {url: .request.url, status: .response.status}]'
  ```
- **Design**: judge the screenshots against `GLOSSARY.md` for wording, `docs/design/` for the screen's behaviour, and WCAG 2.2 AA.

## 4. Report

One line per finding: route, what is wrong, evidence (number, message, request or screenshot path). Show the screenshots that carry a finding. Fix only what the user asked for; list the rest.

Then `browse tabs close --tab ui-review` and stop any server you started. Leave the tab open if the user is looking at it.
