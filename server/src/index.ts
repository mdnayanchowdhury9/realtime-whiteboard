import http from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import * as Y from 'yjs';

/* ═══════════════════════════════════════════════════════════
   Project Alpha — WebSocket Server

   Self-contained Yjs sync server. Speaks the same binary
   protocol as y-websocket so the client's WebsocketProvider
   works without any changes.
   ═══════════════════════════════════════════════════════════ */

const PORT = Number(process.env.PORT) || 1234;

/* ─── Variable-length integer encoding (matches lib0) ─── */

function writeVarUint(arr: number[], v: number): void {
  while (v > 0b01111111) {
    arr.push((v & 0b01111111) | 0b10000000);
    v >>>= 7;
  }
  arr.push(v);
}

function readVarUint(buf: Uint8Array, pos: { v: number }): number {
  let result = 0;
  let shift = 0;
  let byte: number;
  do {
    byte = buf[pos.v++];
    result |= (byte & 0b01111111) << shift;
    shift += 7;
  } while (byte & 0b10000000);
  return result;
}

function writeVarUint8Array(arr: number[], bytes: Uint8Array): void {
  writeVarUint(arr, bytes.length);
  for (let i = 0; i < bytes.length; i++) arr.push(bytes[i]);
}

function readVarUint8Array(buf: Uint8Array, pos: { v: number }): Uint8Array {
  const len = readVarUint(buf, pos);
  const result = buf.slice(pos.v, pos.v + len);
  pos.v += len;
  return result;
}

function writeVarString(arr: number[], str: string): void {
  writeVarUint8Array(arr, new TextEncoder().encode(str));
}

function readVarString(buf: Uint8Array, pos: { v: number }): string {
  return new TextDecoder().decode(readVarUint8Array(buf, pos));
}

/* ─── Protocol constants (matches y-websocket) ─── */

const MSG_SYNC = 0;
const MSG_AWARENESS = 1;

const SYNC_STEP1 = 0;
const SYNC_STEP2 = 1;
const SYNC_UPDATE = 2;

/* ─── Message builders ─── */

function packSync(subType: number, payload: Uint8Array): Uint8Array {
  const buf: number[] = [];
  writeVarUint(buf, MSG_SYNC);
  writeVarUint(buf, subType);
  writeVarUint8Array(buf, payload);
  return new Uint8Array(buf);
}

function packAwareness(payload: Uint8Array): Uint8Array {
  const buf: number[] = [];
  writeVarUint(buf, MSG_AWARENESS);
  writeVarUint8Array(buf, payload);
  return new Uint8Array(buf);
}

function buildAwarenessState(states: Map<number, { json: string; clock: number }>): Uint8Array {
  const buf: number[] = [];
  writeVarUint(buf, states.size);
  states.forEach((state, clientId) => {
    writeVarUint(buf, clientId);
    writeVarUint(buf, state.clock);
    writeVarUint(buf, 1); // hasData = true
    writeVarString(buf, state.json);
  });
  return new Uint8Array(buf);
}

function buildAwarenessRemoval(entries: Array<{ clientId: number; clock: number }>): Uint8Array {
  const buf: number[] = [];
  writeVarUint(buf, entries.length);
  for (const e of entries) {
    writeVarUint(buf, e.clientId);
    writeVarUint(buf, e.clock);
    writeVarUint(buf, 0); // hasData = false → removal
  }
  return new Uint8Array(buf);
}

/* ─── Buffer → Uint8Array helper ─── */

function toUint8(raw: any): Uint8Array | null {
  if (Buffer.isBuffer(raw)) {
    return new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength);
  }
  if (raw instanceof ArrayBuffer) {
    return new Uint8Array(raw);
  }
  return null;
}

/* ─── Room management ─── */

interface Room {
  doc: Y.Doc;
  clients: Map<WebSocket, Set<number>>;
  awareness: Map<number, { json: string; clock: number }>;
}

const rooms = new Map<string, Room>();

function getOrCreateRoom(name: string): Room {
  let room = rooms.get(name);
  if (room) return room;

  const doc = new Y.Doc();
  room = { doc, clients: new Map(), awareness: new Map() };

  // When the doc changes, broadcast to all other clients
  doc.on('update', (update: Uint8Array, origin: any) => {
    if (!room) return;
    const msg = packSync(SYNC_UPDATE, update);
    for (const [ws] of room.clients) {
      if (ws !== origin && ws.readyState === WebSocket.OPEN) {
        try {
          ws.send(msg);
        } catch (_) {
          /* ignore send errors */
        }
      }
    }
  });

  rooms.set(name, room);
  console.log(`[room+] "${name}"`);
  return room;
}

function tryDestroyRoom(name: string): void {
  const room = rooms.get(name);
  if (!room || room.clients.size > 0) return;
  room.doc.destroy();
  rooms.delete(name);
  console.log(`[room-] "${name}"`);
}

