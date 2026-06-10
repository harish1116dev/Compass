import { useState, useRef } from 'react';
import { fetchDeepDive } from '../utils/gemini.js';
import './StoryCard.css';

const CATEGORY_COLORS = {
  'AI/ML': { bg: 'rgba(139, 92, 246, 0.15)', color: '#a78bfa', border: 'rgba(139, 92, 246, 0.3)' },
  'Startup Funding': { bg: 'rgba(46, 204, 113, 0.12)', color: '#2ecc71', border: 'rgba(46, 204, 113, 0.3)' },
  'Tech': { bg: 'rgba(15, 52, 96, 0.3)', color: '#60a5fa', border: 'rgba(96, 165, 250, 0.3)' },
  'Policy & Law': { bg: 'rgba(233, 69, 96, 0.12)', color: '#e94560', border: 'rgba(233, 69, 96, 0.3)' },
  'EV Tech': { bg: 'rgba(16, 185, 129, 0.12)', color: '#10b981', border: 'rgba(16, 185, 129, 0.3)' },
  'Education': { bg: 'rgba(245, 158, 11, 0.12)', color: '#f59e0b', border: 'rgba(245, 158, 11, 0.3)' },
  'Maps & Geo': { bg: 'rgba(59, 130, 246, 0.12)', color: '#3b82f6', border: 'rgba(59, 130, 246, 0.3)' },
  'India': { bg: 'rgba(249, 115, 22, 0.12)', color: '#f97316', border: 'rgba(249, 115, 22, 0.3)' },
  'Markets': { bg: 'rgba(99, 102, 241, 0.12)', color: '#818cf8', border: 'rgba(99, 102, 241, 0.3)' },
  'Developer Tools': { bg: 'rgba(20, 184, 166, 0.12)', color: '#14b8a6', border: 'rgba(20, 184, 166, 0.3)' },
  'Science': { bg: 'rgba(168, 85, 247, 0.12)', color: '#c084fc', border: 'rgba(168, 85, 247, 0.3)' },
  'Health': { bg: 'rgba(236, 72, 153, 0.12)', color: '#f472b6', border: 'rgba(236, 72, 153, 0.3)' },
  'Other': { bg: 'rgba(100, 116, 139, 0.12)', color: '#94a3b8', border: 'rgba(100, 116, 139, 0.3)' },
};

function getCategoryStyle(category) {
  return CATEGORY_COLORS[category] || CATEGORY_COLORS['Other'];
}

export default function StoryCard({ story, index, profile, isRead, onRead }) {
  const [expanded, setExpanded] = useState(false);
  const [deepDive, setDeepDive] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const cardRef = useRef(null);

  const catStyle = getCategoryStyle(story.category);

  const handleExpand = async () => {
    if (!expanded) {
      onRead();
      setExpanded(true);
      if (!deepDive) {
        setLoading(true);
        setError(null);
        try {
          const result = await fetchDeepDive(profile.geminiApiKey, profile, story.headline);
          setDeepDive(result);
        } catch (e) {
          setError(e.message);
        } finally {
          setLoading(false);
        }
      }
      setTimeout(() => cardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
    } else {
      setExpanded(false);
    }
  };

  return (
    <article
      ref={cardRef}
      className={`story-card ${isRead ? 'story-card--read' : ''} ${expanded ? 'story-card--expanded' : ''}`}
      style={{ animationDelay: `${index * 0.07}s` }}
      id={`story-card-${index}`}
    >
      <button className="story-card-header" onClick={handleExpand} id={`story-expand-${index}`}>
        <div className="story-card-meta">
          <span
            className="story-badge"
            style={{ background: catStyle.bg, color: catStyle.color, borderColor: catStyle.border }}
          >
            {story.category}
          </span>
          <span className="story-source">{story.source} · {story.publishedAgo}</span>
        </div>

        <h2 className="story-headline">{story.headline}</h2>
        <p className="story-summary">{story.summary}</p>

        {story.relevanceNote && (
          <div className="story-relevance">
            <span className="relevance-icon">◈</span>
            {story.relevanceNote}
          </div>
        )}

        <div className="story-card-footer">
          <span className="story-expand-hint">
            {expanded ? 'Collapse ↑' : 'Deep dive ↓'}
          </span>
          {isRead && <span className="story-read-badge">Read</span>}
        </div>
      </button>

      {expanded && (
        <div className="story-deep-dive">
          {loading && (
            <div className="deep-dive-loading">
              <div className="deep-dive-spinner" />
              <span>Researching this story...</span>
            </div>
          )}

          {error && (
            <div className="deep-dive-error">
              <strong>Couldn't load deep dive:</strong> {error}
            </div>
          )}

          {deepDive && (
            <div className="deep-dive-content">
              <DeepDiveSection icon="📰" title="What Happened" text={deepDive.whatHappened} />
              <DeepDiveSection icon="💡" title="Why It Matters" text={deepDive.whyItMatters} />
              <DeepDiveSection icon="👥" title="Who Is Affected" text={deepDive.whoIsAffected} />
              <DeepDiveSection icon="🔭" title="What's Next" text={deepDive.whatsNext} />
              <DeepDiveSection
                icon="🎯"
                title="Relevance to You"
                text={deepDive.relevanceToUser}
                highlight
              />
              <div className="deep-dive-source-link">
                <a 
                  href={`https://www.google.com/search?q=${encodeURIComponent(story.headline + ' ' + story.source)}`}
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="source-link-btn" 
                  id="deep-dive-source-btn"
                >
                  Search for article ↗
                </a>
              </div>
            </div>
          )}
        </div>
      )}
    </article>
  );
}

function DeepDiveSection({ icon, title, text, highlight }) {
  return (
    <div className={`deep-dive-section ${highlight ? 'deep-dive-section--highlight' : ''}`}>
      <h3 className="deep-dive-title">
        <span className="deep-dive-icon">{icon}</span>
        {title}
      </h3>
      <div className="prose">
        {text.split('\n').filter(Boolean).map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>
    </div>
  );
}
