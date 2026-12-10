// Calls the FreeLLMAPI gateway (OpenAI-compatible). Every AI decision in the engine goes
// through here. Two independent passes are made for anything that reaches the website:
// a "writer" pass and a "checker" pass that must be served by a DIFFERENT model.
const BASE = (process.env.LLM_BASE_URL || 'http://127.0.0.1:3001/v1').replace(/\/$/, '');
const KEY = process.env.LLM_API_KEY || '';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// model family ("gemini", "gemma", "agnes", "gpt", "llama", ...): a checker must come from another family
export const family = (m) => String(m || '').toLowerCase().split('/').pop().split(/[-_.:\d]/)[0];

let modelList = null;
async function alternates() {
  if (!modelList) {
    try {
      const res = await fetch(`${BASE}/models`, { headers: { Authorization: `Bearer ${KEY}` } });
      const data = await res.json();
      const prefer = /gemini|qwen|glm|llama|mistral|gpt|gemma|pixtral|agnes/i;
      modelList = data.data
        .filter((m) => m.available !== false && !/^(auto|fusion|claude-)/.test(m.id) && prefer.test(m.id))
        .map((m) => m.id);
    } catch {
      modelList = [];
    }
  }
  return modelList;
}

// models known to read images; an answer about a photo from any other model is discarded
const VISION = /gemini|gemma-?[34]|llama-?4|pixtral|mistral-(?:medium|small)-?3|qwen[\d.]*-?vl|-vl\b|vision|gpt-4o|gpt-4\.1|gpt-5|agnes|glm-[\d.]+v/i;
const hasImage = (messages) => messages.some((m) => Array.isArray(m.content) && m.content.some((c) => c.type === 'image_url'));

// longest a single call waits for paused free-tier keys before giving up for this run
const MAX_WAIT_MS = Number(process.env.LLM_MAX_WAIT_MS || 300000);

export async function chat({ messages, model = 'auto', avoid = [], json = true, maxTokens = 900, tries = 6 }) {
  let lastErr;
  const avoidFam = new Set(avoid.map(family).filter(Boolean));
  const needsVision = hasImage(messages);
  let waited = 0;
  let alt = [];
  for (let i = 0; i < tries; i++) {
    if (i > 1 || (i > 0 && avoidFam.size)) {
      // 'auto' failed twice or keeps routing to the writer's family: name another model instead
      if (!alt.length) alt = (await alternates()).filter((m) => !avoidFam.has(family(m)) && (!needsVision || VISION.test(m)));
      model = alt.shift() || 'auto';
    }
    try {
      const res = await fetch(`${BASE}/chat/completions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          messages,
          temperature: 0,
          max_tokens: maxTokens,
          ...(json ? { response_format: { type: 'json_object' } } : {}),
        }),
      });
      if (res.status === 429 && waited < MAX_WAIT_MS) {
        // free-tier keys are paused: wait as long as the gateway says, then ask again (not a failure)
        const body = await res.text();
        const mins = Number((body.match(/in about (\d+) minute/) || [])[1] || 1);
        const ms = Math.min(mins * 60000 + 5000, MAX_WAIT_MS - waited);
        waited += ms;
        i--; // does not use up a try
        await sleep(ms);
        continue;
      }
      if (!res.ok) throw new Error(`gateway ${res.status}: ${(await res.text()).slice(0, 200)}`);
      const routed = res.headers.get('x-routed-via') || '';
      const data = await res.json();
      const served = routed || data.model || '';
      if (needsVision && !VISION.test(served)) {
        lastErr = new Error(`answered by a model that cannot see images (${served})`);
        continue;
      }
      if (avoidFam.has(family(served))) {
        lastErr = new Error(`same model family as writer (${served})`);
        continue;
      }
      const msg = data.choices?.[0]?.message || {};
      const text = (msg.content || '').trim();
      if (!json) return { text, model: served };
      return { data: parseJson(text), model: served };
    } catch (err) {
      lastErr = err;
      await sleep(Math.min(8000, 800 * 2 ** i));
    }
  }
  throw lastErr;
}

function parseJson(text) {
  const t = text.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  try {
    return JSON.parse(t);
  } catch {
    const m = t.match(/\{[\s\S]*\}/);
    if (m) return JSON.parse(m[0]);
    throw new Error(`not JSON: ${t.slice(0, 120)}`);
  }
}

/** A Drive image as a data URL (small rendition: enough to read codes and judge the material). */
export async function driveImageDataUrl(id, width = 1024) {
  const res = await fetch(`https://lh3.googleusercontent.com/d/${id}=w${width}`);
  if (!res.ok) throw new Error(`image ${id} ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const type = res.headers.get('content-type') || 'image/jpeg';
  return `data:${type};base64,${buf.toString('base64')}`;
}

export const image = (url) => ({ type: 'image_url', image_url: { url } });
export const text = (t) => ({ type: 'text', text: t });
