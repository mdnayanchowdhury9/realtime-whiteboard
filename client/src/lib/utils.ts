/**
 * Generate a unique ID for strokes
 */
export function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 9);
}

/**
 * Get canvas-space coordinates from a mouse event
 */
export function getCanvasPoint(
  e: MouseEvent | React.MouseEvent,
  canvas: HTMLCanvasElement
): [number, number] {
  const rect = canvas.getBoundingClientRect();
  return [e.clientX - rect.left, e.clientY - rect.top];
}

/**
 * Get canvas-space coordinates from a touch event
 */
export function getTouchPoint(
  e: TouchEvent | React.TouchEvent,
  canvas: HTMLCanvasElement
): [number, number] {
  const rect = canvas.getBoundingClientRect();
  const touch = e.touches[0];
  return [touch.clientX - rect.left, touch.clientY - rect.top];
}

/**
 * Random default name for new users
 */
const ADJECTIVES = ['Swift', 'Bright', 'Calm', 'Bold', 'Kind', 'Keen', 'Wild', 'Cool'];
const NOUNS = ['Fox', 'Owl', 'Bear', 'Wolf', 'Hawk', 'Lynx', 'Deer', 'Seal'];

export function randomName(): string {
  return (
    ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)] +
    ' ' +
    NOUNS[Math.floor(Math.random() * NOUNS.length)]
  );
}

/**
 * Generate a random room name for the default
 */
export function randomRoom(): string {
  const words = ['canvas', 'pixel', 'draw', 'sketch', 'paint', 'board', 'create', 'flow'];
  return (
    words[Math.floor(Math.random() * words.length)] +
    '-' +
    Math.random().toString(36).substring(2, 6)
  );
}
