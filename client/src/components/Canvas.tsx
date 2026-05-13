import { useRef, useEffect, useCallback } from 'react';
import type { Stroke, Tool } from '../types';
import { renderAll, drawEraserCursor, cursorForTool } from '../lib/drawing';
import { generateId, getCanvasPoint, getTouchPoint } from '../lib/utils';

interface Props {
  strokes: Stroke[];
  tool: Tool;
  color: string;
  strokeWidth: number;
  userId: string;
  onStrokeComplete: (stroke: Stroke) => void;
  onCursorMove: (x: number, y: number) => void;
}

export default function Canvas({
  strokes,
  tool,
  color,
  strokeWidth,
  userId,
  onStrokeComplete,
  onCursorMove,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const drawing = useRef(false);
  const currentStroke = useRef<Stroke | null>(null);

  // Refs for latest props (avoid stale closures in event handlers)
  const strokesRef = useRef<Stroke[]>([]);
  const toolRef = useRef(tool);
  const colorRef = useRef(color);
  const widthRef = useRef(strokeWidth);
  const userIdRef = useRef(userId);
  const onCompleteRef = useRef(onStrokeComplete);
  const onCursorRef = useRef(onCursorMove);

  useEffect(() => { strokesRef.current = strokes; }, [strokes]);
  useEffect(() => { toolRef.current = tool; }, [tool]);
  useEffect(() => { colorRef.current = color; }, [color]);
  useEffect(() => { widthRef.current = strokeWidth; }, [strokeWidth]);
  useEffect(() => { userIdRef.current = userId; }, [userId]);
  useEffect(() => { onCompleteRef.current = onStrokeComplete; }, [onStrokeComplete]);
  useEffect(() => { onCursorRef.current = onCursorMove; }, [onCursorMove]);

  /* ── Core render function (always reads from refs) ── */
  const render = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || canvas.width === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.width / dpr;
    const h = canvas.height / dpr;
    renderAll(ctx, strokesRef.current, currentStroke.current, w, h);
  }, []);

  /* ── Re-render when shared strokes update ── */
  useEffect(() => {
    render();
  }, [strokes, render]);

  /* ── Canvas sizing (DPR-aware) ── */
  useEffect(() => {
    const canvas = canvasRef.current!;
    const wrapper = wrapperRef.current!;

    function resize() {
      const dpr = window.devicePixelRatio || 1;
      const rect = wrapper.getBoundingClientRect();
      const w = Math.floor(rect.width);
      const h = Math.floor(rect.height);
      if (w === 0 || h === 0) return;

      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = w + 'px';
      canvas.style.height = h + 'px';
      const ctx = canvas.getContext('2d')!;
      ctx.scale(dpr, dpr);
      render();
    }

    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, [render]);

  /* ── Mouse Handlers ── */

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      const point = getCanvasPoint(e, canvasRef.current!);
      drawing.current = true;
      currentStroke.current = {
        id: generateId(),
        tool: toolRef.current,
        points: [point],
        color: toolRef.current === 'eraser' ? '#ffffff' : colorRef.current,
        width: toolRef.current === 'eraser' ? widthRef.current * 3 : widthRef.current,
        userId: userIdRef.current,
      };
      render();
    },
    [render]
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      const canvas = canvasRef.current!;
      const point = getCanvasPoint(e, canvas);
      onCursorRef.current(point[0], point[1]);

      if (!drawing.current || !currentStroke.current) {
        // Show eraser cursor even when not drawing
        if (toolRef.current === 'eraser') {
          render();
          const ctx = canvas.getContext('2d')!;
          drawEraserCursor(ctx, point[0], point[1], widthRef.current);
        }
        return;
      }

      const s = currentStroke.current;
      if (s.tool === 'rect' || s.tool === 'circle') {
        s.points = [s.points[0], point];
      } else {
        s.points.push(point);
      }
      render();
    },
    [render]
  );

  const handleMouseUp = useCallback(() => {
    if (!drawing.current || !currentStroke.current) return;
    drawing.current = false;

    const s = currentStroke.current;
    if (s.points.length > 1 || s.tool === 'rect' || s.tool === 'circle') {
      onCompleteRef.current({ ...s, points: [...s.points] });
    }

    currentStroke.current = null;
    render();
  }, [render]);

  /* ── Touch Handlers ── */

  const handleTouchStart = useCallback(
    (e: React.TouchEvent) => {
      e.preventDefault();
      const point = getTouchPoint(e, canvasRef.current!);
      drawing.current = true;
      currentStroke.current = {
        id: generateId(),
        tool: toolRef.current,
        points: [point],
        color: toolRef.current === 'eraser' ? '#ffffff' : colorRef.current,
        width: toolRef.current === 'eraser' ? widthRef.current * 3 : widthRef.current,
        userId: userIdRef.current,
      };
      render();
    },
    [render]
  );

  const handleTouchMove = useCallback(
    (e: React.TouchEvent) => {
      e.preventDefault();
      if (!drawing.current || !currentStroke.current) return;

      const point = getTouchPoint(e, canvasRef.current!);
      onCursorRef.current(point[0], point[1]);

      const s = currentStroke.current;
      if (s.tool === 'rect' || s.tool === 'circle') {
        s.points = [s.points[0], point];
      } else {
        s.points.push(point);
      }
      render();
    },
    [render]
  );

  const handleTouchEnd = useCallback(
    (e: React.TouchEvent) => {
      e.preventDefault();
      handleMouseUp();
    },
    [handleMouseUp]
  );

  return (
    <div ref={wrapperRef} className="canvas-wrapper">
      <canvas
        ref={canvasRef}
        style={{ cursor: cursorForTool(tool) }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      />
    </div>
  );
}
