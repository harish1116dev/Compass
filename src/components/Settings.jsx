import { useState } from 'react';
import { saveProfile, clearProfile, saveTheme } from '../utils/storage.js';
import './Settings.css';

export default function Settings({ profile, theme, onProfileUpdate, onThemeChange, onReset, onBackToHome }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    name: profile.name || '',
    role: profile.role || '',
    currentProjects: (profile.currentProjects || []).join(', '),
    trackedTopics: (profile.trackedTopics || []).join(', '),
    geography: profile.geography || '',
    geminiApiKey: profile.geminiApiKey || '',
  });
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    const updated = {
      ...profile,
      name: form.name.trim(),
      role: form.role.trim(),
      currentProjects: form.currentProjects.split(',').map(s => s.trim()).filter(Boolean),
      trackedTopics: form.trackedTopics.split(',').map(s => s.trim()).filter(Boolean),
      geography: form.geography.trim(),
      geminiApiKey: form.geminiApiKey.trim(),
    };
    saveProfile(updated);
    onProfileUpdate(updated);
    setEditing(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleTheme = (t) => {
    saveTheme(t);
    onThemeChange(t);
  };

  const handleReset = () => {
    if (window.confirm('This will delete your profile and all cached data. Are you sure?')) {
      clearProfile();
      onReset();
    }
  };

  return (
    <div className="settings" id="settings-panel">
      <div className="settings-section">
        <div className="settings-section-header">
          <button className="settings-back-btn" onClick={onBackToHome} id="settings-back-btn" aria-label="Back to briefing">
            ← Back to Briefing
          </button>
          <h2>Your Profile</h2>
          {!editing && (
            <button className="settings-edit-btn" onClick={() => setEditing(true)} id="settings-edit-btn">
              Edit
            </button>
          )}
        </div>

        {saved && <div className="settings-saved">✓ Profile saved</div>}

        {editing ? (
          <div className="settings-form">
            <FormField label="Name" id="settings-name">
              <input
                id="settings-name"
                type="text"
                className="settings-input"
                value={form.name}
                onChange={e => setForm({ ...form, name: e.target.value })}
              />
            </FormField>
            <FormField label="Role / Profession" id="settings-role">
              <input
                id="settings-role"
                type="text"
                className="settings-input"
                value={form.role}
                onChange={e => setForm({ ...form, role: e.target.value })}
              />
            </FormField>
            <FormField label="Current Projects (comma-separated)" id="settings-projects">
              <textarea
                id="settings-projects"
                className="settings-input settings-textarea"
                value={form.currentProjects}
                onChange={e => setForm({ ...form, currentProjects: e.target.value })}
                rows={3}
              />
            </FormField>
            <FormField label="Tracked Topics (comma-separated)" id="settings-topics">
              <textarea
                id="settings-topics"
                className="settings-input settings-textarea"
                value={form.trackedTopics}
                onChange={e => setForm({ ...form, trackedTopics: e.target.value })}
                rows={3}
              />
            </FormField>
            <FormField label="Geography" id="settings-geo">
              <input
                id="settings-geo"
                type="text"
                className="settings-input"
                value={form.geography}
                onChange={e => setForm({ ...form, geography: e.target.value })}
              />
            </FormField>
            <FormField label="Gemini API Key" id="settings-apikey">
              <input
                id="settings-apikey"
                type="password"
                className="settings-input mono"
                value={form.geminiApiKey}
                onChange={e => setForm({ ...form, geminiApiKey: e.target.value })}
                placeholder="AIza..."
              />
            </FormField>
            <div className="settings-form-actions">
              <button className="settings-save-btn" onClick={handleSave} id="settings-save-btn">
                Save Changes
              </button>
              <button className="settings-cancel-btn" onClick={() => setEditing(false)} id="settings-cancel-btn">
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="settings-profile-view">
            <ProfileRow label="Name" value={profile.name} />
            <ProfileRow label="Role" value={profile.role} />
            <ProfileRow
              label="Projects"
              value={(profile.currentProjects || []).join(' • ') || '—'}
            />
            <ProfileRow
              label="Topics"
              value={(profile.trackedTopics || []).join(' • ') || '—'}
            />
            <ProfileRow label="Geography" value={profile.geography} />
            <ProfileRow label="API Key" value={'••••••••••••••••••'} mono />
            <ProfileRow label="Last Updated" value={profile.lastUpdated || '—'} />
          </div>
        )}
      </div>

      <div className="settings-section">
        <h2>Appearance</h2>
        <div className="theme-options">
          {['system', 'dark', 'light'].map(t => (
            <button
              key={t}
              className={`theme-btn ${theme === t ? 'theme-btn--active' : ''}`}
              onClick={() => handleTheme(t)}
              id={`theme-btn-${t}`}
            >
              {t === 'system' ? '⚙ System' : t === 'dark' ? '🌙 Dark' : '☀ Light'}
            </button>
          ))}
        </div>
      </div>

      <div className="settings-section settings-section--danger">
        <h2>Data</h2>
        <p className="settings-danger-desc">
          All your data is stored locally on this device. No servers, no accounts.
        </p>
        <button className="settings-reset-btn" onClick={handleReset} id="settings-reset-btn">
          Clear all data & restart
        </button>
      </div>
    </div>
  );
}

function FormField({ label, id, children }) {
  return (
    <div className="settings-field">
      <label className="settings-label" htmlFor={id}>{label}</label>
      {children}
    </div>
  );
}

function ProfileRow({ label, value, mono }) {
  return (
    <div className="profile-row">
      <span className="profile-label">{label}</span>
      <span className={`profile-value ${mono ? 'mono' : ''}`}>{value || '—'}</span>
    </div>
  );
}
