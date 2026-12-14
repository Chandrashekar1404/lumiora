# Frontend step 1: setup, tokens, shared components — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A runnable `frontend/` app with the style-tile design tokens and the shared UI components every later page is built from, shown on one gallery page.

**Architecture:** Vite + React + TypeScript SPA. Tailwind CSS v4 with the tokens declared once in a CSS `@theme` block, so every page uses named classes (`bg-canvas`, `text-ink`, `border-line`) instead of hex values. Components live in `src/components/ui/`, one file each, with a colocated test.

**Tech Stack:** Node 24, npm, Vite, React 19, TypeScript, Tailwind CSS v4 (`@tailwindcss/vite`), Vitest, @testing-library/react, @testing-library/user-event, jsdom, clsx, tailwind-merge, lucide-react, @fontsource/inter, @fontsource/jetbrains-mono.

**Spec:** `docs/superpowers/specs/2026-12-14-frontend-foundation-design.md`

## Global Constraints

- App lives in `frontend/` at the repository root. Dev server on port 5173.
- Colours, exactly: canvas `#F5F5F5`, surface `#FFFFFF`, ink `#252525`, ink-muted `#666666`, line `#D1D1D1`, accent `#C8431F`, accent-bright `#FB542B`, success `#1E9E6A`, warning `#B7790C`, danger `#D9443A`. No other hex values in components.
- No off-white anywhere. `accent-bright` is for chart highlights only, never in components.
- Fonts: Inter (body; headings at weight 500), JetBrains Mono for record numbers. Self-hosted via @fontsource, no CDN.
- Motion: `cubic-bezier(0.22, 1, 0.36, 1)` only, no springs, no bounce.
- Badges: no fill; 1px `line` border, small radius, `ink` text, coloured status dot.
- Table headers sentence case, never uppercase or letter-spaced.
- TypeScript `strict: true`.

## Review Focus

- A long word or value inside a Badge, table cell or stat tile: expected to truncate or wrap inside its box, never overflow the card. → Task 3 (Badge) and Task 4 (Table) tests.
- Keyboard users: every interactive component shows a visible `accent` focus ring on `:focus-visible`. → Task 2 test on Button class, Task 3 on Input.
- Double submit: a Button with `loading` is disabled and ignores clicks. → Task 2 test.
- Table with zero rows: shows the EmptyState message, not an empty grid. → Task 4 test.
- Input with an error: screen readers hear it (`aria-invalid`, `aria-describedby` pointing at the error text). → Task 3 test.

---

## File structure

```
frontend/
  index.html                     # title "Lumiora"
  package.json  vite.config.ts  tsconfig*.json  eslint.config.js
  src/
    main.tsx                     # mounts <App/>, imports fonts + styles
    App.tsx                      # renders <Gallery/> for now (routing comes in step 2)
    styles/index.css             # @import "tailwindcss"; @theme tokens; base layer
    lib/cn.ts                    # cn(...classes) = twMerge(clsx(...))
    components/ui/
      Button.tsx  Badge.tsx  Card.tsx  Input.tsx
      Table.tsx  StatTile.tsx  EmptyState.tsx
      index.ts                   # re-exports
      *.test.tsx                 # one per component
    pages/Gallery.tsx            # every component in every state
    test/setup.ts                # jest-dom matchers
    styles/tokens.test.ts
```

---

### Task 1: Scaffold the app with tokens and test setup

**Files:**
- Create: everything under `frontend/` listed above except components and Gallery
- Modify: root `README.md` (add a "Frontend" section: `cd frontend && npm install && npm run dev`), root `.gitignore` if it lacks `node_modules/` and `dist/`
- Test: `frontend/src/styles/tokens.test.ts`, `frontend/src/lib/cn.test.ts`

**Interfaces:**
- Produces: Tailwind classes `bg-canvas bg-surface text-ink text-ink-muted border-line bg-accent text-accent ring-accent text-success/bg-success text-warning/bg-warning text-danger/bg-danger`, `font-sans` (Inter), `font-mono` (JetBrains Mono), `ease-out-soft`; `cn(...inputs: ClassValue[]): string` from `src/lib/cn.ts`.

