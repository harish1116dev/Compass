import { useState, useRef, useEffect } from 'react';
import { updateProfileFromCheckin } from '../utils/gemini.js';
import { saveProfile } from '../utils/storage.js';
import './CheckIn.css';

export default function CheckIn({ profile, onProfileUpdate }) {
  const [phase, setPhase] = useState('prompt'); // 'prompt' | 'chatting' | 'done'
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([
    {
      from: 'compass',
      text: "That's today's briefing. Anything new happening on your end? New project, a pivot, something you've been thinking about?",
    }
  ]);
  const [updating, setUpdating] = useState(false);
  const inputRef = useRef(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    setPhase('chatting');
    setTimeout(() => inputRef.current?.focus(), 300);
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSkip = () => {
    setMessages(prev => [
      ...prev,
      { from: 'user', text: 'Nothing new today.' },
      { from: 'compass', text: "Got it. See you tomorrow! ✦" },
    ]);
    setPhase('done');
  };

  const handleSend = async () => {
    const val = input.trim();
    if (!val) return;
    setInput('');

    setMessages(prev => [...prev, { from: 'user', text: val }]);
    setUpdating(true);

    try {
      const updated = await updateProfileFromCheckin(profile.geminiApiKey, profile, val);
      saveProfile(updated);
      onProfileUpdate(updated);
      setMessages(prev => [...prev, {
        from: 'compass',
        text: "Got it — I'll factor that into tomorrow's briefing. See you in the morning! ✦",
      }]);
    } catch (e) {
      setMessages(prev => [...prev, {
        from: 'compass',
        text: `Noted! (Profile update failed silently: ${e.message}) See you tomorrow! ✦`,
      }]);
    } finally {
      setUpdating(false);
      setPhase('done');
    }
  };

  return (
    <div className="checkin" id="checkin-section">
      <div className="checkin-divider">
        <span>✦ You're all caught up ✦</span>
      </div>

      <div className="checkin-messages">
        {messages.map((msg, i) => (
          <div key={i} className={`checkin-message checkin-message--${msg.from}`}>
            {msg.from === 'compass' && <div className="checkin-avatar">✦</div>}
            <div className="checkin-bubble">{msg.text}</div>
          </div>
        ))}

        {updating && (
          <div className="checkin-message checkin-message--compass">
            <div className="checkin-avatar">✦</div>
            <div className="checkin-bubble typing-dots">
              <span /><span /><span />
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {phase === 'chatting' && !updating && (
        <div className="checkin-input-area">
          <div className="checkin-input-row">
            <input
              ref={inputRef}
              type="text"
              className="checkin-input"
              placeholder="What's new on your end..."
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSend()}
              id="checkin-input"
            />
            <button
              className="checkin-send"
              onClick={handleSend}
              disabled={!input.trim()}
              id="checkin-send-btn"
            >
              <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
                <path d="M17 10L3 3l3 7-3 7 14-7z" fill="currentColor"/>
              </svg>
            </button>
          </div>
          <button className="checkin-skip" onClick={handleSkip} id="checkin-skip-btn">
            Nothing new today →
          </button>
        </div>
      )}
    </div>
  );
}
