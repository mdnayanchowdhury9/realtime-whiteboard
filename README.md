# Project Alpha — Collaborative Whiteboard

A real-time collaborative whiteboard with WebSocket communication and CRDT-based
conflict resolution using Yjs. Multiple users can draw on the same canvas
simultaneously with zero conflicts.

## Features

- **Real-time sync** — strokes appear on all connected clients instantly
- **CRDT-based** — conflict-free replicated data types via Yjs
- **Drawing tools** — pen, eraser, rectangle, circle
- **Color & width picker** — 10 preset colors, 5 brush sizes
- **Live cursors** — see other users' cursors with name labels
- **Room support** — each URL hash creates an independent whiteboard
- **Touch support** — works on tablets and phones
- **Auto-reconnect** — handles network drops gracefully

## Tech Stack

| Layer    | Technology                          |
|----------|-------------------------------------|
| Frontend | React 18, TypeScript, Vite          |
| Backend  | Node.js, ws (WebSocket)             |
| CRDT     | Yjs (Conflict-free Replicated Data) |
| Sync     | y-websocket                         |

## Quick Start

```bash
# Install all dependencies
npm run install:all

# Start both server and client
npm run dev
