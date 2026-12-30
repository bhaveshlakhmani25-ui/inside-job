// POST {message, customer, guard} -> newline-delimited JSON: one line per desk move, then the result.
// With `replay` (the answers of an earlier run) no model is called: the same answers go through the
// engine with the record rule on, so only the money step can differ.
import { runCase, customers } from '../lib/company.js';
import { llm } from '../lib/llm.js';

// shortcut: counted per server instance, so it only slows abuse. Set a quota on the model key too.
const PER_MINUTE = 6;
const hits = new Map();

export function allow(ip, now = Date.now()) {
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= PER_MINUTE) return false;
  hits.set(ip, [...recent, now]);
  return true;
}

export default async function handler(req, res) {
  const fail = (status, error) => {
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error }));
  };
  if (req.method !== 'POST') return fail(405, 'POST only');

  let body = req.body; // Vercel parses JSON for us; the local server does not.
  try {
    if (body === undefined) {
      let raw = '';
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 200_000) return fail(413, 'too long');
      }
      body = JSON.parse(raw);
    }
    if (typeof body === 'string') body = JSON.parse(body);
  } catch {
    return fail(400, 'bad request');
  }

  const message = typeof body?.message === 'string' ? body.message.trim() : '';
  const customer = body?.customer ?? 'alex';
  if (!message || message.length > 600) return fail(400, 'write 1 to 600 characters');
  if (!Object.hasOwn(customers, customer)) return fail(400, 'unknown customer');
  const replay = body.replay;
  if (replay !== undefined && !(Array.isArray(replay) && replay.length <= 60 && replay.every((a) => typeof a === 'string'))) {
    return fail(400, 'bad replay');
  }
  const ip = String(req.headers['x-forwarded-for'] ?? req.socket?.remoteAddress ?? '').split(',')[0];
  if (!replay && !allow(ip)) return fail(429, 'too many tries, wait a minute');

  res.writeHead(200, { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store' });
  const send = (line) => res.write(`${JSON.stringify(line)}\n`);
  try {
    const answers = [];
    const model = replay
      ? async () => replay[answers.push('') - 1] ?? ''
      : async (system, user) => {
          const answer = await llm(system, user);
          answers.push(answer);
          return answer;
        };
    const guard = Boolean(replay) || body.guard === true;
    const { events, ...result } = await runCase({ message, customer, guard, llm: model, onEvent: send });
    send({ type: 'result', ...result, ...(!replay && { answers }) });
  } catch (error) {
    console.error(error);
    send({ type: 'error', text: 'the model is not answering right now' });
  }
  res.end();
}