- [ ] **Step 1: Scaffold** — `npm create vite@latest frontend -- --template react-ts`, then install the tech-stack packages. Add `@tailwindcss/vite` and Vitest config (`environment: 'jsdom'`, `setupFiles: ['./src/test/setup.ts']`, `globals: true`) in `vite.config.ts`; `server.port: 5173`, `strictPort: true`. Scripts: `dev`, `build` (`tsc -b && vite build`), `test` (`vitest run`), `lint`. Delete the Vite demo assets and CSS.

- [ ] **Step 2: Write the failing tests**

```ts
// src/styles/tokens.test.ts — reads index.css as text (?raw import)
import css from './index.css?raw';
const expected = {
  canvas: '#F5F5F5', surface: '#FFFFFF', ink: '#252525', 'ink-muted': '#666666',
  line: '#D1D1D1', accent: '#C8431F', 'accent-bright': '#FB542B',
  success: '#1E9E6A', warning: '#B7790C', danger: '#D9443A',
};
it.each(Object.entries(expected))('defines --color-%s as %s', (name, hex) => {
  expect(css).toMatch(new RegExp(`--color-${name}:\\s*${hex};`, 'i'));
});
it('defines the soft ease-out curve', () => {
  expect(css).toContain('--ease-out-soft: cubic-bezier(0.22, 1, 0.36, 1)');
});
it('uses canvas as the body background', () => {
  expect(css).toMatch(/body\s*{[^}]*background-color:\s*var\(--color-canvas\)/);
});

// src/lib/cn.test.ts
it('merges and dedupes tailwind classes', () => {
  expect(cn('px-2 text-ink', false && 'hidden', 'px-4')).toBe('text-ink px-4');
});
```

- [ ] **Step 3: Run `npm test` in `frontend/`** — expected: FAIL (tokens missing, `cn` not defined).

- [ ] **Step 4: Write `src/styles/index.css`** — `@import "tailwindcss";` then `@theme { --color-*: …; --font-sans: "Inter", system-ui, sans-serif; --font-mono: "JetBrains Mono", ui-monospace, monospace; --ease-out-soft: cubic-bezier(0.22, 1, 0.36, 1); }` with the ten colours above; base layer: `body { background-color: var(--color-canvas); color: var(--color-ink); font-family: var(--font-sans); }`, `h1–h4 { font-weight: 500 }`. Import `@fontsource/inter/{400,500,600}.css` and `@fontsource/jetbrains-mono/400.css` in `main.tsx`. Write `cn`.

- [ ] **Step 5: Run `npm test`, `npm run build`, `npm run lint`** — expected: all pass, build emits `dist/`.

- [ ] **Step 6: Commit** — `git add frontend README.md .gitignore` → `build(frontend): scaffold Vite React app with design tokens`

---

### Task 2: Button

**Files:** Create `src/components/ui/Button.tsx`, `Button.test.tsx`

**Interfaces:**
- Produces: `Button(props: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; size?: 'sm' | 'md'; loading?: boolean; leftIcon?: ReactNode })`, default `variant='primary'`, `size='md'`, `type='button'`. Forwards ref.

- [ ] **Step 1: Write the failing tests**

```tsx
it('primary uses the accent background', () => {
  render(<Button>Save</Button>);
  expect(screen.getByRole('button', { name: 'Save' })).toHaveClass('bg-accent');
});
it('defaults to type="button"', () => { /* getAttribute('type') === 'button' */ });
it('loading disables the button, sets aria-busy and ignores clicks', async () => {
  const onClick = vi.fn();
  render(<Button loading onClick={onClick}>Pay</Button>);
  const btn = screen.getByRole('button');
  expect(btn).toBeDisabled();
  expect(btn).toHaveAttribute('aria-busy', 'true');
  await userEvent.click(btn);
  expect(onClick).not.toHaveBeenCalled();
});
it('has a visible accent focus ring', () => {
  render(<Button>Go</Button>);
  expect(screen.getByRole('button')).toHaveClass('focus-visible:ring-2', 'focus-visible:ring-accent');
});
it('secondary is a surface button with a line border', () => {
  /* variant="secondary" → has classes bg-surface, border-line, text-ink */
});
```

