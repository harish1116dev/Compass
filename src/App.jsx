import { useState, useEffect } from 'react';
import Onboarding from './components/Onboarding.jsx';
import Dashboard from './components/Dashboard.jsx';
import { getProfile, getTheme, saveTheme } from './utils/storage.js';

function resolveTheme(theme) {
  if (theme === 'light') return 'light';
  if (theme === 'dark') return 'dark';
  // system
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

export default function App() {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [theme, setTheme] = useState('system');
  const [resolvedTheme, setResolvedTheme] = useState('dark');

  useEffect(() => {
    const saved = getProfile();
    const savedTheme = getTheme();
    setProfile(saved);
    setTheme(savedTheme);
    setResolvedTheme(resolveTheme(savedTheme));
    setLoading(false);

    // Listen for system theme changes
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const handler = () => {
      setTheme(t => {
        if (t === 'system') setResolvedTheme(resolveTheme('system'));
        return t;
      });
    };
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const handleThemeChange = (t) => {
    setTheme(t);
    setResolvedTheme(resolveTheme(t));
    saveTheme(t);
  };

  const handleProfileUpdate = (updated) => {
    setProfile(updated);
  };

  const handleReset = () => {
    setProfile(null);
  };

  if (loading) {
    return (
      <div data-theme={resolvedTheme} style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        height: '100vh', background: 'var(--bg)',
      }}>
        <div style={{
          width: 30, height: 30,
          border: '2px solid rgba(0, 212, 255, 0.12)',
          borderTopColor: '#00D4FF',
          borderRightColor: '#7C3AED',
          borderRadius: '50%',
          animation: 'spin 0.7s linear infinite',
        }} />
      </div>
    );
  }

  return (
    <div data-theme={resolvedTheme}>
      {!profile ? (
        <Onboarding onComplete={(p) => setProfile(p)} />
      ) : (
        <Dashboard
          profile={profile}
          theme={theme}
          onThemeChange={handleThemeChange}
          onProfileUpdate={handleProfileUpdate}
          onReset={handleReset}
        />
      )}
    </div>
  );
}
