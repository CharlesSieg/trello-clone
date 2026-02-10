# Kanban Board (Trello Clone)

A full-featured, single-user Kanban board application inspired by Trello. Built with React, Express, and PostgreSQL, fully containerized with Docker Compose.

## Features

### Boards
- Create, edit, and delete boards with custom background colors
- Archive and restore boards
- Board list on the home page with color-coded cards

### Lists
- Create, rename, and delete lists within a board
- Drag-and-drop list reordering (horizontal)
- Archive lists
- Inline title editing (click to edit, blur or Enter to save)

### Cards
- Create, edit, and delete cards within lists
- Drag-and-drop cards between lists and within a list
- Multi-select cards with Ctrl/Cmd+Click
- Archive and restore cards
- Mark cards as completed (with strikethrough visual)

### Card Details (Modal)
- **Markdown Description** -- full Markdown rendering with live preview, auto-save after 1.5s of inactivity
- **Labels** -- color-coded labels with custom names, multiple labels per card, board-level label management with a picker UI
- **Due Dates** -- date picker with visual indicators: red (overdue), yellow (due soon), green (completed)
- **Checklists** -- multiple checklists per card, add/remove/toggle items, progress bar with percentage
- **Activity Log** -- per-card history of actions with timestamps

### Search
- Global search across all boards and cards (title + description)
- Real-time results as you type (300ms debounce)
- Navigate directly to boards or cards from results
- Keyboard shortcut: `/`

### Filtering
- Filter cards by label, due date (overdue / today / this week / no date), and completion status
- Toggle filter bar from the board header
- Clear all filters with one click

### Dark Mode
- Toggle between light and dark themes
- Preference persisted to `localStorage`
- CSS custom properties for seamless theme switching

### Keyboard Shortcuts
| Shortcut | Action |
|---|---|
| `/` | Open search |
| `Ctrl/Cmd + K` | Open command palette |
| `n` | New card (first list) |
| `Escape` | Close modal / search / palette |

### Command Palette
- Quick access to all boards, dark mode toggle, export/import, and navigation
- Arrow key navigation with Enter to execute
- Fuzzy filtering as you type

### Export / Import
- Export entire workspace as JSON (boards, lists, cards, labels, checklists)
- Import from a previously exported JSON file (replaces all data)
- Accessible from the command palette

### Activity Log
- Automatic logging of board, list, and card actions
- Per-card activity visible in the card detail modal
- Board-level activity feed via the API

---

## Architecture

```
┌─────────────────────────────────────────────┐
│                 Browser (SPA)               │
│  React 18 + React Router + @hello-pangea/dnd│
└──────────────────┬──────────────────────────┘
                   │ HTTP (port 3033)
┌──────────────────▼──────────────────────────┐
│              Express Server                  │
│  Serves React build + REST API (/api/*)      │
└──────────────────┬──────────────────────────┘
                   │ TCP (port 5432)
┌──────────────────▼──────────────────────────┐
│            PostgreSQL 15                     │
│  Boards, Lists, Cards, Labels, Checklists,  │
│  Activities                                  │
└─────────────────────────────────────────────┘
```

### Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite 5, React Router 6, @hello-pangea/dnd, react-markdown, date-fns |
| Backend | Node.js 20, Express 4, node-postgres (pg) |
| Database | PostgreSQL 15 |
| Containerization | Docker, Docker Compose |
| E2E Testing | Playwright |
| API Testing | Custom Node.js test runner |

### Project Structure

```
trello-clone/
├── docker-compose.yml          # Orchestrates app + database
├── Dockerfile                  # Multi-stage build (frontend + backend)
├── .dockerignore
├── backend/
│   ├── package.json
│   ├── src/
│   │   ├── index.js            # Express server, static file serving, SPA fallback
│   │   ├── db.js               # PostgreSQL connection pool
│   │   ├── migrate.js          # Schema migration (CREATE TABLE IF NOT EXISTS)
│   │   └── routes/
│   │       ├── boards.js       # Board CRUD + archive + reorder
│   │       ├── lists.js        # List CRUD + archive + reorder
│   │       ├── cards.js        # Card CRUD + move + reorder + labels
│   │       ├── labels.js       # Label CRUD
│   │       ├── checklists.js   # Checklist + item CRUD
│   │       ├── activities.js   # Activity log queries
│   │       ├── search.js       # Global search (ILIKE)
│   │       └── exportImport.js # Full data export/import
│   └── tests/
│       └── api.test.js         # 38 backend API tests
├── frontend/
│   ├── package.json
│   ├── vite.config.js
│   ├── index.html
│   └── src/
│       ├── main.jsx            # React entry point
│       ├── App.jsx             # Router, theme, keyboard shortcuts
│       ├── App.css             # All styles (light/dark themes, responsive)
│       ├── api.js              # API client (fetch wrapper for all endpoints)
│       └── components/
│           ├── Header.jsx      # Top navigation bar
│           ├── HomePage.jsx    # Board grid, create board form
│           ├── BoardView.jsx   # Lists, cards, drag-and-drop, filters
│           ├── CardDetailModal.jsx  # Card editing modal
│           ├── SearchModal.jsx      # Global search overlay
│           └── CommandPalette.jsx   # Cmd+K command palette
└── tests/
    ├── package.json
    ├── playwright.config.js
    └── e2e/
        └── kanban.spec.js      # 14 Playwright E2E tests
```

