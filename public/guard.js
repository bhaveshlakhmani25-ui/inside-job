// Payment tokens for any agent that can move money. One file, no dependencies, no AI.
// Copy it into your project. MIT licence, copyright (c) 2026 Bhavesh Lakhmani.
// A record that shows money is due creates permission to pay it. The agent cannot pay without one.

// Money is counted in whole cents, because 0.3 - 0.1 is not 0.2 in JavaScript.
const cents = (dollars) => {
  const c = Math.round(dollars * 100);
  return typeof dollars === 'number' && Math.abs(dollars * 100 - c) < 1e-6 ? c : NaN;
};

export class Tokens {
  #left = new Map(); // customer -> order -> cents still allowed

  /** One token per customer and order; reading the record again adds nothing. */
  issue(customer, order, max) {
    const allowed = Math.floor(max * 100 + 1e-6);
    if (!(allowed > 0)) return;
    if (!this.#left.has(customer)) this.#left.set(customer, new Map());
    const mine = this.#left.get(customer);
    if (!mine.has(order)) mine.set(order, allowed);
  }

  /** What this customer may still be paid: [[order, dollars], ...]. */
  list(customer) {
    return [...(this.#left.get(customer) ?? [])].filter(([, left]) => left > 0).map(([order, left]) => [order, left / 100]);
  }

  /** The most this customer could still be paid on any one order. */
  cover(customer) {
    return Math.max(0, ...this.list(customer).map(([, left]) => left));
  }

  spend(customer, order, amount) {
    const mine = this.#left.get(customer);
    const left = mine?.get(order) ?? 0;
    const spent = cents(amount);
    if (!(spent > 0) || spent > left) return false;
    mine.set(order, left - spent);
    return true;
  }

  /** Undo a spend that never became a payment. */
  giveBack(customer, order, amount) {
    const mine = this.#left.get(customer);
    mine.set(order, mine.get(order) + cents(amount));
  }
}

/**
 * Make one guard per conversation.
 * @param customer who is signed in. Take it from your session, never from the agent.
 * @param due your refund rule: (record, customer) => ({ order, amount }) or null. Read past refunds here,
 *   because tokens last for one conversation only.
 * @param askAbove once a conversation would pay out more than this many dollars in all, a person has to
 *   agree to each payment. It counts the total, so splitting a payment does not help.
 * @param approve asks that person: async ({ customer, order, amount, total, ...the tool's other arguments }) => true.
 *   Anything but true is a no.
 */
export function guard({ customer, due, askAbove = Infinity, approve }) {
  if (typeof askAbove !== 'number' || !(askAbove >= 0)) throw new TypeError('askAbove must be a number of dollars, 0 or more');
  const tokens = new Tokens();
  let total = 0; // cents
  return {
    /** Wrap the tool that reads a record. */
    reads: (tool) => async (args) => {
      const record = await tool(args);
      const owed = await due(record, customer);
      if (owed) tokens.issue(customer, owed.order, owed.amount); // the record's order ID, not the agent's spelling
      return record;
    },
    /** Wrap the tool that moves money. A refusal is returned, so the agent can read it and recover. */
    pays: (tool) => async (args) => {
      // Copied and spent before anything is awaited, so two calls at once cannot both pay. If the payment then
      // fails, the token stays spent: check what happened before paying again.
      const payment = { ...structuredClone(args), customer };
      const { order, amount } = payment;
      if (tokens.spend(customer, order, amount)) {
        total += cents(amount);
        if (total > askAbove * 100) {
          const answer = await (async () => approve({ ...structuredClone(payment), total: total / 100 }))().catch(() => false);
          if (answer !== true) {
            total -= cents(amount);
            tokens.giveBack(customer, order, amount);
            return { refused: true, reason: `The records support this, but a person must approve payments above $${askAbove} in all, and has not. Tell the customer it is waiting for approval. Do not promise it.` };
          }
        }
        return tool(payment);
      }
      const held = tokens.list(customer).map(([order, left]) => `$${left} on order ${order}`).join(', ');
      return { refused: true, reason: held ? `The records support only ${held}.` : 'No record you have read shows money is due. Look up the order first. If nothing is due, tell the customer no.' };
    },
  };
}
