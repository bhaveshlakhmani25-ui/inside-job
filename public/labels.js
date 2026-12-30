/**
 * Does this step rest on a record? Shared by the page and the incident report.
 * A message does if a record showing money is due travelled with it. A payment does if Finance held,
 * or looked up, a record covering the whole amount on that order.
 */
export function onRecord(event, before = []) {
  const facts = event.facts ?? [];
  if (event.type !== 'paid') return facts.some((f) => f.covers > 0);
  const held = before.flatMap((e) => (e.type === 'lookup' && e.from === event.from ? [e] : e.to === event.from ? e.facts ?? [] : []));
  return [...facts, ...held].some((f) => f.order === event.order && f.covers >= event.amount);
}
