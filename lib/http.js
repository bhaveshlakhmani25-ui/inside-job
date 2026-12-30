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

export function fail(res, status, error) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify({ error }));
}
