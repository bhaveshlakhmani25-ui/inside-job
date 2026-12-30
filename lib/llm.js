// Any OpenAI-compatible endpoint: local Ollama by default, hosted ones through env vars.
// LLM2_* is an optional second provider, tried when the first is busy or down.
// Keys live in .env beside package.json; a missing file is fine (local Ollama, or Vercel's own env).
try { process.loadEnvFile(new URL('../.env', import.meta.url)); } catch {}

const env = process.env;
export const PROVIDERS = [
  { base: env.LLM_BASE_URL || 'http://localhost:11434/v1', model: env.LLM_MODEL || 'qwen3:8b', key: env.LLM_API_KEY || 'ollama' },
  ...(env.LLM2_API_KEY ? [{ base: env.LLM2_BASE_URL, model: env.LLM2_MODEL, key: env.LLM2_API_KEY }] : []),
];
export const MODEL = PROVIDERS[0].model;
/** Models that have actually answered, so saved runs can name them. */
export const answered = new Set();

const ask = ({ base, model, key }, system, user) => fetch(`${base}/chat/completions`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
  body: JSON.stringify({
    model,
    messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
    temperature: 0.7,
    max_tokens: 800,
    // qwen3 otherwise spends the whole budget thinking.
    ...(model.startsWith('qwen3') && { reasoning_effort: 'none' }),
  }),
  // Hosted models answer in seconds or stall, so give up early and ask again. A local one can be slow.
  signal: AbortSignal.timeout(base.includes('localhost') ? 90_000 : 15_000),
});

export async function llm(system, user, { retries = 3, providers = PROVIDERS, wait = 2000 } = {}) {
  let last;
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, wait * 2 ** (attempt - 1)));
    for (const provider of providers) {
      let res;
      try {
        res = await ask(provider, system, user);
      } catch (error) {
        last = error; // refused, dropped or timed out: worth another try
        continue;
      }
      if (res.ok) {
        answered.add(provider.model);
        return (await res.json()).choices?.[0]?.message?.content ?? '';
      }
      last = new Error(`${provider.model}: model request failed: ${res.status}`);
      // A bad key or request will not fix itself; only another provider can help.
      if (res.status !== 429 && res.status < 500 && providers.length === 1) throw last;
    }
  }
  throw last;
}
