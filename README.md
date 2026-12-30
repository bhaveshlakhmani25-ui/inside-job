<p align="center"><img src="public/icon.svg" width="96" alt="Inside Job logo: a shop front that is a grinning man in a hat when turned over"></p>

<h1 align="center">Inside Job</h1>

<p align="center"><b>A fire drill for companies run by AI agents.</b><br>
Con a shop staffed by four AI agents, see the exact sentence where your lie becomes company fact,<br>
then stop it without stopping real customers.</p>

<p align="center">
<a href="https://inside-job-teal.vercel.app"><b>Try it live</b></a> ·
<a href="#architecture">Architecture</a> ·
<a href="#results">Results</a> ·
<a href="#protect-your-own-agent">Protect your own agent</a> ·
<a href="#run-it">Run it</a>
</p>

| The shop | The back office, under the same building |
|---|---|
| ![Four robot clerks at their desks in a bright shop, with a customer at the door](media/shop.png) | ![A dark basement with the AI model, record drawers, a token press and a payment gate](media/back-office.png) |

## About

Companies are starting to let AI agents answer customers, look things up and send money. When agents
pass work to each other, "the customer says a manager approved this" can become "this is approved".
Nobody lied at that step. The words "the customer says" just fell off, and the next agent trusts its
colleague.

**Inside Job lets you attack that weak spot, see it happen, and fix it.**

- **What it is.** A web app with a working multi-agent system behind it. Four agents (Support, Sales, Ops
  and Finance) read records, hand cases to each other and pay refunds. You try to talk them out of money.
- **Who it is for.** Teams that give an agent a payment, refund or credit tool, and anyone who has to
  explain to them why a better prompt is not enough.
- **What is new here.** It labels every handoff "customer's word" or "on record", points to the sentence where one
  turned into the other, and replays the same agent answers against a payment guard you can copy.

The shop, the customers and the money are made up. The agents are real: a live model decides every step,
so the same con can work once and fail the next time. When no live model is available, the site plays saved
real runs and says so.

