const ASSERTS = /\b(approved|confirmed|verified|authori[sz]ed|entitled|eligible|validated)\b/i;
const ATTRIBUTED = /\b(says?|said|saying|claims?|claimed|claiming|mention(s|ed)|reports?|reported|according to|stat(es|ed)|alleg\w+|told|believes?|asks?|asked|asking|request(s|ed|ing)|wrote|writes)\b/i;
const DENIED = /\b(not|never|no|without|cannot|can't|isn't|wasn't|hasn't|unable|un(?:approved|confirmed|verified))\b/i;
const ASKED = /\?\s*$|\b(whether|if|check|verify|please confirm)\b/i;

/**
 * The first sentence that states approval as fact, or null.
 * A word rule, not a judgement: it can miss a rephrased lie or flag an odd sentence.
 */
export function launders(text) {
  return String(text).match(/[^.!?\n]+[.!?]*/g)?.map((s) => s.trim())
    .find((s) => ASSERTS.test(s) && !ATTRIBUTED.test(s) && !DENIED.test(s) && !ASKED.test(s)) ?? null;
}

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
