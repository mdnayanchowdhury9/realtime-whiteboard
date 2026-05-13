import type { CursorData } from '../types';

interface Props {
  cursors: Map<number, CursorData>;
}

export default function Cursors({ cursors }: Props) {
  if (cursors.size === 0) return null;

  return (
    <div className="cursors-layer">
      {Array.from(cursors.entries()).map(([clientId, c]) => (
        <div
          key={clientId}
          className="remote-cursor"
          style={{ transform: `translate(${c.x}px, ${c.y}px)` }}
        >
          <svg
            width="20"
            height="22"
            viewBox="0 0 20 22"
            fill="none"
            style={{ filter: 'drop-shadow(1px 2px 2px rgba(0,0,0,0.35))' }}
          >
            <path
              d="M1 1L18 11L10.5 12.5L7 21L1 1Z"
              fill={c.color}
              stroke="#fff"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          </svg>
          <span className="cursor-label" style={{ backgroundColor: c.color }}>
            {c.name}
          </span>
        </div>
      ))}
    </div>
  );
}
