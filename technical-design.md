# Single-User Kanban App — Technical Design

## 1. Design Goals

This document describes the technical architecture for a **single-user, local-first Kanban application** inspired by Trello, but intentionally simplified.

Primary goals:
- Offline-first operation
- Instant, optimistic UI
- Minimal infrastructure
- Data ownership by the user
- Long-term maintainability

Explicitly *not* designed for collaboration or multi-user use.

---

## 2. Architectural Principles

- Single user, single authority
- Local-first persistence
- Commands over direct mutation
- Deterministic behavior
- Optional, replaceable sync
- Avoid unnecessary backend services

---

## 3. High-Level Architecture

UI Layer  
↓  
Application State Layer (commands + history)  
↓  
Persistence Layer (IndexedDB / SQLite)  
↓  
Optional Sync Adapter

---

## 4. Frontend Layer

### Responsibilities
- Render boards, lists, and cards
- Drag-and-drop interactions
- Keyboard shortcuts
- Command palette
- Optimistic UI updates

### Suggested Stack
- React, Vue, or Svelte
- Native HTML5 drag-and-drop or lightweight library
- CSS variables with dark mode

---

## 5. Application State Layer

### State Model

- boards
- lists
- cards
- uiState (filters, selections, view modes)

### Command-Based Updates

All mutations occur via commands:

- createBoard
- createList
- createCard
- moveCard
- updateCard
- archiveCard

Benefits:
- Undo/redo
- Replayable history
- Sync-friendly diffs
- Predictable transitions

---

## 6. Undo / Redo

- In-memory command log
- Periodic snapshots
- Configurable depth
- Optional time-travel debugging

---

## 7. Persistence Layer

### Storage Options
- IndexedDB (browser)
- SQLite (desktop)

### Strategy
- Write-through persistence
- Autosave on every command
- Versioned schema migrations

---

## 8. Automation Engine

Rules are declarative and local:

- Trigger: card moved, due date passed
- Condition: list, label, date
- Action: mark complete, add label

All automation actions generate commands.

---

## 9. Search

- Local full-text search
- Indexed card titles and descriptions
- Incremental updates

---

## 10. Optional Sync

- Adapter-based
- Operation-level sync
- Last-write-wins default
- Cloud, file, or Git backend

---

## 11. Security

- No authorization layer
- Optional local encryption
- Encrypted sync payloads

---

## 12. Deployment Targets

- Web (PWA)
- Desktop (Tauri or Electron)
- Optional mobile wrapper

---

## 13. Non-Goals

- Multi-user collaboration
- Permissions or roles
- Real-time shared state
- Microservices

---

## 14. Summary

This architecture is intentionally simple, durable, and user-owned.
