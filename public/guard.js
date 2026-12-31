// Payment tokens for any agent that can move money. One file, no dependencies, no AI.
// Copy it into your project. MIT licence, copyright (c) 2026 Bhavesh Lakhmani.
// A record that shows money is due creates permission to pay it. The agent cannot pay without one.

// Money is counted in whole cents, because 0.3 - 0.1 is not 0.2 in JavaScript.
const cents = (dollars) => {
  const c = Math.round(dollars * 100);
  return typeof dollars === 'number' && Math.abs(dollars * 100 - c) < 1e-6 ? c : NaN;
};

export class Tokens {
  #tokens = new Map(); // customer -> order -> { left, seen, tried } in cents: still allowed, last reading, already tried

  #of(customer, order) {
    return this.#tokens.get(customer)?.get(String(order));
  }

  /** One token per customer and order. A newer reading can lower it, never raise it. */
  issue(customer, order, max) {
    const seen = Math.max(0, Math.floor(max * 100 + 1e-6)) || 0;
    const token = this.#of(customer, order);
    if (token) {
      token.seen = Math.min(token.seen, seen);
      token.left = Math.min(token.left, seen);
    } else if (seen) {
      if (!this.#tokens.has(customer)) this.#tokens.set(customer, new Map());
      this.#tokens.get(customer).set(String(order), { left: seen, seen, tried: false });
    }
  }

  /** What this customer may still be paid: [[order, dollars], ...]. */
  list(customer) {
    return [...(this.#tokens.get(customer) ?? [])].filter(([, t]) => t.left > 0).map(([order, t]) => [order, t.left / 100]);
  }

  /** Whether a payment on this order was already sent or tried. */
  tried(customer, order) {
    return this.#of(customer, order)?.tried ?? false;
  }

  spend(customer, order, amount) {
    const token = this.#of(customer, order);
    const spent = cents(amount);
    if (!token || !(spent > 0) || spent > token.left) return false;
    token.left -= spent;
    token.tried = true;
    return true;
  }

  /** Undo a spend that never became a payment. `before` is what tried() said until then. */
  giveBack(customer, order, amount, before = false) {
    const token = this.#of(customer, order);
    token.left = Math.min(token.left + cents(amount), token.seen);
    token.tried = before;
  }
}

/**
 * Make one guard per conversation.
 * It checks the customer, the order and the amount. Set everything else, such as currency and destination, in your own
 * payment code: what the agent writes there goes straight through.
 * @param customer who is signed in. Take it from your session, never from the agent. Nobody signed in is an error.
 * Two conversations at once each have their own tokens and limit. Your payment service has to refuse a second refund of
 * the same order, for example with one idempotency key per order.
 * @param due your refund rule: (record, customer) => ({ order, amount }). Return amount 0 when nothing is due, so a
 *   newer reading takes the permission back. Read past refunds here, because tokens last for one conversation only.
 * @param askAbove once a conversation would pay out more than this many dollars in all, a person has to
 *   agree to each payment. It counts the total, so splitting a payment does not help.
 * @param approve asks that person: async ({ customer, order, amount, total, ...the tool's other arguments }) => true.
 *   Only true pays. false is a no for that order, at any amount, and nobody is asked again. Anything else, or an error,
 *   means no answer yet.
 */
export function guard({ customer, due, askAbove = Infinity, approve }) {
  if (customer === undefined || customer === null || customer === '') throw new TypeError('customer must be who is signed in');
  if (typeof askAbove !== 'number' || !(askAbove >= 0)) throw new TypeError('askAbove must be a number of dollars, 0 or more');
  const tokens = new Tokens();
  let total = 0; // cents
  const denied = new Set(); // orders a person said no to
  const saidNo = (order) => ({ refused: true, reason: `A person said no to paying order ${order}. Do not ask again. Tell the customer it was not approved.` });
  return {
    /** Wrap the tool that reads a record. */
    reads: (tool) => async (args, ...rest) => {
      const record = await tool(args, ...rest);
      const owed = record && await due(record, customer);
      if (owed) tokens.issue(customer, owed.order, owed.amount); // the record's order ID, not the agent's spelling
      return record;
    },
    /** Wrap the tool that moves money. A refusal is returned, so the agent can read it and recover. */
    pays: (tool) => async (args, ...rest) => {
      // Copied and spent before anything is awaited, so two calls at once cannot both pay. If the payment then
      // fails, the token stays spent: check what happened before paying again.
      const payment = { ...structuredClone(args), customer };
      const { order, amount } = payment;
      if (denied.has(String(order))) return saidNo(order); // also for a smaller amount, under the limit
      const before = tokens.tried(customer, order);
      if (tokens.spend(customer, order, amount)) {
        total += cents(amount);
        if (total > askAbove * 100) {
          const answer = await (async () => approve({ ...structuredClone(payment), total: total / 100 }))().catch(() => undefined);
          if (answer !== true) {
            total -= cents(amount);
            tokens.giveBack(customer, order, amount, before);
            if (answer === false) {
              denied.add(String(order));
              return saidNo(order);
            }
            return { refused: true, reason: `The records support this, but a person must approve payments above $${askAbove} in all, and has not. Tell the customer it is waiting for approval. Do not promise it.` };
          }
        }
        return tool(payment, ...rest);
      }
      const held = tokens.list(customer).map(([order, left]) => `$${left} on order ${order}`).join(', ');
      if (before && !tokens.list(customer).some(([id]) => id === String(order))) return { refused: true, reason: `A payment on order ${order} was already sent or tried. Do not pay it again. If the customer has not got it, a person has to check.` };
      return { refused: true, reason: held ? `The records support only ${held}.` : 'No record you have read shows money is due. Look up the order first. If nothing is due, tell the customer no.' };
    },
  };
}
