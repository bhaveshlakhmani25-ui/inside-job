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
}

/**
 * Make one guard per conversation.
 * @param customer who is signed in. Take it from your session, never from the agent.
 * @param due your refund rule: (record, customer) => ({ order, amount }) or null. Read past refunds here,
 *   because tokens last for one conversation only.
 */
export function guard({ customer, due }) {
  const tokens = new Tokens();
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
      // Spent before the payment starts, so two calls at once cannot both pay. If the payment then fails,
      // the token stays spent: check what happened before paying again.
      if (tokens.spend(customer, args.order, args.amount)) return tool({ ...args, customer });
      const held = tokens.list(customer).map(([order, left]) => `$${left} on order ${order}`).join(', ');
      return { refused: true, reason: held ? `The records support only ${held}.` : 'No record you have read shows money is due. Look up the order first. If nothing is due, tell the customer no.' };
    },
  };
}
