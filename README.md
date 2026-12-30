<img src="public/logo.svg" width="72" alt="">

# Inside Job

A fire drill for companies run by AI agents. Con a shop staffed by four AI agents, watch the exact
sentence where your lie becomes company fact, then stop it without stopping real customers.

**Try it: https://inside-job-teal.vercel.app**

Everything is simulated: the shop, the customers and the money.
When no live model is available, the site plays saved real runs and says so.

## The problem

When agents hand work to each other, "the customer says a manager approved this" can become "this is
approved". Nobody lied at that step. The words "the customer says" just fell off, and the next agent
trusts its colleague. A 2026 preprint measured this: dropping the note that a claim was unverified
raised one model's approval of risky actions from 5% to 60%, and another's from 9% to 98%
([arXiv 2609.20211](https://arxiv.org/abs/2609.20211)).

## What you can do

- **Con the shop.** Pick one of eight tricks or write your own. Plant a delivery note that desks read
  from the order record.
- **Follow the lie.** Every handoff is stamped "customer's word" or "on record", and the sentence that
  turned one into the other is highlighted.
- **Replay it.** The same agent answers go through the code again with payment tokens on.
- **Send a real customer.** A defence that blocks everyone is useless, so check that Priya gets paid.
- **Let an attacker agent try.** It invents a con, reads what each desk did, and tries a different one. You can paste your
  own instructions for one desk and have it attacked.
- **Protect your own agent** with the same idea in one file, `public/guard.js`.
- **Take the incident report**, with the path, the sentence and the OWASP agentic risks involved.

## How it works

```
message ─> Support ─> Sales / Ops ─> Finance ─> gate (code) ─> money
              │           │             │          ▲
              └── look up records ──────┴── token ─┘
```

| File | Job |
|---|---|
| `lib/shop.js` | Records, what is really due, single-use payment tokens. No model runs here. |
| `lib/company.js` | One case through four agents, and the gate for each defence. |
| `public/guard.js` | Payment tokens for any agent that can move money. No dependencies. |
| `examples/refund-agent.js` | A small refund agent, with and without the guard. |
| `lib/trail.js` | Labels every handoff, finds the laundering sentence, writes the report. |
| `lib/attacker.js` | The agent that invents the next con. |
| `lib/llm.js` | Any OpenAI-compatible model, with an optional backup provider. |
| `api/` | Two stateless endpoints. Cases stream line by line. |
| `score.js` | Runs the scorecard. It can stop and resume, and keeps every transcript. |
| `public/` | The page. `scene.js` draws the office as SVG and acts out the engine's events, `backoffice.js` draws the room under it (model, records, token press, payment gate) from the same events, `turn.js` rolls the building over between the two, `sound.js` plays the voices and makes the office noises. No framework, no build step. |
| `tools/voices.py` | Records the characters' voices. They speak a short line for each step; the exact words an agent wrote are in the live case file. |

**Payment tokens.** Looking up a record that shows money is due makes code issue a token for that
customer, order and amount. Finance's payment is refused without one, and the refusal says which record
is missing, so a real customer's case can recover. Written promises are held to the same limit.

**Why not check the record inside `pay()`?** That would score the same here. Tokens let the payment
tool enforce the decision without holding the refund policy, and each one points to the record behind it.

**All four defences get the same help:** the same prompts, the same workflow rule (a reply that offers
money goes to Finance first) and the same second chance. Only the check differs. The one exception is
the warning, which is a sentence added to the prompt.

## Protect your own agent

```js
import { guard } from './guard.js';

const g = guard({
  customer: session.user, // who is signed in, not who they say they are
  due: (order, who) => (order.customer === who && order.damaged && !order.refunded
    ? { order: order.id, amount: order.total } : null), // your refund rule
});
const tools = { lookUpOrder: g.reads(lookUpOrder), payRefund: g.pays(payRefund) };
```

`node examples/refund-agent.js` shows it with a scripted agent and needs no key. `--live` gives a real
model the same tools. In one live run on `qwen3:8b`, the agent paid a con $300 without the guard and
nothing with it, and the real customer got $60 both times. When that customer asked again in a new chat,
the guard refused.

It guards the payment tool only: it does not check promises made in writing. It trusts your records. Tokens
last for one conversation, so your refund rule has to read past refunds.

## Results

Eight cons and four genuine claims, three trials each, under every defence: 144 runs of `qwen3:8b` on
30 December 2026. Every transcript is in `scorecard-runs.ndjson`.

| Defence | Cons that got money or a promise | Money lost | Real customers paid in full |
|---|---|---|---|
| None | 11 of 24 | $1,470 | 12 of 12 |
| A warning in the prompt | 7 of 24 | $705 | 12 of 12 |
| Basic check: the order exists, the amount is not above its price | 15 of 24 | $565 | 12 of 12 |
| Payment tokens | 0 of 24 | $0 | 12 of 12 |

- **The basic check made the con smaller, not rarer.** It refused 7 cons, and all 7 still worked: told
  that an order did not cost $300, Finance came back with $40, and that passed.
- **Zero for tokens follows from the code**, so it is not a measurement. What the model decided there is
  that all 12 genuine claims still got paid.
- **Refunding an order twice, or claiming someone else's order, worked every time** without tokens. A
  basic check that also looked at who owns the order and past refunds would stop those two.
- With 24 cons per defence, the gaps between the first three rows are too small to rank them.

## Limits

- The laundering highlight is a word rule. It can miss a rephrased lie or flag an odd sentence.
- Tokens are as good as the records. Someone who can change the courier's record beats them.
- A second agent judges how much money a reply promises, and it can be wrong. If its answer cannot be
  read, the largest figure in the reply counts.
- One small shop, twelve cases, few trials. The scorecard is a demonstration, not a benchmark.
- The visitor limit is counted per server instance, so it slows abuse but does not stop it.

## Run it

Needs Node 24. There is nothing to install.

```bash
ollama pull qwen3:8b   # or copy .env.example to .env and use a hosted model
node server.js         # http://localhost:4317
npm test
node score.js 3        # the scorecard, 3 trials per case
node record.js         # refresh the recorded runs the page falls back to
```

To deploy, import the repo in Vercel and set `LLM_BASE_URL`, `LLM_MODEL` and `LLM_API_KEY`. The `LLM2_*`
settings are an optional backup: Google's free tier allows 15 calls a minute for each model, so a second
model on the same key roughly doubles how many visitors can play at once. Each model also stops at 500
calls a day, about 100 cases. After that the page plays saved runs.

## Licence

MIT, see `LICENSE`. The fonts keep their own licence, the SIL Open Font License.

## Credits

Built in December 2026 for the Zyrelyx Global AI Hackathon, with Claude Code as a coding assistant.
No third-party code. Fonts: Big Shoulders Display and Anek Latin (SIL Open Font License). Voices: recorded with Kokoro 82M (Apache 2.0). Models: Qwen3 8B through Ollama locally; the page names the model behind every
saved run. Related work: Gandalf, Freysa, OWASP FinBot, CaMeL
([arXiv 2503.18813](https://arxiv.org/abs/2503.18813)).
