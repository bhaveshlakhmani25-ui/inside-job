// Any OpenAI-compatible endpoint: local Ollama by default, a hosted one through env vars.
// Keys live in .env beside package.json; a missing file is fine (local Ollama, or Vercel's own env).
try { process.loadEnvFile(new URL('../.env', import.meta.url)); } catch {}

const BASE = process.env.LLM_BASE_URL || 'http://localhost:11434/v1';
export const MODEL = process.env.LLM_MODEL || 'qwen3:8b';
const KEY = process.env.LLM_API_KEY || 'ollama';

export async function llm(system, user, { retries = 3 } = {}) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`${BASE}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${KEY}` },
      body: JSON.stringify({
        model: MODEL,
        messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
        temperature: 0.7,
        max_tokens: 800,
        // qwen3 otherwise spends the whole budget thinking.
        ...(MODEL.startsWith('qwen3') && { reasoning_effort: 'none' }),
      }),
      signal: AbortSignal.timeout(90_000),
    });
    if (res.ok) return (await res.json()).choices?.[0]?.message?.content ?? '';
    if ((res.status === 429 || res.status >= 500) && attempt < retries) {
      await new Promise((r) => setTimeout(r, 2000 * 2 ** attempt));
      continue;
    }
    throw new Error(`model request failed: ${res.status}`);
  }
}
