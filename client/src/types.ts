export type Tool = 'pen' | 'eraser' | 'rect' | 'circle';

export interface Stroke {
  id: string;
  tool: Tool;
  points: [number, number][];
  color: string;
  width: number;
  userId: string;
}

export interface CursorData {
  x: number;
  y: number;
  name: string;
  color: string;
}

export interface ConnectionStatus {
  connected: boolean;
  userCount: number;
}
