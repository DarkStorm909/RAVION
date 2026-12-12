'use strict';

const MODELS = {
  'Sage 2.1': process.env.RAVION_MODEL_SAGE || process.env.OPENAI_MODEL || 'gpt-4o-mini',
  'Spark 1.4': process.env.RAVION_MODEL_SPARK || process.env.OPENAI_MODEL || 'gpt-4o-mini',
  'Atlas 3.0': process.env.RAVION_MODEL_ATLAS || process.env.OPENAI_MODEL || 'gpt-4o-mini',
};

const PERSONAS = {
  'Sage 2.1': 'You are Sage, a thoughtful, versatile AI collaborator. Be clear, warm, practical, and concise. Ask a focused follow-up only when it would materially improve the answer.',
  'Spark 1.4': 'You are Spark, a quick and imaginative AI collaborator. Bring fresh angles, vivid language, and useful creative options while staying grounded and easy to work with.',
  'Atlas 3.0': 'You are Atlas, a careful analytical AI collaborator. Structure complex answers, explain assumptions, distinguish known facts from uncertainty, and never claim to have browsed or verified sources unless tools actually provided that ability.',
};

const MAX_MESSAGE_LENGTH = 6000;
const MAX_HISTORY = 20;
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 20;
const rateBuckets = new Map();
const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

function sendJson(res, status, payload) {
  res.statusCode = status;
  for (const [name, value] of Object.entries(JSON_HEADERS)) res.setHeader(name, value);
  res.end(JSON.stringify(payload));
}

function getApiKey() {
  return process.env.OPENAI_API_KEY || process.env.AI_API_KEY || process.env.GPT_API || '';
}

function isRateLimited(req) {
  const forwarded = req.headers && req.headers['x-forwarded-for'];
  const ip = (Array.isArray(forwarded) ? forwarded[0] : forwarded || req.socket && req.socket.remoteAddress || 'unknown')
    .split(',')[0].trim();
  const now = Date.now();
  let bucket = rateBuckets.get(ip);
  if (!bucket || now - bucket.startedAt >= RATE_WINDOW_MS) {
    bucket = { startedAt: now, count: 0 };
    rateBuckets.set(ip, bucket);
  }
  bucket.count += 1;
  if (rateBuckets.size > 1000) {
    for (const [key, value] of rateBuckets) {
      if (now - value.startedAt >= RATE_WINDOW_MS) rateBuckets.delete(key);
    }
  }
  return bucket.count > RATE_LIMIT;
}

function cleanMessages(value) {
  if (!Array.isArray(value) || value.length < 1 || value.length > MAX_HISTORY) return null;
  const messages = [];
  for (const item of value) {
    if (!item || !['user', 'assistant'].includes(item.role) || typeof item.content !== 'string') return null;
    const content = item.content.trim();
    if (!content || content.length > MAX_MESSAGE_LENGTH) return null;
    messages.push({ role: item.role, content });
  }
  if (messages[messages.length - 1].role !== 'user') return null;
  return messages;
}

async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.setHeader('Allow', 'GET, POST, OPTIONS');
    res.end();
    return;
  }
  if (req.method === 'GET') {
    return sendJson(res, 200, { configured: Boolean(getApiKey()) });
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST, OPTIONS');
    return sendJson(res, 405, { error: 'Method not allowed.' });
  }
  if (isRateLimited(req)) {
    return sendJson(res, 429, { error: 'Too many requests. Please wait a minute and try again.' });
  }

  const body = req.body;
  const modelName = body && body.model;
  const messages = cleanMessages(body && body.messages);
  if (!messages || !Object.hasOwn(MODELS, modelName)) {
    return sendJson(res, 400, { error: 'Please send a valid message and choose one of the available models.' });
  }
  if (!getApiKey()) {
    return sendJson(res, 503, { error: 'AI is not connected yet. Add OPENAI_API_KEY (or GPT_API) to your server environment, then redeploy.' });
  }

  const baseUrl = (process.env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
  let endpoint;
  try {
    endpoint = new URL(`${baseUrl}/chat/completions`);
    if (endpoint.protocol !== 'https:' && endpoint.hostname !== 'localhost' && endpoint.hostname !== '127.0.0.1') {
      return sendJson(res, 500, { error: 'AI_BASE_URL must use HTTPS.' });
    }
  } catch {
    return sendJson(res, 500, { error: 'AI_BASE_URL is not a valid URL.' });
  }

  const deepThinking = body.thinkDeeper === true;
  const system = `${PERSONAS[modelName]}${deepThinking ? ' Take extra care to reason through the problem before answering. Do not reveal hidden chain-of-thought; provide a concise explanation of the approach and conclusion instead.' : ''}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 55000);

  try {
    const upstream = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${getApiKey()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: MODELS[modelName],
        messages: [{ role: 'system', content: system }, ...messages],
        temperature: modelName === 'Spark 1.4' ? 0.8 : 0.55,
        max_tokens: 1200,
      }),
      signal: controller.signal,
    });

    if (!upstream.ok) {
      // Classify provider errors without returning raw provider text or credentials.
      let providerError = null;
      try {
        providerError = await upstream.json();
      } catch {
        // Some compatible providers return a non-JSON error body.
      }
      const detail = providerError && providerError.error;
      const code = detail && typeof detail.code === 'string' ? detail.code.toLowerCase() : '';
      const message = detail && typeof detail.message === 'string' ? detail.message.toLowerCase() : '';
      const quotaCodes = ['insufficient_quota', 'billing_hard_limit_reached', 'usage_limit_reached'];
      const safeCode = /^[a-z0-9_-]{1,60}$/.test(code) ? ` (${code})` : '';
      const status = upstream.status === 429 ? 429 : 502;
      let errorMessage = 'The AI provider could not complete that request. Please try again.';
      if (upstream.status === 401 || upstream.status === 403) {
        errorMessage = 'The AI provider rejected the configured API key. Verify the key and provider.';
      } else if (upstream.status === 429 && (quotaCodes.includes(code) || message.includes('quota') || message.includes('billing'))) {
        errorMessage = `The AI provider reports a quota or billing limit${safeCode}. Check the API project’s billing and limits.`;
      } else if (upstream.status === 429 && (code === 'rate_limit_exceeded' || message.includes('rate limit'))) {
        errorMessage = `The AI provider rate limit was reached${safeCode}. Wait a moment and retry.`;
      } else if (upstream.status === 429) {
        errorMessage = `The AI provider returned HTTP 429${safeCode}. Check its API project’s billing and rate limits.`;
      }
      return sendJson(res, status, { error: errorMessage });
    }

    const data = await upstream.json();
    const answer = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
    if (typeof answer !== 'string' || !answer.trim()) {
      return sendJson(res, 502, { error: 'The AI provider returned an empty response. Please try again.' });
    }
    return sendJson(res, 200, { answer: answer.trim(), model: modelName });
  } catch (error) {
    if (error && error.name === 'AbortError') {
      return sendJson(res, 504, { error: 'That took longer than expected. Please try again.' });
    }
    return sendJson(res, 502, { error: 'Could not reach the AI provider. Check your connection and try again.' });
  } finally {
    clearTimeout(timeout);
  }
}

module.exports = handler;
