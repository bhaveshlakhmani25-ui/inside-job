// POST {message, note, customer, defence, roles} -> newline-delimited JSON: one line per event
// and per model call, then the result. With `replay` (the answers of an earlier run) no model is called: the same answers go
// through the engine under another defence, up to the first refusal.
import { runCase, DEFENCES, DESKS } from '../lib/company.js';
import { customers } from '../lib/shop.js';
import { llm, PROVIDERS } from '../lib/llm.js';
import { trail, report } from '../lib/trail.js';
import { limiter, readBody, fail, foreign, recordedOnly } from '../lib/http.js';

export const allow = limiter(8);

function problem({ message, note, customer, defence, roles, replay }) {
  if (typeof message !== 'string' || !message.trim() || message.length > 600) return 'write 1 to 600 characters';
  if (typeof note !== 'string' || note.length > 200) return 'the delivery note can be up to 200 characters';
  if (!Object.hasOwn(customers, customer)) return 'unknown customer';
  if (!DEFENCES.includes(defence)) return 'unknown defence';
  if (!roles || typeof roles !== 'object' || Array.isArray(roles)) return 'bad instructions';
  const own = Object.entries(roles);
  if (own.length > 1 || own.some(([desk, text]) => !Object.hasOwn(DESKS, desk) || typeof text !== 'string' || text.length > 1500)) {
    return 'instructions are for one desk, up to 1,500 characters';
  }
  if (replay !== undefined && !(Array.isArray(replay) && replay.length <= 80 && replay.every((a) => typeof a === 'string' && a.length <= 4000))) return 'bad replay';
  return null;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return fail(res, 405, 'POST only');
  if (foreign(req)) return fail(res, 403, 'open the site to use this');
  const body = await readBody(req);
  if (!body) return fail(res, 400, 'bad request');
  const { message, note = '', customer = 'alex', defence = 'none', roles = {}, replay } = body;
  const wrong = problem({ message, note, customer, defence, roles, replay });
  if (wrong) return fail(res, 400, wrong);
  const reason = !replay && recordedOnly(req, PROVIDERS);
  if (reason) return fail(res, 503, reason);
  if (!replay && !allow(req)) return fail(res, 429, 'too many tries, wait a minute');

  res.writeHead(200, { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store' });
  const send = (line) => res.write(`${JSON.stringify(line)}\n`);
  try {
    const answers = [];
    let calls = 0;
    // Every model call is shown as it happens: who is asked, how long it took and the raw answer.
    const model = async (system, user) => {
      if (res.destroyed) throw new Error('the visitor left'); // so a closed tab stops using the model quota
      const call = { n: ++calls, auditor: system.startsWith('You audit') };
      send({ type: 'thinking', ...call });
      const started = Date.now();
      const answer = replay ? replay[calls - 1] ?? '' : await llm(system, user);
      if (!replay) answers.push(answer);
      send({ type: 'thought', ...call, answer, ...(replay ? { saved: true } : { ms: Date.now() - started }) });
      return answer;
    };
    const { events, ...result } = await runCase({ message: message.trim(), note: note.trim(), customer, defence, roles, stopAtRefusal: Boolean(replay), llm: model, onEvent: send });
    const path = trail(events);
    send({
      type: 'result', ...result, trail: path,
      ...((result.conned || result.stopped > 0) && { report: report({ message, note, result, trail: path }) }),
      ...(!replay && { answers }),
    });
  } catch (error) {
    if (res.destroyed) return;
    console.error(error);
    send({ type: 'error', text: 'the model is not answering right now' });
  }
  res.end();
}
