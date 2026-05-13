import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';

export interface Connection {
  doc: Y.Doc;
  provider: WebsocketProvider;
  yStrokes: Y.Array<Record<string, any>>;
  destroy: () => void;
}

/**
 * Create a Yjs document and connect it to the WebSocket server.
 * The room name comes from the URL hash.
 */
export function createConnection(roomName: string): Connection {
  const doc = new Y.Doc();

  // Shared array of stroke objects — the core CRDT data structure
  const yStrokes = doc.getArray<Record<string, any>>('strokes');

  // Build WebSocket URL from environment or current host
  const wsUrl = import.meta.env.VITE_WS_URL || `ws://${window.location.hostname}:1234`;

  const provider = new WebsocketProvider(wsUrl, roomName, doc, {
    connect: true,
  });

  provider.on('status', (event: { status: string }) => {
    console.log(`[ws] ${event.status} — room: ${roomName}`);
  });

  provider.on('connection-error', (event: unknown) => {
    console.error('[ws] connection error:', event);
  });

  function destroy() {
    provider.awareness.setLocalState(null);
    provider.disconnect();
    provider.destroy();
    doc.destroy();
  }

  return { doc, provider, yStrokes, destroy };
}