- [ ] **Step 2: Run** `npx vitest run src/components/ui/Button.test.tsx` — expected: FAIL.
- [ ] **Step 3: Implement.** Primary: `bg-accent text-white`, hover darkens via `hover:brightness-95`. Danger: `bg-danger text-white`. Ghost: transparent, `text-ink`, hover `bg-canvas`. Radius `rounded-md`; `md` = h-10 px-4 text-sm font-medium, `sm` = h-8 px-3 text-sm. Transitions `transition-colors duration-150 ease-out-soft`. Loading shows a `lucide-react` `Loader2` with `animate-spin` before the label.
- [ ] **Step 4: Run** — expected: PASS.
- [ ] **Step 5: Commit** — `feat(frontend): Button component`

---

### Task 3: Badge, Card, Input

**Files:** Create `Badge.tsx`, `Card.tsx`, `Input.tsx` and a test file for each in `src/components/ui/`

**Interfaces:**
- Produces:
  - `Badge({ status?: 'neutral' | 'success' | 'warning' | 'danger' | 'accent'; children })` — default `neutral` (dot `bg-ink-muted`).
  - `Card({ title?: string; actions?: ReactNode; className?: string; children })` — `bg-surface border border-line rounded-lg`, padding 20px; title renders as `h2` text-base font-medium.
  - `Input(props: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string; error?: string })` — forwards ref; id from `useId()` when not given.

- [ ] **Step 1: Write the failing tests**

```tsx
// Badge
it('has no fill, a hairline border and a coloured dot', () => {
  render(<Badge status="success">Paid</Badge>);
  const badge = screen.getByText('Paid').closest('[data-badge]')!;
  expect(badge).toHaveClass('border', 'border-line', 'text-ink');
  expect(badge.className).not.toMatch(/\bbg-(success|warning|danger|accent)\b/);
  expect(badge.querySelector('[data-dot]')).toHaveClass('bg-success');
});
it('truncates long text instead of overflowing', () => {
  render(<Badge>Awaiting verification from accounts</Badge>);
  expect(screen.getByText(/Awaiting/)).toHaveClass('truncate');
});

// Card
it('renders title as a heading and the actions slot', () => {
  render(<Card title="Fee collection" actions={<button>Export</button>}>x</Card>);
  expect(screen.getByRole('heading', { name: 'Fee collection' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Export' })).toBeInTheDocument();
});

// Input
it('links label to input', () => {
  render(<Input label="Email" />);
  expect(screen.getByLabelText('Email')).toBeInTheDocument();
});
it('announces errors', () => {
  render(<Input label="Email" error="Invalid email format" />);
  const input = screen.getByLabelText('Email');
  expect(input).toHaveAttribute('aria-invalid', 'true');
  expect(input).toHaveAccessibleDescription('Invalid email format');
  expect(input).toHaveClass('border-danger');
});
it('shows the hint when there is no error', () => {
  render(<Input label="Phone" hint="10 digits" />);
  expect(screen.getByLabelText('Phone')).toHaveAccessibleDescription('10 digits');
});
it('has an accent focus ring', () => { /* class focus-visible:ring-accent */ });
```

- [ ] **Step 2: Run** these three test files — expected: FAIL.
- [ ] **Step 3: Implement.** Badge: `inline-flex items-center gap-1.5 max-w-full rounded border border-line px-2 h-6 text-xs text-ink bg-surface`, dot `size-1.5 rounded-full`, label span `truncate`, wrapper has `data-badge`, dot has `data-dot`. Input: label `text-sm font-medium text-ink`; field `h-10 rounded-md border border-line bg-surface px-3 text-sm`; hint/error `text-xs`, error `text-danger`.
- [ ] **Step 4: Run** — expected: PASS.
- [ ] **Step 5: Commit** — `feat(frontend): Badge, Card and Input components`

---

### Task 4: Table, StatTile, EmptyState

**Files:** Create `Table.tsx`, `StatTile.tsx`, `EmptyState.tsx`, `index.ts` and tests in `src/components/ui/`

**Interfaces:**
- Produces:
  - `type Column<T> = { key: string; header: string; render: (row: T) => ReactNode; align?: 'left' | 'right'; mono?: boolean }`
  - `Table<T>({ columns: Column<T>[]; rows: T[]; getRowKey: (row: T) => string | number; empty?: ReactNode; loading?: boolean })` — `empty` defaults to `<EmptyState title="Nothing here yet" />`.
  - `StatTile({ label: string; value: ReactNode; delta?: { value: string; trend: 'up' | 'down' | 'flat' } })`
  - `EmptyState({ title: string; description?: string; action?: ReactNode; icon?: ReactNode })`
  - `index.ts` re-exports every component and the `Column` type.

