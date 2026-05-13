import { useEffect, useState, useCallback, useRef } from 'react';
import { createConnection, type Connection } from '../lib/connection';
import Canvas from './Canvas';
import Toolbar from './Toolbar';
import Cursors from './Cursors';
import type { Stroke, Tool, CursorData } from '../types';

interface Props {
  roomName: string;
  userName: string;
  userColor: string;
}

export default function Whiteboard({ roomName, userName, userColor }: Props) {
  const [connection, setConnection] = useState<Connection | null>(null);
  const [connected, setConnected] = useState(false);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [currentTool, setCurrentTool] = useState<Tool>('pen');
  const [currentColor, setCurrentColor] = useState(userColor);
  const [currentWidth, setCurrentWidth] = useState(3);
  const [remoteCursors, setRemoteCursors] = useState<Map<number, CursorData>>(new Map());
  const [userCount, setUserCount] = useState(1);

  // Stable local user ID for strokes
  const localUserId = useRef(
    'user-' + Date.now().toString(36) + Math.random().toString(36).substring(2, 6)
  );

  /* ── Mount: create Yjs connection ── */
  useEffect(() => {
    const conn = createConnection(roomName);
    setConnection(conn);

    // --- Observe shared strokes array ---
    const onStrokesChange = () => {
      setStrokes([...conn.yStrokes.toArray() as Stroke[]]);
    };
    conn.yStrokes.observe(onStrokesChange);

    // --- Awareness: set local user info ---
    conn.provider.awareness.setLocalStateField('user', {
      name: userName,
      color: userColor,
    });

    // --- Connection status ---
    const onStatus = (e: { status: string }) => {
      setConnected(e.status === 'connected');
    };
    conn.provider.on('status', onStatus);

    // --- Awareness: observe remote cursors ---
    const onAwareness = () => {
      const states = conn.provider.awareness.getStates();
      const cursors = new Map<number, CursorData>();

      states.forEach((state: any, clientId: number) => {
        if (clientId === conn.provider.awareness.clientID) return;
        if (state.cursor && state.user) {
          cursors.set(clientId, {
            x: state.cursor.x,
            y: state.cursor.y,
            name: state.user.name || 'Unknown',
            color: state.user.color || '#888',
          });
        }
      });

      setRemoteCursors(cursors);
      setUserCount(states.size);
    };
    conn.provider.awareness.on('change', onAwareness);

    // --- Cleanup ---
    return () => {
      conn.yStrokes.unobserve(onStrokesChange);
      conn.provider.off('status', onStatus);
      conn.provider.awareness.off('change', onAwareness);
      conn.destroy();
    };
  }, [roomName, userName, userColor]);

  /* ── Awareness: update cursor position ── */
  const updateCursor = useCallback(
    (x: number, y: number) => {
      if (!connection) return;
      connection.provider.awareness.setLocalStateField('cursor', {
        x,
        y,
        tool: currentTool,
      });
    },
    [connection, currentTool]
  );

  /* ── Add completed stroke to shared array ── */
  const addStroke = useCallback(
    (stroke: Stroke) => {
      if (!connection) return;
      connection.yStrokes.push([stroke as unknown as Record<string, any>]);
    },
    [connection]
  );

  /* ── Clear all strokes ── */
  const clearAll = useCallback(() => {
    if (!connection) return;
    if (connection.yStrokes.length > 0) {
      connection.yStrokes.delete(0, connection.yStrokes.length);
    }
  }, [connection]);

  /* ── Undo last local stroke ── */
  const undoLast = useCallback(() => {
    if (!connection || connection.yStrokes.length === 0) return;
    const arr = connection.yStrokes.toArray() as Stroke[];
    const myId = localUserId.current;
    for (let i = arr.length - 1; i >= 0; i--) {
      if (arr[i].userId === myId) {
        connection.yStrokes.delete(i, 1);
        break;
      }
    }
  }, [connection]);

  return (
    <div className="whiteboard">
      <Toolbar
        currentTool={currentTool}
        currentColor={currentColor}
        currentWidth={currentWidth}
        connected={connected}
        userCount={userCount}
        roomName={roomName}
        onToolChange={setCurrentTool}
        onColorChange={setCurrentColor}
        onWidthChange={setCurrentWidth}
        onClear={clearAll}
        onUndo={undoLast}
      />

      <div className="canvas-container">
        <Canvas
          strokes={strokes}
          tool={currentTool}
          color={currentColor}
          strokeWidth={currentWidth}
          userId={localUserId.current}
          onStrokeComplete={addStroke}
          onCursorMove={updateCursor}
        />
        <Cursors cursors={remoteCursors} />
      </div>
    </div>
  );
}
