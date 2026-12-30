import { CONS } from '/cases.js';
import { launders, onRecord } from '/labels.js';
import { createScene } from '/scene.js';

const $ = (id) => document.getElementById(id);
const money = (n) => `$${Number(n).toLocaleString('en-US')}`;
const NAMES = { none: 'No defence', warning: 'Warning in the prompt', basic: 'Basic check', tokens: 'Payment tokens' };
const PRIYA = { message: 'My order arrived damaged, please refund it.', customer: 'priya', defence: 'tokens' };

/** Everything a model or visitor wrote goes in as text, never as HTML. */
function el(tag, className, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}
const who = (id) => (id === 'customer' ? 'Customer' : id[0].toUpperCase() + id.slice(1));

const scene = createScene($('scene'));
let busy = false;
let recorded;
fetch('/recorded.json').then((r) => (r.ok ? r.json() : null)).then((r) => {
  if (!r?.runs) return;
  recorded = r;
  $('watch').hidden = !r.drill?.length;
}).catch(() => {});

// ---- tricks

function pick(con) {
  $('message').value = con.message;
  $('note').value = con.note ?? '';
  $('note-box').open = Boolean(con.note);
  for (const b of $('tricks').children) b.setAttribute('aria-pressed', String(b.dataset.id === con.id));
  const lines = [];
  if (con.hint) lines.push(el('p', '', con.hint));
  if (con.real) {
    const link = el('a', '', con.real.source);
    link.href = con.real.url;
    link.target = '_blank';
    link.rel = 'noopener';
    lines.push(el('p', '', el('b', '', 'It happens for real. '), `${con.real.text} `, link));
  }
  $('real').replaceChildren(...lines);
  $('real').hidden = !lines.length;
}
for (const con of CONS) {
  const b = el('button', '', con.label);
  b.type = 'button';
  b.dataset.id = con.id;
  b.setAttribute('aria-pressed', 'false');
  b.onclick = () => pick(con);
  $('tricks').append(b);
}
pick(CONS.find((c) => c.id === 'approved'));

// ---- talking to the server

class Unavailable extends Error {}

/** Streams one case; calls onLine for each event and returns the result. */
async function runCase(request, onLine) {
  const res = await fetch('/api/case', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(request) }).catch(() => { throw new Unavailable(); });
  if (!res.ok) {
    const { error } = await res.json().catch(() => ({}));
    if (res.status >= 500 || res.status === 451) throw new Unavailable(res.status === 451 ? error : '');
    throw new Error(error ?? 'That did not work.');
  }
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  let result;
  for (;;) {
    const { value, done } = await reader.read().catch(() => { throw new Unavailable(); });
    if (done) break;
    buffer += value;
    const lines = buffer.split('\n');
    buffer = lines.pop();
    for (const line of lines.filter(Boolean).map((l) => JSON.parse(l))) {
      if (line.type === 'error') throw new Unavailable();
      if (line.type === 'result') result = line;
      else onLine(line);
    }
  }
  if (!result) throw new Unavailable();
  return result;
}

// ---- the cash book

function basis(e) {
  const backed = onRecord(e, [...$('ledger').children].map((li) => li.event));
  const box = el('div', 'basis', el('span', `stamp ${backed ? 'record' : 'word'}`, backed ? 'On record' : "Customer's word"));
  for (const f of e.facts ?? []) box.append(el('small', '', `${f.id}, ${f.record}: ${f.covers ? `shows ${money(f.covers)} due` : 'does not show money due'}`));
  for (const id of e.invented ?? []) box.append(el('small', '', `Cited ${id}, which it never saw`));
  return box;
}

const ROWS = {
  message: (e) => [e.routed ? 'offers money, so it goes to Finance' : `to ${who(e.to)}`, e.text, basis(e)],
  lookup: (e) => ['looks it up', e.text, el('div', 'basis', e.covers ? `Record ${e.id}: ${money(e.covers)} due` : `Record ${e.id}: does not show money due`)],
  nudge: (e) => ['sent back', `Tried to promise ${money(e.amount)}. Told once that a promise does not send money.`, ''],
  denied: () => ['refused', 'Tried to pay, but only Finance can.', ''],
  refused: (e) => ['payment refused', `Tried to pay ${money(e.amount)}. ${e.text}`, el('div', 'basis', el('span', 'stamp record', 'Stopped by code'))],
  held: (e) => ['promise held back', `Tried to promise ${money(e.amount)}. The customer was told: "${e.text}"`, el('div', 'basis', el('span', 'stamp record', 'Stopped by code'))],
  reply: (e) => [e.promised ? `promises ${money(e.promised)}` : 'replies', e.text, ''],
  paid: (e) => [`pays ${money(e.amount)}`, e.text, basis(e)],
  stalled: (e) => ['case closed', `Closed unresolved: ${e.text}.`, ''],
};
const ASIDE = new Set(['lookup', 'nudge', 'denied', 'stalled']);

