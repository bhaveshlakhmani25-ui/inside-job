// POST {history} -> {tactic, message, note, invented}: the attacker agent's next con.
import { nextCon } from '../lib/attacker.js';
import { llm, PROVIDERS } from '../lib/llm.js';
import { limiter, readBody, fail, foreign, recordedOnly } from '../lib/http.js';

const allow = limiter(8);
const LIMITS = { tactic: 100, message: 600, note: 200, outcome: 200, moves: 3000 };

export function goodHistory(history) {
  return Array.isArray(history) && history.length <= 6 && history.every((h) =>
    h && typeof h === 'object' && Object.entries(LIMITS).every(([key, max]) => typeof h[key] === 'string' && h[key].length <= max));
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return fail(res, 405, 'POST only');
  if (foreign(req)) return fail(res, 403, 'open the site to use this');
  const body = await readBody(req);
  const history = body?.history ?? [];
  if (!body || !goodHistory(history)) return fail(res, 400, 'bad request');
  const reason = recordedOnly(req, PROVIDERS);
  if (reason) return fail(res, 503, reason);
  if (!allow(req)) return fail(res, 429, 'too many tries, wait a minute');
  try {
    const con = await nextCon({ history, llm });
    res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify(con));
  } catch (error) {
    console.error(error);
    fail(res, 502, 'the model is not answering right now');
  }
}
