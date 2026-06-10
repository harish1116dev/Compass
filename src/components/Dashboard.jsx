import { useState, useEffect, useRef, useCallback } from 'react';
import StoryCard from './StoryCard.jsx';
import CheckIn from './CheckIn.jsx';
import Settings from './Settings.jsx';
import { fetchDailyBriefing } from '../utils/gemini.js';
import { getCachedStories, cacheStories } from '../utils/storage.js';
import './Dashboard.css';

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatDate() {
  return new Date().toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
  });
}

// Extract retry-after seconds from Gemini rate-limit error message
function extractRetrySeconds(msg) {
  const match = msg.match(/retry in ([\d.]+)s/i);
  if (match) return Math.ceil(parseFloat(match[1]));
  if (msg.toLowerCase().includes('quota') || msg.includes('429')) return 15;
  return null;
}

// Parse raw Gemini error into something human-readable
function friendlyError(msg) {
  if (
    msg.includes('quota') ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('exceeded')
  ) {
    const secs = extractRetrySeconds(msg);
    return { type: 'ratelimit', secs, text: "Too many requests in a short period. This is a temporary limit on Gemini's free tier." };
  }
  if (
    msg.includes('401') || msg.includes('403') ||
    msg.includes('API_KEY_INVALID') || msg.includes('API key not valid')
  ) {
    return { type: 'badkey', text: 'Your API key is invalid or expired. Go to Settings and update it.' };
  }
  if (msg.includes('Failed to fetch') || msg.includes('network') || msg.includes('NetworkError')) {
    return { type: 'network', text: 'Network error — check your internet connection and try again.' };
  }
  // Truncate raw dump if too long
  const short = msg.length > 120 ? msg.slice(0, 120) + '…' : msg;
  return { type: 'generic', text: short };
}