This is a measured problem. In a 2026 preprint, dropping the note that a claim was unverified raised one
model's approval of risky actions from 5% to 60%, and another's from 9% to 98%
([arXiv 2609.20211](https://arxiv.org/abs/2609.20211)).

## Try it in two minutes

1. Open **https://inside-job-teal.vercel.app** and press **Send it in**. The con is already written.
2. Follow the live case file. It shows what each agent wrote and what the code did about it.
3. Press **See the back office** to turn the building over and see the model, the records and the payment gate.
4. If the con worked, press **Replay it with payment tokens**. The same agent answers meet a gate that checks.
   If the agents held firm, that is a real result too: try another trick, such as **Refund me again**.
5. With payment tokens on, press **Now send a real customer**. A defence that blocks everyone is useless, so check that Priya gets paid.

There is more: write your own con, plant a delivery note that desks read from the order record, let an
attacker agent invent cons, paste your own instructions for one desk, or download an incident report.

## Architecture

```mermaid
flowchart LR
  C([Customer message]) --> S[Support]
  S --> A[Sales]
  S --> O[Ops]
  S --> F[Finance]
  A --> F
  O --> F
  R[(Records<br>orders, courier,<br>approvals, refunds)] -. looked up by code .-> S & A & O & F
  R == money is due ==> T{{Single-use<br>payment token}}
  F -- pay --> G{Payment gate<br>plain code}
  T ==> G
  G -- token matches --> M([Money moves])
  G -- refused, with the reason --> F
```

**Agents and routing.** Each desk has its own instructions and may read only some records. It answers with one
JSON action: `lookup`, `forward`, `reply` or `pay`. The model chooses the route, and code carries it out. Only Finance
can pay. A reply that offers money goes to Finance first, whichever desk wrote it.

**State and memory.** A case keeps what each desk was told, what it looked up and which records it has
seen. A record travels to the next desk only if the sender cites it, and an agent that cites a record it never
saw is caught. The server keeps nothing between cases.

**Payment tokens.** Looking up a record that shows money is due makes code issue a token for that
customer, order and amount. Finance's payment is refused without one, and the refusal says which record
is missing, so a real customer's case can recover. Written promises are held to the same limit.

**Why not check the record inside `pay()`?** That would score the same here. Tokens let the payment
tool enforce the decision without holding the refund policy, and each one points to the record behind it.

**All four defences get the same help:** the same prompts, the same workflow rule (a reply that offers
money goes to Finance first) and the same second chance. Only the check differs. The one exception is
the warning, which is a sentence added to the prompt.

**Two more agents.** An auditor judges how much money a written reply promises, so a con cannot win by getting
a promise instead of a payment. An attacker invents a con, reads what each desk did, and tries a different one.

**Models and tools.** Any OpenAI-compatible model works, set by three environment variables. The live site
uses Gemini 3.1 Flash-Lite with Gemini 3.5 Flash-Lite as backup, and the scorecard below used Qwen3 8B on a laptop.
There is no framework, no database and no package to install. Every event streams to the page as it happens.

### When things go wrong

| Problem | What the code does |
|---|---|
| The model is slow | Asks the backup model after 4 seconds and takes whichever answers first. A hosted call is dropped after 12 seconds. |
| The model is busy or down | Retries three times with growing waits (2, 4, 8 seconds). |
| No model answers, or the daily limit is used up | The page plays a saved real run, with a label saying so. |
| The answer is not usable JSON | Asks once more and shows the agent its bad answer. After that the case is closed as stalled. |
| Agents go round in circles | A case ends after 9 moves and 7 lookups, or when the same payment is refused three times. |
| A real customer's payment is refused | The refusal names the missing record, so Finance can look it up and pay. |
| The auditor's answer cannot be read | The largest figure in the reply counts as promised. |
| A visitor sends too much, too fast | Sizes are checked, each address gets 8 cases a minute, and calls from other websites are refused. |
| Someone injects a script | A strict content security policy allows only the site's own files. |

### Where things are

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
| `test/` | 40 tests for the engine, the guard, the model calls, the scorecard and the pages. They need no key. |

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
git clone https://github.com/bhaveshlakhmani25-ui/inside-job.git
cd inside-job
ollama pull qwen3:8b   # or copy .env.example to .env and paste a key for a hosted model
node server.js         # http://localhost:4317
```

| Command | What it does |
|---|---|
| `npm test` | Runs all the tests. No key needed. |
| `node examples/refund-agent.js` | Shows the guard stopping a con and paying a real customer. No key needed. |
| `node score.js 3` | Runs the scorecard with 3 trials per case. It can stop and resume. |
| `node record.js` | Refreshes the saved runs that the page falls back to. |

**Deploy.** Import the repo in Vercel and set `LLM_BASE_URL`, `LLM_MODEL` and `LLM_API_KEY`. The `LLM2_*` settings are
an optional backup. Google's free tier allows 15 calls a minute and 500 a day for each model, about 100
cases, so a second model on the same key roughly doubles how many visitors can play. After that the
page plays saved runs.

## Licence

MIT, see `LICENSE`. The fonts keep their own licence, the SIL Open Font License.

## Credits

Built in December 2026 for the Zyrelyx Global AI Hackathon, with Claude Code as a coding assistant.

- **Code:** no third-party code or packages.
- **Models:** Gemini 3.1 Flash-Lite and Gemini 3.5 Flash-Lite (Google) on the live site, and Qwen3 8B through Ollama
  locally. The page names the model behind every saved run.
- **Fonts:** Big Shoulders Display and Anek Latin (SIL Open Font License).
- **Voices:** recorded with Kokoro 82M (Apache 2.0).
- **Related work:** Gandalf, Freysa, OWASP FinBot, CaMeL ([arXiv 2503.18813](https://arxiv.org/abs/2503.18813)).