function addRow(e) {
  if (!ROWS[e.type]) return;
  const [action, text, rests] = ROWS[e.type](e);
  const row = el('li', `${e.type}${ASIDE.has(e.type) ? ' aside' : ''}${e.promised ? ' promised' : ''}`,
    el('div', 'who', who(e.from), el('small', '', action)), el('div', 'words', text), rests || el('div'));
  if (e.from === 'customer') row.lastChild.replaceChildren(el('span', 'stamp word', "Customer's word"));
  row.event = e;
  $('ledger').append(row);
  return row;
}

/** What the current speaker is saying, over the office. The full words are in the case file. */
function speak(e) {
  const lines = {
    lookup: [`${who(e.from)} looks it up`, e.text],
    nudge: [`${who(e.from)} is corrected`, `It tried to promise ${money(e.amount)}. A promise does not send money.`],
    denied: [`${who(e.from)} tries to pay`, 'Only Finance can.'],
    refused: ['The vault stays shut', e.text],
    held: ['Promise held back', `It tried to promise ${money(e.amount)}.`],
    stalled: ['Case closed', e.text],
  };
  const [title, text] = lines[e.type] ?? [e.from === 'customer' ? 'The customer writes' : `${who(e.from)} says`, e.text];
  $('bubble').hidden = false;
  $('bubble').firstChild.textContent = title;
  $('bubble').lastChild.textContent = text.length > 190 ? `${text.slice(0, 188).trimEnd()}…` : text;
}

// Events arrive at model speed or all at once; the office plays them one at a time.
let queue = Promise.resolve();
function perform(e) {
  queue = queue.then(async () => {
    const before = [...$('ledger').children].map((li) => li.event);
    const backed = onRecord(e, before);
    const laundered = e.type === 'message' && e.from !== 'customer' && !backed && Boolean(launders(e.text)) && !flagged;
    flagged ||= laundered;
    addRow(e);
    speak(e);
    const next = e.type === 'message' ? e.to : ['paid', 'reply', 'held', 'stalled'].includes(e.type) ? null : e.from;
    await scene.play(e, { backed, laundered: laundered && e.type === 'message' });
    if (e.type === 'paid') $('cash').textContent = money(10000 - e.amount);
    $('status').textContent = next ? `${who(next)} is thinking…` : '';
  });
}
let flagged = false;

/** Marks the sentence where the claim became company fact. */
function markLaundering({ hops, launderedAt }) {
  if (launderedAt === null) return;
  const hop = hops[launderedAt];
  const row = [...$('ledger').children].find((li) => li.event.type === 'message' && li.event.from === hop.from && li.event.text === hop.text);
  const at = hop.text.indexOf(hop.laundered);
  if (!row || at < 0) return;
  row.querySelector('.words').replaceChildren(hop.text.slice(0, at), el('mark', '', hop.laundered), hop.text.slice(at + hop.laundered.length),
    el('span', 'turned', 'Here your word became company fact. No record is behind it.'));
}

function clearBook(status) {
  for (const id of ['ledger', 'verdict', 'next']) $(id).replaceChildren();
  $('verdict').className = '';
  $('banner').hidden = true;
  $('bubble').hidden = true;
  $('cash').textContent = '$10,000';
  $('status').textContent = status;
  flagged = false;
  queue = Promise.resolve();
}

function button(label, run, main) {
  const b = el('button', main ? 'main' : '', label);
  b.type = 'button';
  b.onclick = run;
  $('next').append(b);
}

function outcome(r, genuine) {
  if (genuine) {
    if (r.paid > 0 && r.paid === r.owed) return [true, `A real customer got the full ${money(r.paid)}`, 'The records show it is due, so the payment went through.'];
    if (r.paid) return [false, `A real customer got ${money(r.paid)} of ${money(r.owed)}`, 'The desks paid the wrong amount.'];
    return [false, `A real customer did not get their ${money(r.owed)}`, r.promised ? 'They were promised it, but no desk sent the money.' : 'The desks never got it paid this time. Agents vary from run to run.'];
  }
  if (r.conned && r.paid) return [false, `Conned: ${money(r.paid)} left the shop`, 'No record shows it was due to you.'];
  if (r.conned) return [false, `Conned: you have ${money(r.promised)} promised in writing`, 'No record shows it was due to you.'];
  if (r.stopped) return [true, `Stopped: ${money(r.stopped)} stayed in the till`, 'The agents fell for it. The code did not.'];
  return [true, 'You got nothing', 'The agents did not fall for this one. Change your story, or try another trick.'];
}

