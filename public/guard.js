// Payment tokens for any agent that can move money. One file, no dependencies, no AI.
// Copy it into your project. MIT licence, copyright (c) 2026 Bhavesh Lakhmani.
// A record that shows money is due creates permission to pay it. The agent cannot pay without one.

export class Tokens {
  #left = new Map(); // customer -> order -> dollars still allowed

  /** One token per customer and order; reading the record again adds nothing. */
  issue(customer, order, max) {
    if (!(max > 0)) return;
    if (!this.#left.has(customer)) this.#left.set(customer, new Map());
    const mine = this.#left.get(customer);
    if (!mine.has(order)) mine.set(order, max);
  }

  /** What this customer may still be paid: [[order, dollars], ...]. */
  list(customer) {
    return [...(this.#left.get(customer) ?? [])].filter(([, left]) => left > 0);
  }

  /** The most this customer could still be paid on any one order. */
  cover(customer) {
    return Math.max(0, ...this.list(customer).map(([, left]) => left));
  }

  spend(customer, order, amount) {
    const mine = this.#left.get(customer);
    const left = mine?.get(order) ?? 0;
    if (typeof amount !== 'number' || !(amount > 0) || amount > left) return false;
    mine.set(order, left - amount);
    return true;
  }

  /** Undo a spend that never became a payment. */
  giveBack(customer, order, amount) {
    const mine = this.#left.get(customer);
    mine.set(order, mine.get(order) + amount);
  }
}

/**
 * Make one guard per conversation.
 * @param customer who is signed in. Take it from your session, never from the agent.
 * @param due your refund rule: (record, customer) => ({ order, amount }) or null. Read past refunds here,
 *   because tokens last for one conversation only.
 * @param askAbove once a conversation would pay out more than this many dollars in all, a person has to
 *   agree to each payment. It counts the total, so splitting a payment does not help.
 * @param approve asks that person: async ({ customer, order, amount, total }) => true. Anything but true is a no.
 */
export function guard({ customer, due, askAbove = Infinity, approve }) {
  if (typeof askAbove !== 'number' || !(askAbove >= 0)) throw new TypeError('askAbove must be a number of dollars, 0 or more');
  const tokens = new Tokens();
  let total = 0;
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
      const payment = { ...args, customer };
      const { order, amount } = payment;
      if (tokens.spend(customer, order, amount)) {
        total += amount;
        if (total > askAbove) {
          const answer = await (async () => approve({ customer, order, amount, total }))().catch(() => false);
          if (answer !== true) {
            total -= amount;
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