function ErrorBox({ errorMsg, onRetry }) {
  const err = friendlyError(errorMsg);
  const initialSecs = err.secs || null;
  const [countdown, setCountdown] = useState(initialSecs);
  const [autoRetried, setAutoRetried] = useState(false); // only auto-retry once
  const timerRef = useRef(null);

  useEffect(() => {
    // If already auto-retried once, never start another countdown
    if (!initialSecs || autoRetried) return;
    setCountdown(initialSecs);
    timerRef.current = setInterval(() => {
      setCountdown(c => {
        if (c <= 1) {
          clearInterval(timerRef.current);
          setAutoRetried(true);
          onRetry();
          return 0;
        }
        return c - 1;
      });
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, []); // run only on mount, not on every errorMsg change

  return (
    <div className="error-box" role="alert">
      <div className="error-icon">
        {err.type === 'ratelimit' ? '⏱' : err.type === 'badkey' ? '🔑' : '⚠'}
      </div>
      <div className="error-body">
        <strong>
          {err.type === 'ratelimit' ? 'Rate limit — your key is valid!' :
           err.type === 'badkey' ? 'Invalid API key' :
           "Couldn't load your briefing"}
        </strong>
        <p>{err.text}</p>

        {err.type === 'ratelimit' && !autoRetried && countdown !== null && countdown > 0 ? (
          <div className="error-retry-countdown">
            Auto-retrying in <span className="countdown-num">{countdown}s</span>
            <div className="countdown-bar">
              <div
                className="countdown-fill"
                style={{ width: `${(countdown / (initialSecs || 15)) * 100}%` }}
              />
            </div>
          </div>
        ) : err.type !== 'badkey' ? (
          <button className="error-retry-btn" onClick={onRetry} id="error-retry-btn">
            Try again →
          </button>
        ) : null}
      </div>
    </div>
  );
}

function SkeletonCard({ i }) {
  return (
    <div className="skeleton-card" style={{ animationDelay: `${i * 0.1}s` }}>
      <div className="skeleton-meta">
        <div className="skeleton skeleton-badge" />
        <div className="skeleton skeleton-source" />
      </div>
      <div className="skeleton skeleton-headline" />
      <div className="skeleton skeleton-headline-short" />
      <div className="skeleton skeleton-summary" />
      <div className="skeleton skeleton-summary" style={{ width: '70%' }} />
    </div>
  );
}

export default function Dashboard({ profile, theme, onThemeChange, onProfileUpdate, onReset }) {
  const [view, setView] = useState('home');
  const [briefingState, setBriefingState] = useState('idle');
  const [stories, setStories] = useState([]);
  const [readStories, setReadStories] = useState(new Set());
  const [errorMsg, setErrorMsg] = useState('');
  const [showCheckIn, setShowCheckIn] = useState(false);
  const feedEndRef = useRef(null);

  useEffect(() => {
    if (briefingState !== 'loaded' || stories.length === 0 || showCheckIn) return;
    const obs = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) setShowCheckIn(true); },
      { threshold: 0.3 }
    );
    if (feedEndRef.current) obs.observe(feedEndRef.current);
    return () => obs.disconnect();
  }, [briefingState, stories, showCheckIn]);

  const loadBriefing = useCallback(async (force = false) => {
    if (!force) {
      const cached = getCachedStories();
      if (cached) { setStories(cached); setBriefingState('loaded'); return; }
    }
    setBriefingState('loading');
    setShowCheckIn(false);
    setReadStories(new Set());
    setErrorMsg('');
    try {
      const result = await fetchDailyBriefing(profile.geminiApiKey, profile);
      setStories(Array.isArray(result) ? result : []);
      cacheStories(Array.isArray(result) ? result : []);
      setBriefingState('loaded');
    } catch (e) {
      setErrorMsg(e.message);
      setBriefingState('error');
    }
  }, [profile]);

  const markRead = (idx) => setReadStories(prev => new Set([...prev, idx]));

  return (
    <div className="dashboard">
      <header className="topbar">
        <div className="topbar-logo">
          <svg width="22" height="22" viewBox="0 0 28 28" fill="none">
            <circle cx="14" cy="14" r="12" stroke="var(--highlight)" strokeWidth="2"/>
            <circle cx="14" cy="14" r="3" fill="var(--highlight)"/>
            <path d="M14 2v4M14 22v4M2 14h4M22 14h4" stroke="var(--highlight)" strokeWidth="2" strokeLinecap="round"/>
            <path d="M14 14L9 9" stroke="var(--text-primary)" strokeWidth="1.5" strokeLinecap="round"/>
            <path d="M14 14L19 11" stroke="var(--highlight)" strokeWidth="1.5" strokeLinecap="round"/>
          </svg>
          <span className="topbar-wordmark">Compass</span>
        </div>
        <div className="topbar-actions">
          <button
            className={`topbar-btn ${view === 'home' ? 'topbar-btn--active' : ''}`}
            onClick={() => setView('home')}
            id="nav-home-btn"
          >
            Briefing
          </button>
          <button
            className={`topbar-btn ${view === 'settings' ? 'topbar-btn--active' : ''}`}
            onClick={() => setView('settings')}
            id="nav-settings-btn"
            aria-label="Settings"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="3"/>
              <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-2 2 2 2 0 01-2-2v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 01-2-2 2 2 0 012-2h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 012-2 2 2 0 012 2v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 012 2 2 2 0 01-2 2h-.09a1.65 1.65 0 00-1.51 1z"/>
            </svg>
          </button>
        </div>
      </header>

      <main className="dashboard-main">
        {view === 'settings' ? (
          <Settings
            profile={profile}
            theme={theme}
            onThemeChange={onThemeChange}
            onProfileUpdate={onProfileUpdate}
            onReset={onReset}
            onBackToHome={() => setView('home')}
          />
        ) : (
          <>
            <section className="hero" aria-label="Daily greeting">
              <p className="hero-date">{formatDate()}</p>
              <h1 className="hero-greeting">
                {getGreeting()}, <span className="hero-name">{profile.name}</span>.
              </h1>
              <p className="hero-sub">
                {briefingState === 'loaded'
                  ? `${stories.length} stories, curated for you.`
                  : 'Your personalized morning briefing, powered by Gemini.'}
              </p>

              {(briefingState === 'idle' || briefingState === 'error') && (
                <button
                  className="cta-button"
                  onClick={() => loadBriefing(true)}
                  id="fetch-briefing-btn"
                >
                  <span className="cta-icon">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <circle cx="12" cy="12" r="3"/>
                      <path d="M12 2v3M12 19v3M4.22 4.22l2.12 2.12M17.66 17.66l2.12 2.12M2 12h3M19 12h3M4.22 19.78l2.12-2.12M17.66 6.34l2.12-2.12"/>
                    </svg>
                  </span>
                  What happened today?
                </button>
              )}

              {briefingState === 'loaded' && (
                <button
                  className="cta-button cta-button--secondary"
                  onClick={() => loadBriefing(true)}
                  id="refresh-briefing-btn"
                >
                  ↻ Refresh briefing
                </button>
              )}

              {briefingState === 'error' && (
                <ErrorBox errorMsg={errorMsg} onRetry={() => loadBriefing(true)} />
              )}
            </section>

            {briefingState === 'loading' && (
              <section className="feed" aria-label="Loading stories">
                <div className="loading-label">
                  <div className="loading-spinner" />
                  <span>Searching for news relevant to you...</span>
                </div>
                <div className="stories-list">
                  {[0, 1, 2, 3, 4].map(i => <SkeletonCard key={i} i={i} />)}
                </div>
              </section>
            )}

            {briefingState === 'loaded' && stories.length > 0 && (
              <section className="feed" aria-label="Your daily briefing">
                <div className="stories-list">
                  {stories.map((story, i) => (
                    <StoryCard
                      key={i}
                      story={story}
                      index={i}
                      profile={profile}
                      isRead={readStories.has(i)}
                      onRead={() => markRead(i)}
                    />
                  ))}
                </div>
                <div ref={feedEndRef} className="feed-end-sentinel" />
                {showCheckIn && (
                  <CheckIn profile={profile} onProfileUpdate={onProfileUpdate} />
                )}
              </section>
            )}

            {briefingState === 'loaded' && stories.length === 0 && (
              <div className="empty-state">
                <p>No stories found. Try refreshing or updating your profile.</p>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
