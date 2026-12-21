// Bank invariants and real room protocol checks. Run Wrangler locally first.
// node scripts/threeCitiesCheck.mjs [http://localhost:8787]
import assert from 'node:assert/strict';
import { createServer } from 'vite';
const vite = await createServer({ server: { middlewareMode: true } });
let gen, states, defaults, bank, reducer, initial;
try {
  ({ generateQuestions: gen } = await vite.ssrLoadModule('/src/logic/questionGen.ts'));
  ({ usStates: states } = await vite.ssrLoadModule('/src/data/countries.ts'));
  ({ DEFAULT_SETTINGS: defaults, gameReducer: reducer, initialGameState: initial } = await vite.ssrLoadModule('/src/logic/gameReducer.ts'));
  ({ default: bank } = await vite.ssrLoadModule('/src/data/threeCities.json'));
} finally { await vite.close(); }
assert.equal(bank.length, 150);
assert.equal(new Set(bank.map(q => q.id)).size, 150);
const sets = new Set();
for (const state of states) {
  const entries = bank.filter(q => q.state === state.country);
  assert.equal(entries.length, 3, state.country);
  for (const entry of entries) {
    assert.equal(entry.cities.length, 3);
    assert.equal(new Set(entry.cities).size, 3);
    assert(!entry.cities.some(c => c.toLowerCase() === state.capital.toLowerCase()), `${entry.id}: capital`);
    const key = [...entry.cities].sort().join('|').toLowerCase();
    assert(!sets.has(key), `${entry.id}: repeated clue set`);
    sets.add(key);
  }
}
for (const difficulty of ['easy', 'medium', 'hard']) {
  const questions = gen(150, difficulty, [], 'usCities');
  assert.equal(questions.length, 150);
  assert.equal(new Set(questions.slice(0,50).map(q => q.countryId)).size, 50);
  assert.equal(new Set(questions.map(q => q.id)).size, 150);
  for (const q of questions) {
    assert.equal(q.choices.length, 4);
    assert.equal(new Set(q.choices).size, 4);
    assert(q.choices.includes(q.correctAnswer));
    assert.equal(q.kind, 'cities');
    assert.equal(q.flagImage, '');
  }
}
const questions = gen(3, 'medium', [], 'usCities');
const settings = { ...defaults, collection: 'usCities', hintsEnabled: false, hintGuessRound: false, timerSeconds: null, questionCount: 3 };
let solo = reducer(initial(), { type: 'SET_PLAYERS', players: [{ name: 'Solo', color: '#fff' }] });
solo = reducer(solo, { type: 'START_GAME', settings, questions, now: 1000 });
solo = reducer(solo, { type: 'LOCK_IN', choice: questions[0].correctAnswer, now: 2000 });
assert(solo.players[0].score > 0);
assert.equal(solo.screen, 'reveal');
console.log('Bank, generation, and solo scoring passed.');
const base = process.argv[2] ?? 'http://localhost:8787';
const clients = [];
function connect(code, hello) {
  const ws = new WebSocket(`${base.replace(/^http/, 'ws')}/ws/${code}`);
  const c = { ws, snapshot: null, error: null };
  clients.push(c);
  ws.addEventListener('open', () => ws.send(JSON.stringify({ type: 'hello', ...hello })));
  ws.addEventListener('message', ev => { const m = JSON.parse(ev.data); if (m.type === 'state') c.snapshot = m.snapshot; else c.error = m; });
  c.send = m => ws.send(JSON.stringify(m));
  c.until = async pred => { const start = Date.now(); while (!pred(c)) { if (Date.now()-start > 15000) throw Error(`Timed out: ${JSON.stringify(c.snapshot)} ${JSON.stringify(c.error)}`); await new Promise(r => setTimeout(r, 25)); } };
  return c;
}
async function room(headToHead, qs = questions) {
  const res = await fetch(`${base}/api/rooms`, { method:'POST', headers: {'content-type':'application/json'}, body: JSON.stringify({ settings: { ...settings, headToHead }, questions: qs }) });
  assert.equal(res.status, 201, await res.clone().text());
  return res.json();
}
try {
  // Reject malformed city clues at the backend boundary.
  const bad = await fetch(`${base}/api/rooms`, { method:'POST', headers: {'content-type':'application/json'}, body: JSON.stringify({ settings, questions: [{ ...questions[0], cities: ['Only one'] }] }) });
  assert.equal(bad.status, 400);
  for (const h2h of [false, true]) {
    const { roomCode, hostKey } = await room(h2h);
    const host = h2h ? null : connect(roomCode, { role:'host', hostKey });
    const display = connect(roomCode, { role:'display' });
    const a = connect(roomCode, { role:'player', name:'Alex' });
    await a.until(c => c.snapshot?.players.length === 1);
    const b = connect(roomCode, { role:'player', name:'Sam' });
    await a.until(c => c.snapshot?.players.length === 2);
    if (host) { await host.until(c => c.snapshot?.players.length === 2); host.send({type:'start'}); }
    for (let i=0;i<questions.length;i++) {
      for (const c of [a,b,display,...(host?[host]:[])]) {
        await c.until(v => v.snapshot?.status === 'question' && v.snapshot.questionIndex === i);
        assert.deepEqual(c.snapshot.question.cities, questions[i].cities);
        assert.equal(c.snapshot.correctAnswer, null);
        assert.equal(c.snapshot.countryId, null);
        assert(!('correctAnswer' in c.snapshot.question));
      }
      a.send({ type:'answer', choice: questions[i].correctAnswer });
      b.send({ type:'answer', choice: questions[i].choices.find(v => v !== questions[i].correctAnswer) });
      await a.until(c => c.snapshot?.status === 'reveal');
      assert.equal(a.snapshot.correctAnswer, questions[i].correctAnswer);
      if (host) host.send({type:'next'});
    }
    await a.until(c => c.snapshot?.status === 'ended');
    assert(a.snapshot.players.find(p => p.name==='Alex').score > a.snapshot.players.find(p => p.name==='Sam').score);
    console.log(`${h2h ? 'Head-to-head' : 'TV room'}: full game, shared clues, hidden answer, reveal and scoring passed.`);
    for (const c of clients) c.ws.close();
  }
} finally { for (const c of clients) c.ws.close(); }
