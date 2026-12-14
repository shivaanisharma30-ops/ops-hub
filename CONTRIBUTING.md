# Contributing to Ops Hub

Three people, one app, one look. These rules keep it that way.

## 1. Stay in your folder

| You are | You edit freely | You need a PR reviewed by Shivani |
|---|---|---|
| Soundarya | `src/modules/recruitment/**` | anything else |
| Kritika | `src/modules/finance/**` | anything else |
| Shivani | `src/modules/executive/**`, `src/modules/reminders/**`, `src/core/**`, `src/components/**`, `src/layout/**` | — |

The only shared file you will normally touch is `src/modules/index.ts` (one line to register a module).

Need a new shared component or a change to `core/`? Open a small separate PR for it, or ask Shivani. Don't copy a component into your module and restyle it.

## 2. UI rules (so we don't end up with 3 designs)

1. **Use the shared components.** `import { Button, Card, Board, Modal, Field, Input, Select, StatCard, Badge } from '@/components/ui'`
2. **Every tracker is a `<Board>`.** Groups, status colours, people, dates and money formatting are built in. Look at `modules/recruitment/pages/Requirements.tsx` or `modules/finance/pages/Invoices.tsx`.
3. **No hex colours, no custom fonts.** Use tone names (`'green' | 'orange' | 'red' | 'blue' | 'purple' | 'gray' | 'teal'`) and the Tailwind tokens in `src/index.css` (`text-ink-500`, `bg-surface`, `border-line`, `bg-brand-600`...).
4. **Status colours mean the same thing everywhere:** green = done/paid, orange = in progress, red = stuck/overdue, blue = waiting/sent, gray = not started, purple = special stage.
5. **Don't build page headers or tabs.** Add a page to `pages: [...]` in your module's `index.tsx` and the shell renders the tab.
6. **Forms go in a `<Modal>`** using `<Field>` + `<Input>/<Select>/<Textarea>`. See `modules/reminders/ReminderForm.tsx`.

## 3. Data rules

- Store data only with `createCollection<YourType>('<moduleId>.<thing>', seed)`. Example in `modules/finance/data.ts`.
- Every record type `extends Entity` (gives you `id`, `createdAt`, `updatedAt`).
- Refer to people by user id (`ownerId: 'u-kritika'`), not by name.
- Dates are strings `yyyy-MM-dd`. Use helpers in `core/utils.ts` (`formatDate`, `daysUntil`, `daysFromToday`, `formatMoney`).
- **Deadlines go into the central Reminders**, not a separate reminder system. Call `useReminders.getState().add({...module: 'finance'...})`. See the "Remind" button in `modules/finance/pages/Invoices.tsx`.
- Changes are logged to the Activity log automatically.

## 4. Permissions

Declare them in your module's `index.tsx`:

```ts
permissions: {
  recruiter: ['recruitment.view'],
  recruitment_manager: ['recruitment.*'],
  management: ['recruitment.view', 'recruitment.reports.view'],
}
```

- Whole page: add `permission: 'recruitment.salary.view'` to the page entry.
- Part of a page: `<Can permission="recruitment.salary.view">{ctc}</Can>` or `const ok = useCan('...')`.
- Need a new role? Add it to `RoleId` in `core/types.ts` via PR.

## 5. Git workflow

```bash
git checkout main && git pull
git checkout -b recruitment/candidate-db        # <module>/<feature>
# ...work...
npm run build                                   # must pass
git add . && git commit -m "recruitment: add candidate CV database"
git push -u origin recruitment/candidate-db
```

Then open a Pull Request into `main` on GitHub.

- Branch names: `executive/...`, `reminders/...`, `recruitment/...`, `finance/...`, `core/...`
- Commit messages start with the module: `finance: low balance alert`
- Never push directly to `main` (turn on branch protection in GitHub settings).
- Pull `main` at least daily so conflicts stay small.
- One feature per PR. Small PRs get reviewed faster.

## 6. Before opening a PR

- [ ] `npm run build` passes with no errors
- [ ] Only files in my module changed (or I've explained why not)
- [ ] I used shared components, no new colours or fonts
- [ ] Checked it with at least two roles using "View as"
