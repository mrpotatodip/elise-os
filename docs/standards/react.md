# React

Ported from ts-elise-lab (ADR 0004) and fitted to `apps/elise-os-web` and `apps/elise-pos-web`.

**Covers:** each web app's `src/`: feature modules (`src/modules/`), routes (`src/routes/`), and the app-wide folders `src/components/ui`, `src/lib` and `src/styles`. The terminal's screens (`modules/terminal`) are in `apps/elise-pos-web`, and the dashboard (`modules/dashboard`, routes under `/dashboard`) is in `apps/elise-os-web`. What both use is in `packages/web` (Shared packages).

**Doesn't cover:** the Worker side, the session and the service worker (Worker frontend).

**Packages:**
- `react`, `react-dom`: the UI library. The React Compiler is **not** enabled (§6.4).
- `@tanstack/react-start`: the server page and server routes on Workers (§2).
- `@tanstack/react-router`: file-based routes (§2).
- `@tanstack/react-query`: data fetching and cache (§4).
- `@tanstack/react-form`: forms (§5.4).
- `zod` with `@repo/contracts`: the API's shapes (§3).
- `tailwindcss` 4: styling (§7).
- `@base-ui/react` with `class-variance-authority`, and `clsx` with `tailwind-merge` behind `cn()`: UI primitives (§7.1, §7.2).
- `vitest` with `happy-dom`, `@testing-library/react` and `fake-indexeddb`: tests (§8.4).

