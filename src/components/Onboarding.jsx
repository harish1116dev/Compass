import { useState, useEffect, useRef } from 'react';
import { saveProfile as saveToStorage } from '../utils/storage.js';
import './Onboarding.css';

const QUESTIONS = [
  {
    id: 'name',
    from: 'compass',
    text: "Hey! I'm Compass — your personal morning briefing.\n\nTo make sure I show you news that's actually useful, let me ask you a few quick things.\n\nWhat's your name?",
    placeholder: 'Your first name...',
    validate: v => v.trim().length >= 1,
    // Smart extraction: "i'm Harish" → "Harish", "my name is John" → "John"
    extract: v => {
      const t = v.trim();
      // Try "my name is X" or "i'm X" or "i am X" or "call me X"
      const patterns = [
        /(?:my name is|i'm|i am|call me|name's|it's|its)\s+([A-Za-z]+(?:\s+[A-Za-z]+)?)/i,
      ];
      for (const p of patterns) {
        const m = t.match(p);
        if (m) return m[1].trim();
      }
      // If single/two word answer, just capitalize it
      const words = t.split(/\s+/);
      if (words.length <= 3) {
        // Return last meaningful word capitalized
        const name = words[words.length - 1];
        return name.charAt(0).toUpperCase() + name.slice(1);
      }
      return t;
    },
  },
  {
    id: 'role',
    from: 'compass',
    getText: (profile) => `Nice to meet you, ${profile.name}! What do you do?\n\nTell me in your own words — no need to pick a category.`,
    placeholder: 'e.g. I\'m a developer building a startup, or I\'m an HR manager...',
    validate: v => v.trim().length >= 3,
  },
  {
    id: 'projects',
    from: 'compass',
    text: "That's a great combination. What are you currently working on or focused on?\n\nCould be projects, goals, something you're exploring — whatever's top of mind.",
    placeholder: 'e.g. Building a geo-based deals app, exploring EV infrastructure...',
    validate: v => v.trim().length >= 3,
  },
  {
    id: 'topics',
    from: 'compass',
    text: "Any specific topics you always want to stay on top of — even if they're not directly related to your work?",
    placeholder: 'e.g. Indian startup scene, AI tools, climate tech...',
    validate: v => v.trim().length >= 2,
  },
  {
    id: 'geography',
    from: 'compass',
    text: "What's your primary geography? Where are you based, or where do you care about most?",
    placeholder: 'e.g. India — with global context, or New York with US focus...',
    validate: v => v.trim().length >= 2,
  },
  {
    id: 'apiKey',
    from: 'compass',
    getText: () => `Perfect. Last thing — paste your free Gemini API key below and we're ready to go.\n\n🔑 Get one free at aistudio.google.com — takes 2 minutes with any Google account.`,
    placeholder: 'AIza...',
    validate: v => v.trim().length > 15,
    isMono: true,
    isApiKey: true,
  },
];

export default function Onboarding({ onComplete }) {
  const [messages, setMessages] = useState([]);
  const [currentQ, setCurrentQ] = useState(0);
  const [input, setInput] = useState('');
  const [profile, setProfile] = useState({});
  const [validating, setValidating] = useState(false);
  const [error, setError] = useState('');
  const [showInput, setShowInput] = useState(false);
  const [showApiGuide, setShowApiGuide] = useState(false);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  // Type first message
  useEffect(() => {
    const q = QUESTIONS[0];
    setTimeout(() => {
      setMessages([{ from: 'compass', text: q.text, id: 0 }]);
      setTimeout(() => setShowInput(true), 600);
    }, 400);
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    if (showInput) inputRef.current?.focus();
  }, [messages, showInput]);

  const handleSend = async () => {
    const val = input.trim();
    const q = QUESTIONS[currentQ];
    if (!q.validate(val)) {
      setError('Please enter a valid response');
      return;
    }
    setError('');

    // Add user message
    const userMsg = { from: 'user', text: val, id: Date.now() };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setShowInput(false);

    // Build updated profile
    let updatedProfile = { ...profile };
    if (q.id === 'name') updatedProfile.name = q.extract ? q.extract(val) : val;
    else if (q.id === 'role') updatedProfile.role = val;
    else if (q.id === 'projects') {
      updatedProfile.currentProjects = val.split(',').map(s => s.trim()).filter(Boolean);
    } else if (q.id === 'topics') {
      updatedProfile.trackedTopics = val.split(',').map(s => s.trim()).filter(Boolean);
    } else if (q.id === 'geography') updatedProfile.geography = val;
    else if (q.id === 'apiKey') updatedProfile.geminiApiKey = val;

    setProfile(updatedProfile);

    // API key — save immediately, validate on first briefing fetch
    if (q.isApiKey) {
      saveToStorage(updatedProfile);
      setValidating(true);
      setTimeout(() => {
        setMessages(prev => [...prev, {
          from: 'compass',
          text: `You're all set, ${updatedProfile.name}! 🎉\n\nYour morning briefing is ready. I'll search for news relevant to your work and interests every time you ask.\n\nLet's go. ✦`,
          id: Date.now(),
        }]);
        setTimeout(() => onComplete(updatedProfile), 1600);
      }, 300);
      return;
    }

    // Move to next question
    const next = currentQ + 1;
    if (next < QUESTIONS.length) {
      const nextQ = QUESTIONS[next];
      const text = nextQ.getText ? nextQ.getText(updatedProfile) : nextQ.text;
      setTimeout(() => {
        setMessages(prev => [...prev, { from: 'compass', text, id: Date.now() }]);
        setCurrentQ(next);
        setTimeout(() => setShowInput(true), 400);
      }, 500);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const q = QUESTIONS[currentQ];

  return (
    <div className="onboarding">
      <div className="onboarding-bg" aria-hidden="true" />
      <div className="onboarding-header">
        <div className="compass-logo">
          <div className="compass-logo-icon">
            <div className="compass-logo-ring-outer" />
            <div className="compass-logo-orbit">
              <div className="compass-logo-orbit-dot" />
            </div>
            <svg width="24" height="24" viewBox="0 0 28 28" fill="none">
              <circle cx="14" cy="14" r="10" stroke="url(#obGrad)" strokeWidth="1.5" />
              <circle cx="14" cy="14" r="2.5" fill="url(#obGrad)" />
              <path d="M14 5L16 13H12L14 5Z" fill="url(#obGrad)" />
              <path d="M14 23L12 15H16L14 23Z" fill="rgba(255,255,255,0.2)" />
              <path d="M14 3v2M14 23v2M3 14h2M23 14h2" stroke="url(#obGrad)" strokeWidth="1.5" strokeLinecap="round" opacity="0.5" />
              <defs>
                <linearGradient id="obGrad" x1="0" y1="0" x2="28" y2="28" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#00D4FF" />
                  <stop offset="1" stopColor="#7C3AED" />
                </linearGradient>
              </defs>
            </svg>
          </div>
          <span>Compass</span>
        </div>
      </div>

      <div className="onboarding-messages">
        {messages.map((msg, i) => (
          <div
            key={msg.id}
            className={`message message--${msg.from} ${msg.isError ? 'message--error' : ''}`}
            style={{ animationDelay: `${i * 0.05}s` }}
          >
            {msg.from === 'compass' && (
              <div className="message-avatar">✦</div>
            )}
            <div className="message-bubble">
              {msg.text.split('\n').map((line, j) => (
                <span key={j}>
                  {line}
                  {j < msg.text.split('\n').length - 1 && <br />}
                </span>
              ))}
            </div>
          </div>
        ))}

        {validating && (
          <div className="message message--compass">
            <div className="message-avatar">✦</div>
            <div className="message-bubble typing">
              <span className="dot" /><span className="dot" /><span className="dot" />
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {showInput && !validating && (
        <div className="onboarding-input-area">
          {error && <div className="onboarding-error">{error}</div>}
          
          {q.isApiKey && showApiGuide && <ApiGuide />}
          
          <div className="onboarding-input-row">
            <input
              ref={inputRef}
              type={q.isApiKey ? 'password' : 'text'}
              className={`onboarding-input ${q.isMono ? 'mono' : ''}`}
              placeholder={q.placeholder}
              value={input}
              onChange={e => { setInput(e.target.value); setError(''); }}
              onKeyDown={handleKeyDown}
              id={`onboarding-input-${q.id}`}
            />
            <button
              className="onboarding-send"
              onClick={handleSend}
              disabled={!q.validate(input)}
              id="onboarding-send-btn"
              aria-label="Send"
            >
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <path d="M17 10L3 3l3 7-3 7 14-7z" fill="currentColor"/>
              </svg>
            </button>
          </div>
          <div className="onboarding-hint">Press Enter to send</div>
          
          {q.isApiKey && (
            <button 
              className="api-guide-toggle" 
              onClick={() => setShowApiGuide(!showApiGuide)}
              id="api-guide-toggle-btn"
            >
              {showApiGuide ? '▼ Hide' : '▶ How to get API?'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function ApiGuide() {
  return (
    <div className="api-guide">
      <div className="api-guide-header">📝 How to Get Your Free Gemini API Key</div>
      
      <div className="api-guide-steps">
        <div className="guide-step">
          <div className="step-number">1</div>
          <div className="step-content">
            <strong>Go to Google AI Studio</strong>
            <p>Open this link in your browser: <a href="https://aistudio.google.com" target="_blank" rel="noopener noreferrer" className="guide-link">aistudio.google.com</a></p>
          </div>
        </div>
        
        <div className="guide-step">
          <div className="step-number">2</div>
          <div className="step-content">
            <strong>Sign in with Google</strong>
            <p>Click <strong>"Sign in with Google"</strong> (top right). Use any Google account (Gmail, Google Drive, etc.)</p>
          </div>
        </div>
        
        <div className="guide-step">
          <div className="step-number">3</div>
          <div className="step-content">
            <strong>Click "Get API Key"</strong>
            <p>In the left sidebar, you'll see a blue <strong>"Get API Key"</strong> button. Click it.</p>
          </div>
        </div>
        
        <div className="guide-step">
          <div className="step-number">4</div>
          <div className="step-content">
            <strong>Choose or create a project</strong>
            <p>Select <strong>"Create new project"</strong> and give it any name (e.g., "Compass News").</p>
          </div>
        </div>
        
        <div className="guide-step">
          <div className="step-number">5</div>
          <div className="step-content">
            <strong>Copy your API key</strong>
            <p>A new window will show your API key. It looks like: <code>AIza...</code></p>
            <p>Click <strong>"Copy"</strong> (or select and copy manually).</p>
          </div>
        </div>
        
        <div className="guide-step">
          <div className="step-number">6</div>
          <div className="step-content">
            <strong>Paste it here</strong>
            <p>Come back here and paste the key in the input box above. Done! ✓</p>
          </div>
        </div>
      </div>
      
      <div className="api-guide-note">
        <strong>💡 Note:</strong> The free API key has limits (500 requests per day). That's enough for daily news briefings. If you need more, you can add a credit card in AI Studio for higher limits.
      </div>
    </div>
  );
}
