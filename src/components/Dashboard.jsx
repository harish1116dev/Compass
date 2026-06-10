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
  const short = msg.length > 120 ? msg.slice(0, 120) + '…' : msg;
  return { type: 'generic', text: short };
}

function ErrorBox({ errorMsg, onRetry }) {
  const err = friendlyError(errorMsg);
  const initialSecs = err.secs || null;
  const [countdown, setCountdown] = useState(initialSecs);
  const [autoRetried, setAutoRetried] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => {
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
  }, []);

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
      <div className="skeleton skeleton-summary" style={{ width: '72%' }} />
    </div>
  );
}

// 3D Star field with parallax effect
function StarField() {
  const canvasRef = useRef(null);
  const starsRef = useRef([]);
  const animRef = useRef(null);
  const mouseRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let width = window.innerWidth;
    let height = window.innerHeight;

    canvas.width = width;
    canvas.height = height;

    // Create 3D stars
    const N = 180;
    starsRef.current = Array.from({ length: N }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      z: Math.random(),         // depth (0=far, 1=near)
      baseX: Math.random() * width,
      baseY: Math.random() * height,
      opacity: Math.random() * 0.7 + 0.2,
      twinklePhase: Math.random() * Math.PI * 2,
      twinkleSpeed: 0.01 + Math.random() * 0.02,
    }));

    const onResize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width;
      canvas.height = height;
    };

    const onMouse = (e) => {
      mouseRef.current = {
        x: (e.clientX / width - 0.5) * 2,
        y: (e.clientY / height - 0.5) * 2,
      };
    };

    window.addEventListener('resize', onResize);
    window.addEventListener('mousemove', onMouse);

    let t = 0;
    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      t += 0.016;

      starsRef.current.forEach(star => {
        // Parallax offset based on depth
        const px = star.baseX + mouseRef.current.x * star.z * 20;
        const py = star.baseY + mouseRef.current.y * star.z * 20;

        // Wrap
        const sx = ((px % width) + width) % width;
        const sy = ((py % height) + height) % height;

        // Twinkle
        const twinkle = 0.5 + 0.5 * Math.sin(t * star.twinkleSpeed * 60 + star.twinklePhase);
        const alpha = star.opacity * (0.5 + 0.5 * twinkle);
        const radius = 0.6 + star.z * 1.6;

        ctx.beginPath();
        ctx.arc(sx, sy, radius, 0, Math.PI * 2);

        // Color variation — some stars are blue-ish, some violet, most white
        const hue = star.z > 0.7 ? 200 : star.z > 0.4 ? 270 : 0;
        const sat = star.z > 0.4 ? 60 : 0;
        ctx.fillStyle = `hsla(${hue}, ${sat}%, 95%, ${alpha})`;
        ctx.fill();

        // Glow for bright stars
        if (star.z > 0.75 && twinkle > 0.7) {
          const grd = ctx.createRadialGradient(sx, sy, 0, sx, sy, radius * 4);
          grd.addColorStop(0, `hsla(200, 80%, 80%, ${alpha * 0.4})`);
          grd.addColorStop(1, 'transparent');
          ctx.beginPath();
          ctx.arc(sx, sy, radius * 4, 0, Math.PI * 2);
          ctx.fillStyle = grd;
          ctx.fill();
        }
      });

      animRef.current = requestAnimationFrame(draw);
    };

    draw();

    return () => {
      cancelAnimationFrame(animRef.current);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('mousemove', onMouse);
    };
  }, []);

  return <canvas ref={canvasRef} className="star-canvas" aria-hidden="true" />;
}

// Animated compass logo SVG
function CompassLogo({ size = 26 }) {
  return (
    <div className="logo-icon-wrapper">
      <div className="logo-ring" />
      <div className="logo-ring-outer">
        <div className="logo-orbit-dot" />
      </div>
      <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
        <circle cx="14" cy="14" r="10" stroke="url(#logoGrad)" strokeWidth="1.5" />
        <circle cx="14" cy="14" r="2.5" fill="url(#logoGrad)" />
        {/* North needle */}
        <path d="M14 5L16 13H12L14 5Z" fill="url(#logoGrad)" />
        {/* South needle */}
        <path d="M14 23L12 15H16L14 23Z" fill="rgba(255,255,255,0.25)" />
        {/* Tick marks */}
        <path d="M14 3v2M14 23v2M3 14h2M23 14h2" stroke="url(#logoGrad)" strokeWidth="1.5" strokeLinecap="round" opacity="0.6" />
        <defs>
          <linearGradient id="logoGrad" x1="0" y1="0" x2="28" y2="28" gradientUnits="userSpaceOnUse">
            <stop stopColor="#00D4FF" />
            <stop offset="1" stopColor="#7C3AED" />
          </linearGradient>
        </defs>
      </svg>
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
      <StarField />

      <header className="topbar">
        <div className="topbar-logo">
          <CompassLogo size={24} />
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
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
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
                  ? `${stories.length} stories curated across the universe for you.`
                  : 'Your AI-powered daily briefing, tuned to your world.'}
              </p>

              {(briefingState === 'idle' || briefingState === 'error') && (
                <button
                  className="cta-button"
                  onClick={() => loadBriefing(true)}
                  id="fetch-briefing-btn"
                >
                  <span className="cta-icon">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>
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
                  <span>Scanning the signal for you...</span>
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
                <p>No signals detected. Try refreshing or updating your profile.</p>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
