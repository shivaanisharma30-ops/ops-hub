# Ops Hub — AI Assistant Instructions

This is **Ops Hub**, a React 19 + TypeScript + Vite + Tailwind CSS v4 app with a module registry (`src/core/registry.ts`).
Read `README.md` and `CONTRIBUTING.md` before making changes.

## Scope & Ownership
- Only edit files inside the module folder I'm working on (`src/modules/<moduleId>/`), unless I explicitly say otherwise.
- Never modify `src/core/`, `src/components/`, or `src/layout/` unprompted; register new modules with one line in `src/modules/index.ts`.
- Add module pages only via the `pages` array in the module's `index.tsx` (`defineModule`). Never build page headers or tabs.
- Gate restricted pages with `permission` in `pages`, or inline UI with `<Can permission="...">` (`@/core/auth/Can`) / `useCan(...)`.

## UI & Styling Rules
- Always use shared components from `@/components/ui` (`Button`, `Card`, `StatCard`, `Board`, `BoardToolbar`, `Modal`, `Field`, `Input`, `Select`, `Textarea`, `Badge`, `StatusPill`, `PriorityBadge`, `PersonChip`) and `Can` from `@/core/auth/Can`.
- Every tracker or table must use `<Board>` (with `<BoardToolbar>` when searching/creating).
- Every form must be a `<Modal>` with `<Field>` + `<Input>`, `<Select>`, or `<Textarea>`.
- Never use hex colours or new fonts. Use design tokens from `src/index.css` and tones: `green`, `orange`, `red`, `blue`, `purple`, `gray`, `teal`.
- Keep status tones consistent: `green` = done/paid, `orange` = in progress, `red` = stuck/overdue, `blue` = waiting/sent, `gray` = not started, `purple` = special stage.

## Data, Dates & Reminders
- Store data only with `createCollection<T>('<moduleId>.<thing>', seed)` from `@/core/store/createCollection`.
- All stored types must `extends Entity` (`@/core/types`). Reference people by user ID (`u-shivani`, etc.), not name.
- Store dates as `yyyy-MM-dd` strings and use helpers in `@/core/utils` (`formatDate`, `daysUntil`, `daysFromToday`, `formatMoney`).
- Deadlines must go into central reminders via `useReminders.getState().add(...)` (`@/core/reminders/reminderStore`), not a separate reminder store.

## Verification
- Run `npm run build` after changes and fix all TypeScript and Vite build errors before finishing.
