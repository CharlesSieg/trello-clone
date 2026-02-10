# Single-User Kanban App — Requirements

## 1. Product Overview

A single-user Kanban-style application for organizing tasks, projects, and ideas using boards, lists, and cards.
The application is intentionally designed for **one user only**, with no collaboration, permissions, or sharing features.

The system prioritizes:
- Speed
- Offline-first behavior
- Data ownership
- Low operational complexity

---

## 2. User Model

### 2.1 User
- Exactly one user
- No roles or permissions
- Optional authentication only for multi-device sync

---

## 3. Core Entities & Data Model

### 3.1 Board
- id
- title
- description (optional)
- background (color or image)
- archived (boolean)
- created_at
- updated_at

### 3.2 List
- id
- board_id
- title
- position
- archived (boolean)

### 3.3 Card
- id
- list_id
- title
- description (Markdown)
- position
- labels (array)
- due_date (optional)
- completed (boolean)
- archived (boolean)
- created_at
- updated_at

---

## 4. Core Functional Requirements

### 4.1 Boards
- Create, edit, delete boards
- Archive and restore boards
- Reorder boards
- Optional board templates

### 4.2 Lists
- Create, rename, delete lists
- Drag-and-drop list reordering
- Archive lists
- Inline editing of titles

### 4.3 Cards
- Create, edit, delete cards
- Drag cards between lists
- Reorder cards within lists
- Multi-select cards
- Archive and restore cards
- Mark cards as completed

---

## 5. Card Detail Features

### 5.1 Description
- Markdown support
- Auto-save on edit
- Inline links and code blocks

### 5.2 Checklists
- Multiple checklists per card
- Reorder checklist items
- Progress indicator
- Optional auto-complete when finished

### 5.3 Labels
- Color-coded labels
- Custom label names
- Multiple labels per card
- Board-level or global label definitions

### 5.4 Due Dates
- Date and optional time
- Visual indicators for overdue and upcoming tasks
- Optional reminders

### 5.5 Attachments
- File attachments
- URL attachments
- Inline previews (images, PDFs)
- Local storage or synced storage

---

## 6. Navigation & Organization

- Global search (boards, lists, cards)
- Filtering:
  - Labels
  - Due dates
  - Completion state
- Sorting:
  - Manual order
  - Due date
  - Creation date

---

## 7. Automation (Personal Rules)

- Simple rule engine:
  - Move-based triggers
  - Due-date-based triggers
- Manual trigger buttons
- Scheduled actions
- Local execution only

---

## 8. Activity & History

- Lightweight activity log
- Undo / redo support
- Optional time-travel history

---

## 9. UI / UX Requirements

- Desktop-first responsive design
- Smooth drag-and-drop interactions
- Keyboard shortcuts
- Command palette
- Dark mode
- Offline-first operation

---

## 10. Performance Requirements

- Instant perceived responsiveness (<100ms)
- Support for:
  - 100+ boards
  - 10,000+ cards
- Virtualized rendering for large boards
- Optimistic UI updates

---

## 11. Data Storage & Sync

### 11.1 Local Storage
- IndexedDB or SQLite
- Autosave on every mutation
- Versioned schema migrations

### 11.2 Optional Sync
- Single-user cloud sync
- Conflict resolution strategy
- Manual export/import (JSON, Markdown, CSV)

---

## 12. Security

- Optional authentication
- Local data encryption at rest
- Encrypted sync (if enabled)

---

## 13. Export & Interoperability

- Export entire workspace or individual boards
- Import Trello-compatible JSON
- Backup snapshots

---

## 14. Explicit Non-Goals

- Multi-user collaboration
- Permissions or roles
- Comments or mentions
- Billing or subscriptions
- Public sharing

---

## 15. Optional Advanced Features

- Daily “Today” view
- Recurring cards
- Time tracking
- AI-assisted task breakdown
- Dependency or graph view

---

## 16. Target Use Cases

- Personal task management
- Writing and research
- Product planning
- Life organization
- Offline-first thinking tool