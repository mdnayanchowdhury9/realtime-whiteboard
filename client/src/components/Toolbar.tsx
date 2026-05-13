import { useState } from 'react';
import type { Tool } from '../types';

const TOOLS: { tool: Tool; icon: string; label: string }[] = [
  { tool: 'pen', icon: '\u270F\uFE0F', label: 'Pen' },
  { tool: 'eraser', icon: '\uD83E\uDDF9', label: 'Eraser' },
  { tool: 'rect', icon: '\u2B1C', label: 'Rect' },
  { tool: 'circle', icon: '\u2B55', label: 'Circle' },
];

const COLORS = [
  '#1a1a1a', '#e94560', '#0f3460', '#2ecc71',
  '#f39c12', '#9b59b6', '#1abc9c', '#e74c3c',
  '#3498db', '#e67e22',
];

const WIDTHS = [2, 3, 5, 8, 12];

interface Props {
  currentTool: Tool;
  currentColor: string;
  currentWidth: number;
  connected: boolean;
  userCount: number;
  roomName: string;
  onToolChange: (t: Tool) => void;
  onColorChange: (c: string) => void;
  onWidthChange: (w: number) => void;
  onClear: () => void;
  onUndo: () => void;
}

export default function Toolbar({
  currentTool, currentColor, currentWidth,
  connected, userCount, roomName,
  onToolChange, onColorChange, onWidthChange,
  onClear, onUndo,
}: Props) {
  const [copied, setCopied] = useState(false);

  const copyLink = () => {
    navigator.clipboard.writeText(window.location.href).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  return (
    <div className="toolbar">
      {/* Left: tools, colors, sizes, actions */}
      <div className="toolbar-section">
        <div className="toolbar-group">
          {TOOLS.map(({ tool, icon, label }) => (
            <button
              key={tool}
              className={`tool-btn${currentTool === tool ? ' active' : ''}`}
              onClick={() => onToolChange(tool)}
              title={label}
            >
              <span className="tool-icon">{icon}</span>
              <span className="tool-label">{label}</span>
            </button>
          ))}
        </div>

        <div className="toolbar-divider" />

        <div className="toolbar-group">
          <span className="toolbar-label">Color</span>
          <div className="color-swatches">
            {COLORS.map((c) => (
              <button
                key={c}
                className={`swatch${currentColor === c ? ' active' : ''}`}
                style={{ backgroundColor: c }}
                onClick={() => onColorChange(c)}
              />
            ))}
          </div>
        </div>

        <div className="toolbar-divider" />

        <div className="toolbar-group">
          <span className="toolbar-label">Size</span>
          <div className="width-options">
            {WIDTHS.map((w) => (
              <button
                key={w}
                className={`width-btn${currentWidth === w ? ' active' : ''}`}
                onClick={() => onWidthChange(w)}
                title={`${w}px`}
              >
                <span
                  className="width-dot"
                  style={{
                    width: Math.max(w * 1.8, 5),
                    height: Math.max(w * 1.8, 5),
                    backgroundColor: currentColor,
                  }}
                />
              </button>
            ))}
          </div>
        </div>

        <div className="toolbar-divider" />

        <div className="toolbar-group">
          <button className="action-btn" onClick={onUndo} title="Undo last stroke">
            {'\u21A9'} Undo
          </button>
          <button className="action-btn danger" onClick={onClear} title="Clear entire canvas">
            {'\u2715'} Clear
          </button>
        </div>
      </div>

      {/* Right: room info */}
      <div className="toolbar-section">
        <button
          className="action-btn"
          onClick={copyLink}
          title="Copy room link"
        >
          {copied ? '\u2713 Copied!' : '\uD83D\uDD17 Share'}
        </button>
        <div className="room-info">
          <span className={`status-dot${connected ? ' online' : ' offline'}`} />
          <span className="room-name">#{roomName}</span>
          <span className="user-badge">{userCount} online</span>
        </div>
      </div>
    </div>
  );
}
