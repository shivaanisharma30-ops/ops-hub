# Ops Hub

A monday.com-style workspace for the Derisk360 Operations team. One shared app shell, one design system, and a separate folder per department so three people can build in parallel without three different UIs.

| Section | Module folder | Owner |
|---|---|---|
| 1. Executive Assistance | `src/modules/executive` | Shivani |
| 2. Centralised Reminders | `src/modules/reminders` + `src/core/reminders` | Shivani |
| 3. Recruitment | `src/modules/recruitment` | Soundarya |
| 4. Finance | `src/modules/finance` | Kritika |

## Run it

Needs Node.js 20 or newer.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build (run before every PR)
npm run format     # auto-format with Prettier
```

Open the folder in VS Code and accept the recommended extensions (Prettier, Tailwind CSS IntelliSense, Oxc). Files format on save.

Use the **View as** dropdown in the top bar to switch between demo users and check what each role can see.

## Tech stack

- React 19 + TypeScript + Vite
- Tailwind CSS v4 (design tokens in `src/index.css`)
- React Router (routes are generated from the module registry)
- Zustand for data (saved to the browser for now; see `docs/ROADMAP.md` for the backend plan)
- lucide-react icons, date-fns for dates

## Folder structure

```
src/
├── core/                  SHARED. Changes need Shivani's review.
│   ├── registry.ts        ModuleDef: the contract every module follows
│   ├── types.ts           Shared types (User, Role, Tone, Priority...)
│   ├── utils.ts           Dates, money, ids, cn()
│   ├── auth/              Users, roles, permissions, <Can>, useCan()
│   ├── store/             createCollection(): the one way to store data
│   ├── reminders/         Central reminder engine (any module can add reminders)
│   └── activity/          Audit log (automatic for every change)
├── components/
│   ├── ui/                Button, Card, StatCard, Badge, StatusPill, Modal, Field, Input...
│   └── board/             <Board> monday-style table + <BoardToolbar>
├── layout/                Sidebar, Topbar, PageHeader, ModuleLayout
├── pages/                 Home overview, Activity log
└── modules/
    ├── index.ts           Registers modules (one line each)
    ├── _template/         Copy this to start a new module
    ├── executive/         Shivani
    ├── reminders/         Shivani
    ├── recruitment/       Soundarya
    └── finance/           Kritika
```

## How a module works

Each module exports one `defineModule({...})` from its `index.tsx`. The shell reads it and automatically gives you:

- a sidebar entry (only shown to roles with `<id>.view`)
- the page header, icon and tab bar
- routes at `/<id>/<page>`
- permission checks per page
- an error boundary, so a crash in one module never takes down the others
- an optional card on the Home page (`HomeWidget`)

Read `CONTRIBUTING.md` before you start.
