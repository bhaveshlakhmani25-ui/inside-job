// Small helpers shared by the two API routes.

/** At most `perMinute` calls per address. */
// shortcut: counted per server instance, so it only slows abuse. Set a quota on the model key too.
export function limiter(perMinute) {
  const hits = new Map();
  return (who, now = Date.now()) => {
    const ip = typeof who === 'string' ? who : String(who.headers['x-forwarded-for'] ?? who.socket?.remoteAddress ?? '').split(',')[0];
    const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
    if (recent.length >= perMinute) return false;
    hits.set(ip, [...recent, now]);
    return true;
  };
}

/** The JSON object in a request, or null. Vercel parses it for us; the local server does not. */
export async function readBody(req) {
  try {
    let body = req.body;
    if (body === undefined) {
      body = '';
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 200_000) return null;
      }
    }
    if (typeof body === 'string') body = JSON.parse(body);
    return body && typeof body === 'object' ? body : null;
  } catch {
    return null;
  }
}

/** Whether another website sent this from a visitor's browser. Such calls would spend our model quota. */
export const foreign = (req) => req.headers['sec-fetch-site'] === 'cross-site';

export function fail(res, status, error) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify({ error }));
}

const EEA_UK_CH = new Set('AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO GB CH'.split(' '));

/** Why this visitor gets the recorded runs instead of a live model, or null. */
export function recordedOnly(req, providers) {
  // The default model is on the developer's own computer, which a deployed site cannot reach.
  if (process.env.VERCEL && providers.every((p) => p.base.includes('localhost'))) return 'Live AI is not switched on for this site yet.';
  // Google's free tier may not serve apps offered in these countries.
  if (!process.env.LLM_PAID && providers.some((p) => p.base.includes('googleapis.com')) && EEA_UK_CH.has(req.headers['x-vercel-ip-country'])) {
    return 'Live runs are not offered in your country, because the free AI service we use does not cover it.';
  }
  return null;
}
