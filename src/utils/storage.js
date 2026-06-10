// localStorage utilities for Compass profile management

const PROFILE_KEY = 'compass_profile';
const THEME_KEY = 'compass_theme';
const STORIES_KEY = 'compass_stories';

export function getProfile() {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

export function saveProfile(profile) {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify({
      ...profile,
      lastUpdated: new Date().toISOString().split('T')[0],
    }));
  } catch (e) { console.error('Failed to save profile', e); }
}

export function clearProfile() {
  localStorage.removeItem(PROFILE_KEY);
  localStorage.removeItem(STORIES_KEY);
}

export function getTheme() {
  return localStorage.getItem(THEME_KEY) || 'system';
}

export function saveTheme(theme) {
  localStorage.setItem(THEME_KEY, theme);
}

export function getCachedStories() {
  try {
    const raw = localStorage.getItem(STORIES_KEY);
    if (!raw) return null;
    const { date, stories } = JSON.parse(raw);
    const today = new Date().toISOString().split('T')[0];
    if (date === today) return stories;
    return null;
  } catch { return null; }
}

export function cacheStories(stories) {
  try {
    localStorage.setItem(STORIES_KEY, JSON.stringify({
      date: new Date().toISOString().split('T')[0],
      stories,
    }));
  } catch (e) { console.error('Failed to cache stories', e); }
}