/* ─── Broadcast helper ─── */

function sendTo(ws: WebSocket, data: Uint8Array): void {
  if (ws.readyState === WebSocket.OPEN) {
    try {
      ws.send(data);
    } catch (_) {
      /* ignore */
    }
  }
}

function broadcast(room: Room, data: Uint8Array, exclude?: WebSocket): void {
  for (const [ws] of room.clients) {
    if (ws !== exclude) sendTo(ws, data);
  }
}

/* ─── Connection handler ─── */

function handleConnection(ws: WebSocket, req: http.IncomingMessage): void {
  const url = req.url || '/';
  const roomName = decodeURIComponent(url.slice(1).split('?')[0] || 'default');
  const room = getOrCreateRoom(roomName);

  room.clients.set(ws, new Set());

  // 1) Send sync step 1 — ask client for its state
  const sv = Y.encodeStateVector(room.doc);
  sendTo(ws, packSync(SYNC_STEP1, sv));

  // 2) Send full awareness state so the new client knows who's here
  if (room.awareness.size > 0) {
    sendTo(ws, packAwareness(buildAwarenessState(room.awareness)));
  }

  console.log(`[conn+] room="${roomName}" clients=${room.clients.size}`);

  /* ── Incoming messages ── */

  ws.on('message', (raw: any, isBinary: boolean) => {
    if (!isBinary) return;
    const data = toUint8(raw);
    if (!data || data.length === 0) return;

    try {
      const pos = { v: 0 };
      const msgType = readVarUint(data, pos);

      /* ── Sync message ── */
      if (msgType === MSG_SYNC) {
        const syncType = readVarUint(data, pos);
        const payload = readVarUint8Array(data, pos);

        switch (syncType) {
          case SYNC_STEP1: {
            // Client sent its state vector — reply with everything it's missing
            const update = Y.encodeStateAsUpdate(room.doc, payload);
            sendTo(ws, packSync(SYNC_STEP2, update));
            break;
          }
          case SYNC_STEP2:
          case SYNC_UPDATE: {
            // Client sent state or incremental update — apply it
            Y.applyUpdate(room.doc, payload, ws);
            break;
          }
        }
      }

      /* ── Awareness message ── */
      if (msgType === MSG_AWARENESS) {
        const payload = readVarUint8Array(data, pos);
        const apos = { v: 0 };
        const count = readVarUint(payload, apos);

        for (let i = 0; i < count; i++) {
          const clientId = readVarUint(payload, apos);
          const clock = readVarUint(payload, apos);
          const hasData = readVarUint(payload, apos);

          if (hasData) {
            const json = readVarString(payload, apos);
            room.awareness.set(clientId, { json, clock });

            // Track which awareness IDs belong to this connection
            let owned = room.clients.get(ws);
            if (!owned) {
              owned = new Set();
              room.clients.set(ws, owned);
            }
            owned.add(clientId);
          } else {
            room.awareness.delete(clientId);
          }
        }

        // Forward the raw awareness payload to everyone else
        broadcast(room, packAwareness(payload), ws);
      }
    } catch (err) {
      console.error('[err]', (err as Error).message);
    }
  });

  /* ── Disconnect ── */

  ws.on('close', () => {
    const ownedIds = room.clients.get(ws);

    if (ownedIds && ownedIds.size > 0) {
      const removals: Array<{ clientId: number; clock: number }> = [];

      for (const clientId of ownedIds) {
        const state = room.awareness.get(clientId);
        removals.push({ clientId, clock: (state?.clock ?? 0) + 1 });
        room.awareness.delete(clientId);
      }

      // Broadcast awareness removal to remaining clients
      broadcast(room, packAwareness(buildAwarenessRemoval(removals)));
    }

    room.clients.delete(ws);
    console.log(`[conn-] room="${roomName}" clients=${room.clients.size}`);

    // Clean up empty rooms after 30 seconds
    setTimeout(() => tryDestroyRoom(roomName), 30000);
  });

  ws.on('error', (err) => {
    console.error('[ws]', err.message);
  });
}

/* ─── Start ─── */

const server = http.createServer((_req, res) => {
  res.writeHead(200, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
  });
  res.end(JSON.stringify({ status: 'ok', service: 'project-alpha' }));
});

const wss = new WebSocketServer({ server });
wss.on('connection', handleConnection);

server.listen(PORT, () => {
  console.log('');
  console.log('  \x1b[36mProject Alpha\x1b[0m \u2014 WebSocket Server');
  console.log(`  Listening on \x1b[33mws://localhost:${PORT}\x1b[0m`);
  console.log(`  Rooms:        ws://localhost:${PORT}/<room-name>`);
  console.log('');
});