| # | Section |
|---|---|
| 1 | [React: Module layout](#1-react-module-layout) |
| 2 | [React: Routes](#2-react-routes) |
| 3 | [React: Calling the API](#3-react-calling-the-api) |
| 4 | [React: Data fetching with TanStack Query](#4-react-data-fetching-with-tanstack-query) |
| 5 | [React: Components](#5-react-components) |
| 6 | [React: Effects, state and the browser](#6-react-effects-state-and-the-browser) |
| 7 | [React: Styling and UI](#7-react-styling-and-ui) |
| 8 | [React: TypeScript, lint and tests](#8-react-typescript-lint-and-tests) |

---

## 1. React: Module layout

**1.1 `[House]` One feature, one module.** Each feature lives in `src/modules/{module}/` (kebab-case) and has only the folders it needs:

```
{module}/
├── index.ts        # what routes and other modules use
├── api/            # calls to the API, and the Worker's forwarding of them (§3)
├── hooks/          # query keys, query options, query and mutation hooks (§4)
├── components/     # React components
├── schemas/        # Zod schemas of this module's own shapes, such as a form
├── utils/          # pure functions, and the device's storage
└── __tests__/
```

Only the module root has a barrel. Inside the module, import a file by its relative path.

**1.2 `[House]` File and symbol names carry the module name.** Components are `{module}-{thing}.tsx` and export `{Module}{Thing}`, such as `TerminalPinPad`, so a search for the feature finds every piece. Hooks are `use-{thing}.ts`.

**1.3 `[House]` Import another module through its root barrel only,** `#/modules/{module}`. A deep import ties you to another module's file layout.

**1.4 `[House]` Use the `#/` alias** for app-wide folders and other modules.

**1.5 `[House]` Code used by two or more modules goes in `modules/shared`.** App-wide infrastructure goes in `src/lib`. `src/components/ui` holds primitives only, never feature components.

---

## 2. React: Routes

**2.1 `[House]` Keep route files thin.** A route declares itself and renders **one** module component, handing it what it takes from the browser. No layout, hooks or data shaping.

**2.2 `[House]` A screen that depends on the device is `ssr: false`.** Who is paired is known to the device alone. The page the server sends is then the same for every terminal, and the service worker may cache it.

**2.3 `[House]` Redirects go in `beforeLoad`,** never in a component or an effect.

**2.4 `[TanStack docs]` Name the route in `useParams`** (`useParams({ from })`), which gives typed params ([docs](https://tanstack.com/router/latest/docs/framework/react/api/router/useParamsHook)).

**2.5 `[House]` Never edit `src/routeTree.gen.ts`.** `vite dev` and `vite build` write it. Commit it, so typecheck runs without a build.

**2.6 `[House]` Server routes under `routes/api/` only forward.** Their `handlers` pass the request to a function in the module's `api/` folder, which holds the logic and its test.

---

## 3. React: Calling the API

**3.1 `[House]` The browser calls its own origin under `/api`,** which the Worker forwards to the elise-os API over a service binding. The calls live in the module's `api/` folder and go through `apiClient()` (`src/lib/api-client.ts`). Components and hooks never call `fetch`. The terminal has no server function: it must open and queue with no connection, its device credential lives on the device, and the API answers no other origin.

**3.2 `[House]` Every request body and answer is a schema of `@repo/contracts`.** Parse the body with it before sending; `apiClient()` parses the answer, and one outside the contract is a failure. No Hono RPC client (`hc`).

**3.3 `[House]` A failure is an `ApiFailure` with the API's code.** A pure function in `utils/` turns a code into the words a person reads.

**3.4 `[House]` The Worker forwards only the routes and headers it lists** (`forwardToApi()`), and refuses a dashboard write whose `origin` is not the app's own. A new terminal route or header is added there, with its test.

---

## 4. React: Data fetching with TanStack Query

**4.1 `[TanStack docs]` A module exports `{module}Keys` and `{module}Queries`.** Keys nest under one `all` root and are typed `as const`. Query options are built with `queryOptions()` ([docs](https://tanstack.com/query/latest/docs/framework/react/guides/query-options)). A key never holds a credential.

**4.2 `[House]` Components read through the module's hooks.** A component never writes `queryKey` or `queryFn` inline.

**4.3 `[House]` Mutations live in a `use{Module}Actions` hook,** one `useMutation` per action. After success, update the cache by `{module}Keys`, never by a hand-typed key.

**4.4 `[House]` Queries and mutations run with `networkMode: "always"`.** With no connection a request fails and the screen says so, instead of waiting paused behind a loading state.

**4.5 `[House]` A read from the device suspends; a read from the network shows its states.** A list from the API shows loading, and on failure says why and offers to try again, keeping what the device already knows on screen.

**4.6 `[House]` Never copy server data into `useState`.** Read it from the query each render.

**4.7 `[House]` Make a mutation optimistic only when the client can predict the result** ([docs](https://tanstack.com/query/latest/docs/framework/react/guides/optimistic-updates)).

---

## 5. React: Components

**5.1 `[House]` Named function components.** No default exports and no `React.FC`. Props are a `type {Component}Props` declared above the component.

**5.2 `[House]` One exported component per file.** Small private pieces in the same file are fine.

**5.3 `[House]` Each folder does one kind of job.** Components render. Hooks hold logic and return data or callbacks, never JSX. Put rules in `utils/` so they can be tested without rendering.

**5.4 `[House]` Forms use TanStack Form with a Zod schema from `schemas/`** in `validators.onSubmit`, with the messages the person reads. Put `noValidate` on the `<form>` and show a bad field inline. The contract schema still parses what is sent.

**5.5 `[House]` Dashboard tables use TanStack Table v9 through the shared data table** (`components/ui/data-table.tsx`). No screen writes table rows or cells. Define columns at module scope with `dataTableColumns` (`lib/data-table.ts`). A cell cannot close over component state, so put what it needs in the row, and give every row a stable unique id. A column with a `footer` adds a totals row. No table sorts, filters, selects or pages on the client.

---

## 6. React: Effects, state and the browser

**6.1 `[Lint]` No `useEffect`, `useLayoutEffect` or `useInsertionEffect`** (`no-restricted-imports`), after [You might not need an effect](https://react.dev/learn/you-might-not-need-an-effect). Derive data during render, act in the event handler, reset state with a `key`, and read a value that changes outside React with `useSyncExternalStore`.

**6.2 `[House]` When an effect is the right tool,** put it in its own hook file, give that file an override in `oxlint.config.ts` saying what it syncs with, and clean up after it.

**6.3 `[House]` No disable comment for effect dependencies.** A wrong dependency list means the effect is the wrong tool.

**6.4 `[House]` Memoize only with a reason.** The React Compiler is off.

**6.5 `[House]` Browser APIs stay where only the browser runs:** a `ssr: false` route, an event handler, or behind `import.meta.env.SSR`. What the device keeps is in IndexedDB, never `localStorage`, and is parsed with its schema when read.

---

## 7. React: Styling and UI

**7.1 `[House]` Build from the primitives in `src/components/ui`,** not a raw `<button>` or `<input>`.

**7.2 `[House]` Combine classes with `cn()`,** never a template literal in `className`.

**7.3 `[House]` Colors come from the tokens in `src/styles/globals.css`.** No hex values and no palette classes such as `text-red-600`. Lint refuses both (`no-raw-colors`).

**7.4 `[House]` A thing a finger presses on the terminal is at least 48px tall** (`min-h-12`). The terminal runs on a tablet, and is a shadcn project of its own (ADR 0042, `apps/elise-pos-web/components.json`), its components in `apps/elise-pos-web/src/components/ui`. Its button sizes are `default`, `key`, `tile` and `compact`. `compact` is 40px: the one exception, for the single action of a screen before sign-in.

**7.5 `[House]` Inline `style` only for what a class can't express.**

**7.6 `[House]` The dashboard is a shadcn project on Base UI** (ADR 0041, `apps/elise-os-web/components.json`, style `base-vega`), made for a laptop. The theme both apps wear is in `@repo/web/styles.css` (ADR 0042). Its button sizes are `default`, `sm`, `lg`, `icon` and `icon-sm`. To add a component, run `pnpm dlx shadcn@latest add <name>` in `apps/elise-os-web`, then:

- import `cn` from `#/lib/cn`, and remove the `cn` package the command adds to `package.json`
- restyle it to match the components beside it, with theme tokens only

A file in `src/components/ui` may export the parts of one component together (`Card`, `CardHeader`, `CardContent`), as shadcn writes them: 5.2 does not apply there.

**7.7 `[House]` A terminal screen before sign-in sits in `TerminalColumn`,** which sets the one width and centring. `TerminalScreen` is the frame after sign-in. Look at a changed screen with `pnpm --filter elise-pos-web screens`.

**7.8 `[House]` Space those screens in two steps:** 8px between a heading and the line that describes it (`space-y-2`), 24px between blocks (`space-y-6` or `gap-6`).

**7.9 `[House]` Words on those screens talk to the person,** as in "Hi there, who’s signing in?" and "I’m someone else", not a label such as "Select staff".

**7.10 `[House]` The way out of a screen before sign-in sits at its foot, as a `ghost` button:** unpairing on the list of staff, going back to that list on a staff member's screens.

**7.11 `[House]` Enter a code of fixed length in `InputOTP`,** as the pairing code is.

**7.12 `[House]` A person or a PIN key is round.** A staff member is a tile with their initials, and a long name is cut off with "…" (`truncate`), the full name in `title`.

---

## 8. React: TypeScript, lint and tests

**8.1 `[Lint]` The web app's lint rules,** on top of General 1: the `react` and `jsx-a11y` plugins, no default export in `src/`, no effect hooks and no `hono/client`.

**8.2 `[House]` No `any`.** Use a named type, or parse at the boundary.

**8.3 `[House]` Types come from schemas where one exists:** `export type X = z.infer<typeof XSchema>`. Prefer `type` over `interface`.

**8.4 `[House]` Tests live in `__tests__/`.** A screen's behavior is tested by rendering the module's root component, with a fake of the API's routes built from `@repo/contracts` (`fake-api.ts`) and `fake-indexeddb` for the device. A rule in a pure function is tested alone. Pass dependencies in; never mock a module.
