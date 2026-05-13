import { useState, useCallback } from 'react';
import Whiteboard from './components/Whiteboard';
import { randomName, randomRoom } from './lib/utils';

const PRESET_COLORS = [
  '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4',
  '#FFEAA7', '#DDA0DD', '#F1948A', '#85C1E9',
  '#82E0AA', '#F0B27A',
];

export default function App() {
  const [joined, setJoined] = useState(false);
  const [userName, setUserName] = useState(randomName);
  const [userColor, setUserColor] = useState(PRESET_COLORS[Math.floor(Math.random() * PRESET_COLORS.length)]);
  const [roomName, setRoomName] = useState(() => {
    const hash = window.location.hash.slice(1);
    return hash || randomRoom();
  });

  const handleJoin = useCallback(() => {
    const room = roomName.trim() || randomRoom();
    setRoomName(room);
    window.location.hash = room;
    setJoined(true);
  }, [roomName]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter') handleJoin();
    },
    [handleJoin]
  );

  if (joined) {
    return <Whiteboard roomName={roomName} userName={userName} userColor={userColor} />;
  }

  return (
    <div className="join-screen">
      <div className="join-card">
        <div className="join-logo">
          <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
            <rect width="48" height="48" rx="14" fill="#e94560" />
            <path
              d="M16 34L24 14L32 34"
              stroke="#fff"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <line x1="19" y1="28" x2="29" y2="28" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
        </div>

        <h1>Project Alpha</h1>
        <p className="join-subtitle">Real-time collaborative whiteboard</p>

        <div className="join-form" onKeyDown={handleKeyDown}>
          <label>
            <span>Your Name</span>
            <input
              type="text"
              value={userName}
              onChange={(e) => setUserName(e.target.value)}
              placeholder="Enter your name"
              maxLength={20}
            />
          </label>

          <label>
            <span>Room</span>
            <input
              type="text"
              value={roomName}
              onChange={(e) => setRoomName(e.target.value.replace(/\s+/g, '-'))}
              placeholder="Room name"
              maxLength={30}
            />
          </label>

          <label>
            <span>Your Color</span>
            <div className="color-picker">
              {PRESET_COLORS.map((c) => (
                <button
                  key={c}
                  className={`color-swatch${userColor === c ? ' active' : ''}`}
                  style={{ backgroundColor: c }}
                  onClick={() => setUserColor(c)}
                />
              ))}
            </div>
          </label>

          <button className="join-btn" onClick={handleJoin}>
            Join Whiteboard
          </button>
        </div>
      </div>
    </div>
  );
}
