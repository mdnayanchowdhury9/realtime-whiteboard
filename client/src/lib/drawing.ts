import type { Stroke } from '../types';

/**
 * Full render pass: clear → grid → strokes → in-progress stroke.
 */
export function renderAll(
  ctx: CanvasRenderingContext2D,
  strokes: Stroke[],
  inProgress: Stroke | null,
  w: number,
  h: number
): void {
  ctx.clearRect(0, 0, w, h);

  // White canvas background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);

  // Subtle dot grid
  drawDotGrid(ctx, w, h);

  // Completed strokes
  for (const stroke of strokes) {
    renderStroke(ctx, stroke);
  }

  // Currently-drawing stroke (not yet in shared state)
  if (inProgress && inProgress.points.length > 0) {
    renderStroke(ctx, inProgress);
  }
}

/* ─── Grid ────────────────────────────────── */

function drawDotGrid(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number
): void {
  ctx.save();
  ctx.fillStyle = '#e0e0e0';
  const step = 24;
  for (let x = step; x < w; x += step) {
    for (let y = step; y < h; y += step) {
      ctx.beginPath();
      ctx.arc(x, y, 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/* ─── Stroke Router ────────────────────────── */

function renderStroke(ctx: CanvasRenderingContext2D, stroke: Stroke): void {
  switch (stroke.tool) {
    case 'pen':
      renderPen(ctx, stroke);
      break;
    case 'eraser':
      renderEraser(ctx, stroke);
      break;
    case 'rect':
      renderRect(ctx, stroke);
      break;
    case 'circle':
      renderCircle(ctx, stroke);
      break;
  }
}

/* ─── Pen (smooth quadratic curves) ────────── */

function renderPen(ctx: CanvasRenderingContext2D, s: Stroke): void {
  const { points, color, width: lw } = s;
  if (points.length === 0) return;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();

  if (points.length === 1) {
    // Single dot
    ctx.arc(points[0][0], points[0][1], lw / 2, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  } else if (points.length === 2) {
    ctx.moveTo(points[0][0], points[0][1]);
    ctx.lineTo(points[1][0], points[1][1]);
    ctx.stroke();
  } else {
    // Smooth curve through midpoints
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length - 1; i++) {
      const mx = (points[i][0] + points[i + 1][0]) / 2;
      const my = (points[i][1] + points[i + 1][1]) / 2;
      ctx.quadraticCurveTo(points[i][0], points[i][1], mx, my);
    }
    const last = points[points.length - 1];
    ctx.lineTo(last[0], last[1]);
    ctx.stroke();
  }

  ctx.restore();
}

/* ─── Eraser (draws white) ─────────────────── */

function renderEraser(ctx: CanvasRenderingContext2D, s: Stroke): void {
  const { points, width: lw } = s;
  if (points.length === 0) return;

  ctx.save();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = lw * 3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i][0], points[i][1]);
  }
  ctx.stroke();
  ctx.restore();
}

/* ─── Rectangle ────────────────────────────── */

function renderRect(ctx: CanvasRenderingContext2D, s: Stroke): void {
  const { points, color, width: lw } = s;
  if (points.length < 2) return;

  const [x1, y1] = points[0];
  const [x2, y2] = points[points.length - 1];

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineJoin = 'round';
  ctx.strokeRect(
    Math.min(x1, x2),
    Math.min(y1, y2),
    Math.abs(x2 - x1),
    Math.abs(y2 - y1)
  );
  ctx.restore();
}

/* ─── Ellipse ──────────────────────────────── */

function renderCircle(ctx: CanvasRenderingContext2D, s: Stroke): void {
  const { points, color, width: lw } = s;
  if (points.length < 2) return;

  const [x1, y1] = points[0];
  const [x2, y2] = points[points.length - 1];

  const cx = (x1 + x2) / 2;
  const cy = (y1 + y2) / 2;
  const rx = Math.abs(x2 - x1) / 2;
  const ry = Math.abs(y2 - y1) / 2;

  if (rx < 1 && ry < 1) return;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx || 1, ry || 1, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/* ─── Eraser Cursor Preview ────────────────── */

export function drawEraserCursor(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number
): void {
  ctx.save();
  ctx.strokeStyle = '#aaa';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.arc(x, y, size * 1.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

/* ─── Cursor Style ─────────────────────────── */

export function cursorForTool(tool: string): string {
  switch (tool) {
    case 'pen':
      return 'crosshair';
    case 'eraser':
      return 'none';
    case 'rect':
      return 'crosshair';
    case 'circle':
      return 'crosshair';
    default:
      return 'default';
  }
}