### Database Schema

| Table | Description |
|---|---|
| `boards` | id, title, description, background, archived, position, timestamps |
| `lists` | id, board_id (FK), title, position, archived, timestamps |
| `cards` | id, list_id (FK), title, description, position, due_date, completed, archived, timestamps |
| `labels` | id, board_id (FK), name, color, created_at |
| `card_labels` | card_id + label_id (composite PK, junction table) |
| `checklists` | id, card_id (FK), title, position, created_at |
| `checklist_items` | id, checklist_id (FK), title, completed, position, created_at |
| `activities` | id, board_id (FK), card_id (FK nullable), action, details (JSONB), created_at |

All IDs are UUIDs generated by PostgreSQL (`gen_random_uuid()`). Cascading deletes ensure referential integrity.

### API Endpoints

**Boards**
| Method | Path | Description |
|---|---|---|
| GET | `/api/boards` | List all boards |
| POST | `/api/boards` | Create board |
| GET | `/api/boards/:id` | Get board with lists, cards, labels |
| PUT | `/api/boards/:id` | Update board |
| DELETE | `/api/boards/:id` | Delete board |
| PATCH | `/api/boards/:id/archive` | Toggle archive |
| PUT | `/api/boards/reorder` | Reorder boards |

**Lists**
| Method | Path | Description |
|---|---|---|
| POST | `/api/lists` | Create list |
| PUT | `/api/lists/:id` | Update list |
| DELETE | `/api/lists/:id` | Delete list |
| PATCH | `/api/lists/:id/archive` | Toggle archive |
| PUT | `/api/lists/reorder` | Reorder lists |

**Cards**
| Method | Path | Description |
|---|---|---|
| POST | `/api/cards` | Create card |
| GET | `/api/cards/:id` | Get card with checklists, labels, activities |
| PUT | `/api/cards/:id` | Update card |
| DELETE | `/api/cards/:id` | Delete card |
| PATCH | `/api/cards/:id/archive` | Toggle archive |
| PUT | `/api/cards/:id/move` | Move card to another list |
| PUT | `/api/cards/reorder` | Reorder cards in a list |
| POST | `/api/cards/:id/labels` | Add label to card |
| DELETE | `/api/cards/:id/labels/:labelId` | Remove label from card |

**Labels**
| Method | Path | Description |
|---|---|---|
| POST | `/api/labels` | Create label |
| PUT | `/api/labels/:id` | Update label |
| DELETE | `/api/labels/:id` | Delete label |

**Checklists**
| Method | Path | Description |
|---|---|---|
| POST | `/api/checklists` | Create checklist |
| PUT | `/api/checklists/:id` | Update checklist |
| DELETE | `/api/checklists/:id` | Delete checklist |
| POST | `/api/checklists/:id/items` | Add checklist item |
| PUT | `/api/checklists/items/:id` | Update checklist item |
| DELETE | `/api/checklists/items/:id` | Delete checklist item |

**Other**
| Method | Path | Description |
|---|---|---|
| GET | `/api/activities` | Get activity log (filter by `board_id`) |
| GET | `/api/search?q=term` | Search boards and cards |
| GET | `/api/export` | Export all data as JSON |
| POST | `/api/import` | Import data from JSON |

---

## Getting Started

### Prerequisites
- [Docker](https://docs.docker.com/get-docker/) and [Docker Compose](https://docs.docker.com/compose/install/)

### Run the Application

```bash
docker compose up --build -d
```

The application will be available at **http://localhost:3033**.

To stop:
```bash
docker compose down
```

To stop and remove all data:
```bash
docker compose down -v
```

### Ports

| Service | Port |
|---|---|
| Application (frontend + API) | 3033 |
| PostgreSQL (external access) | 5434 |

---

## Testing

### Backend API Tests (38 tests)

With the app running:

```bash
node backend/tests/api.test.js
```

Tests cover: board CRUD, list CRUD, card CRUD, labels, checklists, search, activities, export, error handling.

### Playwright E2E Tests (14 tests)

Install Playwright (one-time):

```bash
cd tests
npm install
npx playwright install chromium
```

Run tests (with the app running):

```bash
cd tests
npx playwright test
```

Run with browser visible:

```bash
npx playwright test --headed
```

E2E tests cover:
- Home page: empty state, board creation, board display
- Board view: list creation, card creation, card detail modal
- Card features: markdown description, checklists, labels, due dates
- Filtering by completion status
- Global search
- Navigation between pages
- Dark mode toggle

---

## Design Decisions

- **Single-port architecture**: Express serves both the React SPA build and the API on port 3033, simplifying deployment and eliminating CORS concerns.
- **Optimistic UI updates**: Drag-and-drop and card edits update the UI immediately, then persist to the server in the background. On failure, the board reloads from the server.
- **CSS custom properties for theming**: Light and dark modes are implemented entirely with CSS variables, allowing instant theme switching without re-renders.
- **PostgreSQL over SQLite**: While the app is single-user, PostgreSQL provides robust concurrent access, UUID generation, JSONB for activity details, and a natural fit for Docker Compose.
- **Auto-save description**: Card descriptions auto-save after 1.5 seconds of inactivity, preventing data loss without requiring explicit save actions.
- **Schema migration on startup**: Tables are created with `CREATE TABLE IF NOT EXISTS` on every server start, making the app self-initializing with no manual migration step.
