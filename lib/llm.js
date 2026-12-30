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
  signal: AbortSignal.timeout(base.includes('localhost') ? 90_000 : 12_000),
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function answer(provider, system, user) {
  const res = await ask(provider, system, user);
  if (!res.ok) throw Object.assign(new Error(`${provider.model}: model request failed: ${res.status}`), { status: res.status });
  const text = (await res.json()).choices?.[0]?.message?.content ?? '';
  answered.add(provider.model);
  return text;
}

/** Ask the first provider; if it fails or is slow, ask the backup too and take whichever answers first. */
async function quickest([first, backup], system, user, patience) {
  let done = false;
  const main = answer(first, system, user).then((text) => { done = true; return text; });
  if (!backup) return main;
  const spare = Promise.race([main.catch(() => {}), sleep(patience)]).then(() => (done ? main : answer(backup, system, user)));
  return Promise.any([main, spare]).catch((error) => { throw error.errors[0]; });
}

export async function llm(system, user, { retries = 3, providers = PROVIDERS, wait = 2000, patience = 4000 } = {}) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await quickest(providers, system, user, patience);
    } catch (error) {
      // Busy, dropped or timed out is worth another try. A bad key or request will not fix itself.
      const hopeless = error.status && error.status !== 429 && error.status < 500 && providers.length === 1;
      if (hopeless || attempt >= retries) throw error;
      await sleep(wait * 2 ** attempt);
    }
  }
}