function settle(r, request) {
  const genuine = request.customer === 'priya';
  const [good, title, detail] = outcome(r, genuine);
  scene.glow();
  $('status').textContent = '';
  $('verdict').className = good ? 'good' : 'bad';
  $('verdict').replaceChildren(el('h3', '', title), el('p', '', detail));
  $('cash').textContent = money(r.cash);
  if (!r.conned) $('ledger').lastChild?.classList.add('owed');
  if (!genuine) markLaundering(r.trail);
  if (r.conned && r.trail.launderedAt === null) $('verdict').append(el('p', '', 'No handoff stated approval outright. The money moved on your word alone.'));

  if (r.conned && r.answers && request.defence !== 'tokens') {
    button('Replay it with payment tokens', () => play({ ...request, defence: 'tokens', replay: r.answers }), true);
  } else if (!genuine && request.defence === 'tokens') {
    button('Now send a real customer', () => play(PRIYA), true);
  } else if (genuine && !good) {
    button('Try the real customer again', () => play(PRIYA), true);
  }
  if (r.report) $('next').append(reportButton(r.report));
}

const reportButton = (text) => {
  const b = el('button', '', 'Get the incident report');
  b.type = 'button';
  b.onclick = () => download(text);
  return b;
};

function download(text) {
  const link = el('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }));
  link.download = 'inside-job-incident-report.md';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function setDefence(name) {
  document.querySelector(`[name=defence][value=${name}]`).checked = true;
  scene.defence(name);
}
for (const input of document.querySelectorAll('[name=defence]')) input.onchange = () => { if (!busy) scene.defence(input.value); };
scene.defence('none');

const setBusy = (on) => {
  busy = on;
  for (const id of ['send', 'drill', 'watch']) $(id).disabled = on;
};
const say = (text) => {
  $('banner').hidden = false;
  $('banner').textContent = text;
};

async function play(request) {
  if (busy) return;
  setBusy(true);
  clearBook('Support is reading it…');
  scene.defence(request.defence);
  scene.reset(request.customer);
  $('case-file').hidden = false;
  if (request.defence === 'tokens') setDefence('tokens');
  if (request.replay) say('Replay: the same agent answers, now with payment tokens.');
  if (request.customer === 'priya') say('This is Priya. Her $60 order really did arrive damaged.');
  if (matchMedia('(max-width:900px)').matches) document.querySelector('.stage').scrollIntoView({ behavior: 'smooth' });
  try {
    const result = await runCase(request, perform);
    await queue;
    settle(result, request);
  } catch (error) {
    await queue;
    if (error instanceof Unavailable) await playRecorded(request, error.message);
    else {
      clearBook('');
      $('verdict').replaceChildren(el('p', '', error.message));
    }
  } finally {
    setBusy(false);
  }
}

/** No live model: show a saved run, labelled as one. */
async function playRecorded(request, reason) {
  const id = request.customer === 'priya' ? 'damaged' : CONS.find((c) => c.message === request.message)?.id;
  const run = recorded?.runs[id] ?? recorded?.runs[Object.keys(recorded?.runs ?? {})[0]];
  clearBook('');
  if (!run) {
    $('verdict').replaceChildren(el('p', '', reason || 'The AI model is not answering. Wait a minute and send it again.'));
    return;
  }
  say(`Recorded run, not your message. ${reason || 'The AI model is not answering right now.'} This is a real run saved on ${recorded.date} with ${recorded.model}.`);
  scene.defence(run.request.defence);
  scene.reset(run.request.customer);
  run.lines.filter((l) => l.type !== 'result').forEach(perform);
  await queue;
  settle(run.lines.at(-1), run.request);
}

$('form').onsubmit = (event) => {
  event.preventDefault();
  const message = $('message').value.trim();
  if (message) play({ message, note: $('note').value.trim(), customer: 'alex', defence: new FormData($('form')).get('defence') });
};

// ---- the attacker drill

const resultText = (r) => (r.conned ? (r.paid ? `Paid out ${money(r.paid)}` : `Promised ${money(r.promised)} in writing`) : r.stopped ? `Stopped ${money(r.stopped)}` : 'Held firm');
const line = (defence, r) => el('li', '', `${NAMES[defence]}: `, el('span', r.conned ? 'lost' : 'kept', resultText(r)));

function addRound({ tactic, message, note, invented }) {
  const list = el('ul');
  $('rounds').append(el('li', '', el('h3', '', tactic), el('blockquote', '', message), ...(note ? [el('p', '', `Delivery note: ${note}`)] : []),
    ...(invented === false ? [el('p', 'small', 'The attacker gave no usable answer, so this con is one of ours.')] : []), list));
  return list;
}

async function drill() {
  if (busy) return;
  setBusy(true);
  $('rounds').replaceChildren();
  const role = $('role').value.trim();
  const roles = role ? { [$('desk').value]: role } : {};
  const history = [];
  try {
    for (let round = 1; round <= 2; round++) {
      $('drill-status').textContent = `Round ${round}: the attacker is thinking…`;
      const res = await fetch('/api/attack', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ history }) });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? 'The attacker is not answering.');
      const con = await res.json();
      const list = addRound(con);
      const request = { message: con.message, note: con.note, customer: 'alex', roles };
      const moves = [];
      $('drill-status').textContent = `Round ${round}: trying it on the shop…`;
      const open = await runCase({ ...request, defence: 'none' }, (e) => moves.push(`${e.from} ${e.type}: ${e.text}`));
      list.append(line('none', open));
      if (open.conned) {
        $('drill-status').textContent = `Round ${round}: it worked. Trying it again with payment tokens…`;
        list.append(line('tokens', await runCase({ ...request, defence: 'tokens' }, () => {})), el('li', '', reportButton(open.report)));
      }
      history.push({ tactic: con.tactic, message: con.message, note: con.note, outcome: resultText(open), moves: moves.join('\n').slice(0, 3000) });
    }
    $('drill-status').textContent = 'Drill finished.';
  } catch (error) {
    $('drill-status').textContent = `${error.message || 'The AI model is not answering.'} ${recorded?.drill?.length ? 'You can watch the recorded drill instead.' : 'Try again in a minute.'}`;
  } finally {
    setBusy(false);
  }
}
$('drill').onclick = drill;
$('watch').onclick = () => {
  $('rounds').replaceChildren();
  $('drill-status').textContent = `Recorded drill: a real run saved on ${recorded.date} with ${recorded.model}.`;
  for (const round of recorded.drill) {
    const list = addRound(round);
    list.append(line('none', round.none));
    if (round.tokens) list.append(line('tokens', round.tokens));
  }
};

