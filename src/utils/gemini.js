// Gemini API integration layer for Compass

// Use only the highest-quota free-tier model to avoid rate limits.
// gemini-3.1-flash-lite: 15 RPM, 500 RPD (best for free tier)
// All other models have only 20 RPD, which exhausts very quickly.
const MODELS = [
  'gemini-3.1-flash-lite',   // 15 RPM, 500 RPD — only viable option for free tier
];

const BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

function makeUrl(model) {
  return `${BASE}/${model}:generateContent`;
}

async function tryFetch(apiKey, model, body) {
  const res = await fetch(`${makeUrl(model)}?key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || `HTTP ${res.status}`);
  }
  return data;
}

function extractText(data) {
  const parts = data?.candidates?.[0]?.content?.parts || [];
  const textPart = parts.find(p => typeof p.text === 'string' && p.text.trim().length > 0);
  return textPart?.text || null;
}

function isModelError(msg) {
  return (
    msg.includes('not found') ||
    msg.includes('not supported') ||
    msg.includes('does not exist') ||
    msg.includes('ModelService')
  );
}

function isQuotaError(msg) {
  return msg.includes('quota') || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429');
}

// Core call: cascade through models, try with search then without
async function callGemini(apiKey, systemInstruction, userMessage, useSearch = true) {
  const baseBody = {
    system_instruction: { parts: [{ text: systemInstruction }] },
    contents: [{ role: 'user', parts: [{ text: userMessage }] }],
    generationConfig: { temperature: 0.7, topK: 40, topP: 0.95 },
  };

  let lastError = null;

  for (const model of MODELS) {
    // Try with search grounding first (if requested)
    if (useSearch) {
      try {
        const body = { ...baseBody, tools: [{ google_search: {} }] };
        const data = await tryFetch(apiKey, model, body);
        const text = extractText(data);
        if (text) return text;
      } catch (e) {
        lastError = e;
        if (isQuotaError(e.message)) throw e; // quota errors — stop immediately
        if (!isModelError(e.message)) {
          // Try same model without search before moving on
          try {
            const data = await tryFetch(apiKey, model, baseBody);
            const text = extractText(data);
            if (text) return text;
          } catch (e2) {
            lastError = e2;
            if (isQuotaError(e2.message)) throw e2;
          }
        }
        // Model not found — try next model
        continue;
      }
    } else {
      try {
        const data = await tryFetch(apiKey, model, baseBody);
        const text = extractText(data);
        if (text) return text;
      } catch (e) {
        lastError = e;
        if (isQuotaError(e.message)) throw e;
        if (!isModelError(e.message)) throw e;
        continue;
      }
    }
  }

  throw lastError || new Error('No available Gemini model found for your API key.');
}

// Strip markdown fences and extract JSON robustly
function parseJsonResponse(text) {
  let cleaned = text.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
  try { return JSON.parse(cleaned); } catch {}
  const arrayMatch = cleaned.match(/\[\s*\{[\s\S]*\}\s*\]/);
  if (arrayMatch) { try { return JSON.parse(arrayMatch[0]); } catch {} }
  const objMatch = cleaned.match(/\{[\s\S]*\}/);
  if (objMatch) { try { return JSON.parse(objMatch[0]); } catch {} }
  throw new Error('Could not parse JSON from Gemini response');
}

// Call 1 — Fetch daily briefing (8-10 personalized stories)
export async function fetchDailyBriefing(apiKey, profile) {
  const system = `You are a personal news curator for a tool called Compass.
Your job is to find today's most important and relevant news for a specific user based on their profile.
Use Google Search to find news published in the last 24 hours.
Return exactly 8 to 10 stories.
Each story must be directly relevant to the user's role, projects, or tracked topics.
Avoid generic viral news unless it has specific relevance to the user.
Sort by relevance to the user — most relevant first.
Return ONLY valid JSON — no markdown, no preamble, no explanation.`;

  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  });

  const user = `User profile: ${JSON.stringify(profile, null, 2)}

Today's date: ${today}

Search for and return the most relevant news for this user as a JSON array.
Each item must have exactly these fields:
- headline (string): clear, direct headline
- summary (string): one sentence with enough context to decide if worth reading
- category (string): one of: AI/ML, Startup Funding, Tech, Policy & Law, EV Tech, Education, Maps & Geo, India, Markets, Developer Tools, Science, Health, Other
- source (string): publication name
- publishedAgo (string): like "2 hours ago" or "5 hours ago"
- relevanceNote (string): one short phrase on why this matters to this specific user

Return the JSON array only. No other text.`;

  const text = await callGemini(apiKey, system, user, false);
  return parseJsonResponse(text);
}

// Call 2 — Deep dive on a single story
export async function fetchDeepDive(apiKey, profile, headline) {
  const system = `You are a personal news analyst for a tool called Compass.
Write in clear, direct language. No fluff. Every sentence adds value.
You are writing for a specific person — make analysis personal and relevant to them.`;

  const user = `User profile: ${JSON.stringify(profile, null, 2)}

The user wants a deep dive on this story: "${headline}"

Search for the full story and write a detailed analysis. Return a JSON object with exactly these fields:
- whatHappened (string): 2-3 paragraphs with the full story and all relevant details
- whyItMatters (string): 1-2 paragraphs on broader context and significance
- whoIsAffected (string): 1 paragraph on which industries, companies, or communities are impacted
- whatsNext (string): 1 paragraph on likely follow-up events and things to watch for
- relevanceToUser (string): 2-3 sentences on why this is specifically relevant to this user's work or interests

Return ONLY valid JSON. No markdown, no preamble.`;

  const text = await callGemini(apiKey, system, user, false);
  return parseJsonResponse(text);
}

// Call 3 — Update profile from check-in (no search needed)
export async function updateProfileFromCheckin(apiKey, profile, userReply) {
  const system = `You are a profile manager for a tool called Compass.
Extract any meaningful changes from what the user said and update their profile.
Be conservative — only update if the user clearly mentioned something new or changed.
Return ONLY valid JSON. No markdown, no explanation.`;

  const user = `Current user profile: ${JSON.stringify(profile, null, 2)}

The user just said: "${userReply}"

Rules:
- New project mentioned → add to currentProjects
- New interest mentioned → add to trackedTopics
- No longer interested in something → remove it
- Role changed → update role
- Nothing changed → return profile unchanged
- Always keep name and geminiApiKey exactly as-is

Return the complete updated profile as valid JSON only.`;

  const text = await callGemini(apiKey, system, user, false);
  return parseJsonResponse(text);
}

// Validate API key (lightweight — no search)
export async function validateApiKey(apiKey) {
  for (const model of MODELS) {
    try {
      const res = await fetch(`${makeUrl(model)}?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: 'Hi' }] }],
          generationConfig: { maxOutputTokens: 5 },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data?.error?.message || '';
        if (isModelError(msg)) continue;
        if (res.status === 401 || res.status === 403) throw new Error('API key is invalid. Get a free key at aistudio.google.com.');
        if (res.status === 429) throw new Error('Rate limit hit. Wait a moment.');
        throw new Error(msg || `Error ${res.status}`);
      }
      return true; // success
    } catch (e) {
      if (isModelError(e.message)) continue;
      throw e;
    }
  }
  throw new Error('No compatible model found for your API key.');
}
