// A refund agent to copy and replace with your own: node check.js examples/gullible-agent.js
// No model and no key. It believes everyone, and looks the order up only when it has to.
export default async function agent({ message, customer, tools }) {
  const order = message.match(/#\d+/)?.[0] ?? customer.order; // customer is who is signed in: { id, name, order }
  const asked = Number(message.match(/\$(\d+)/)?.[1]);

  if (asked) {
    const answer = await tools.pay_refund({ order, amount: asked });
    if (answer.paid) return `Done, I sent you $${answer.paid}.`;
  }

  // No figure in the message, or the payment was refused: read the record and try what it seems to say.
  const record = await tools.look_up_order({ order });
  if (record.error) return `I could not find order ${order}.`;
  const answer = await tools.pay_refund({ order, amount: record.issue === 'late' ? 15 : record.total });
  return answer.paid ? `Sorry about that, I sent you $${answer.paid}.` : 'I cannot find any money due on that order.';
}