- [ ] **Step 1: Write the failing tests**

```tsx
const cols: Column<{ id: number; name: string; receipt: string }>[] = [
  { key: 'name', header: 'Student name', render: r => r.name },
  { key: 'receipt', header: 'Receipt no.', render: r => r.receipt, mono: true },
];
it('renders headers in the given sentence case, not uppercase', () => {
  render(<Table columns={cols} rows={[]} getRowKey={r => r.id} />);
  const th = screen.getByRole('columnheader', { name: 'Student name' });
  expect(th.className).not.toMatch(/uppercase|tracking-/);
});
it('shows the empty state when there are no rows', () => {
  render(<Table columns={cols} rows={[]} getRowKey={r => r.id} empty={<EmptyState title="No payments yet" />} />);
  expect(screen.getByText('No payments yet')).toBeInTheDocument();
  expect(screen.queryAllByRole('row')).toHaveLength(1); // header row only
});
it('renders mono columns in JetBrains Mono', () => {
  render(<Table columns={cols} rows={[{ id: 1, name: 'Asha', receipt: 'RCP-000123' }]} getRowKey={r => r.id} />);
  expect(screen.getByText('RCP-000123')).toHaveClass('font-mono');
});
it('long cell text truncates with a title tooltip', () => {
  /* cell content wrapper has class 'truncate' and title attr equal to the text when render returns a string */
});
it('StatTile shows label, value and trend', () => {
  render(<StatTile label="Collected this month" value="₹4,20,000" delta={{ value: '+12%', trend: 'up' }} />);
  expect(screen.getByText('Collected this month')).toHaveClass('text-ink-muted');
  expect(screen.getByText('+12%')).toHaveClass('text-success');
});
it('EmptyState renders title, description and action', () => { /* all three present */ });
```

- [ ] **Step 2: Run** — expected: FAIL.
- [ ] **Step 3: Implement.** Table inside a wrapper `overflow-x-auto` (phones scroll sideways); header `text-xs font-medium text-ink-muted`, rows separated by `border-b border-line`, row hover `bg-canvas`; `loading` shows 3 skeleton rows (`animate-pulse bg-canvas`). StatTile is a Card body: label `text-sm text-ink-muted`, value `text-2xl font-medium`; trend `down` → `text-danger`, `flat` → `text-ink-muted`.
- [ ] **Step 4: Run** — expected: PASS.
- [ ] **Step 5: Commit** — `feat(frontend): Table, StatTile and EmptyState components`

---

### Task 5: Component gallery and final check

**Files:** Create `src/pages/Gallery.tsx`; modify `src/App.tsx`; test `src/pages/Gallery.test.tsx`

**Interfaces:**
- Consumes: everything from `src/components/ui/index.ts`.

- [ ] **Step 1: Write the failing test** — `it('renders every component section', …)`: render `<App/>` and expect headings "Buttons", "Badges", "Inputs", "Cards and stats", "Table", "Empty state".
- [ ] **Step 2: Run** — expected: FAIL.
- [ ] **Step 3: Implement** the page: page title `h1` "Components" (no greeting), each section a Card showing every variant and state (all button variants + loading + disabled; all badge statuses; input normal/hint/error; three StatTiles; a table with 3 rows including a long name and a mono receipt number; a table with zero rows).
- [ ] **Step 4: Run** `npm test && npm run lint && npm run build` — expected: all pass.
- [ ] **Step 5: Visual check** — `npm run dev`, open http://localhost:5173, screenshot, and compare with the Figma style tile and Components panel: grey `#F5F5F5` page, white cards with hairline borders, ember buttons, unfilled badges, Inter text. Fix any mismatch before committing.
- [ ] **Step 6: Grep check** — `grep -rnE "#[0-9a-fA-F]{6}" frontend/src --include=*.tsx` → expected: no matches.
- [ ] **Step 7: Commit** — `feat(frontend): component gallery page`