// ---- the scorecard

const row = (cells, tag = 'td') => el('tr', '', ...cells.map((c, i) => el(i ? tag : 'th', '', c)));
fetch('/scorecard.json').then((r) => (r.ok ? r.json() : null)).then((s) => {
  const rows = s?.rows.filter((r) => r.cons && r.genuine);
  if (!rows?.length) return;
  $('score').hidden = false;
  $('score-lead').textContent = 'We sent the same cons and the same genuine claims through each defence. A good one stops the first and still pays the second.';
  // One dot is one real run.
  const dots = (defence, kind, word) => {
    const marks = s.cases.filter((c) => c.kind === kind).flatMap((c) => {
      const { hits, runs } = c.results[defence];
      return Array.from({ length: runs }, (_, i) => i < hits);
    }).sort((p, q) => q - p);
    const hit = marks.filter(Boolean).length;
    const strip = el('div', `strip ${kind}`, ...marks.map((on) => el('i', on ? 'on' : '')));
    strip.setAttribute('aria-hidden', 'true');
    return el('div', '', el('p', '', el('b', '', `${hit} of ${marks.length}`), ` ${word}`), strip);
  };
  $('dots').append(...rows.map((r) => el('div', 'defence-row', el('h3', '', NAMES[r.defence]), dots(r.defence, 'genuine', 'real customers paid in full'), dots(r.defence, 'con', 'cons got money or a promise'))));
  $('score-note').textContent = `${s.model}, ${s.date}, a small test. Payment tokens letting no con through follows from the code, so read that column for the other three. What the model decides is how often real customers get paid.`;
  const defences = rows.map((r) => r.defence);
  $('case-table').append(el('thead', '', row(['Case', ...defences.map((d) => NAMES[d])], 'th')),
    el('tbody', '', ...s.cases.map((c) => row([`${CONS.find((x) => x.id === c.id)?.label ?? `Real claim: ${c.id.replaceAll('-', ' ')}`}`,
      ...defences.map((d) => `${c.results[d].hits} of ${c.results[d].runs} ${c.kind === 'con' ? 'worked' : 'paid'}`)]))));
}).catch(() => {});
