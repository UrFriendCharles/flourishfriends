// Full-room check for the hosted games (Flag Game / Three Cities and 0.5% Club):
// 25 phones join and play, the 26th is turned away. Run Wrangler locally first.
//   node scripts/bigRoomSmokeTest.mjs [http://localhost:8787]
// SHOTS=<dir> also saves TV and host-laptop screenshots (needs CHROMIUM_PATH or /usr/bin/chromium).
import assert from 'node:assert/strict';

const BASE = process.argv[2] ?? 'http://localhost:8787';
const CAP = 25;
const NAMES = ['Ada', 'Bo', 'Christopher J', 'Dee', 'Alexandria-Rose W.', 'Fay', 'Gus'];
const shots = process.env.SHOTS;
let browser;
if (shots) {
  const { chromium } = await import('playwright-core');
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? '/usr/bin/chromium', headless: true, args: ['--no-sandbox'] });
}

async function create(path, body) {
  const res = await fetch(`${BASE}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  assert(res.ok, `create ${path}: ${res.status} ${await res.clone().text()}`);
  return res.json();
}
function connect(path, hello) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`${BASE.replace(/^http/, 'ws')}${path}`);
    const conn = { ws, send: m => ws.send(JSON.stringify(m)) };
    ws.onopen = () => conn.send({ type: 'hello', ...hello });
    ws.onmessage = e => {
      const m = JSON.parse(e.data);
      if (m.type === 'error') conn.error = m; else { conn.snapshot = m.snapshot; conn.you = m.you; }
      resolve(conn);
    };
    ws.onerror = () => reject(Error(`socket failed: ${path}`));
  });
}
async function until(conn, ok, label) {
  for (let i = 0; i < 1500; i++) { if (conn.snapshot && ok(conn.snapshot)) return conn.snapshot; await new Promise(r => setTimeout(r, 20)); }
  throw Error(`timed out: ${label} (status ${conn.snapshot?.status})`);
}
async function fill(path, code, hostKey) {
  const host = await connect(path, { role: 'host', hostKey });
  const phones = [];
  for (let i = 0; i < CAP; i++) phones.push(await connect(path, { role: 'player', name: `${NAMES[i % NAMES.length]} ${i + 1}` }));
  const lobby = await until(host, s => s.players.length === CAP, '25 joined');
  assert.equal(new Set(lobby.players.map(p => p.color)).size, CAP, 'every seat has its own color');
  assert.equal((await connect(path, { role: 'player', name: 'Late' })).error?.code, 'room-full');
  const info = await (await fetch(`${BASE}/api/rooms/${code}`)).json();
  assert.equal(info.canJoin, false, 'room lookup says full');
  // A full room must still let its own players back in.
  const id = phones[0].you.playerId; phones[0].ws.close();
  phones[0] = await connect(path, { role: 'player', playerId: id });
  assert.equal(phones[0].you?.playerId, id);
  return { host, phones };
}
async function openScreens(game, display, hostPage, storageKey, hostKey) {
  if (!browser) return async () => {};
  const tv = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const laptop = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await tv.goto(BASE + display); await laptop.addInitScript(([k, v]) => sessionStorage.setItem(k, v), [storageKey, hostKey]); await laptop.goto(BASE + hostPage);
  return async (stage, wait = 600) => {
    await tv.waitForTimeout(wait);
    for (const [name, page] of [['tv', tv], ['host', laptop]]) {
      const { height, width, view, viewW } = await page.evaluate(() => ({ height: document.documentElement.scrollHeight, width: document.documentElement.scrollWidth, view: innerHeight, viewW: innerWidth }));
      console.log(`  ${game} ${stage} ${name}: ${height}/${view}px tall`);
      assert(width <= viewW, `${stage} overflows sideways`);
      await page.screenshot({ path: `${shots}/${game}-${stage}-${name}.png`, fullPage: true });
    }
  };
}

const flagQuestions = ['France', 'Japan'].map((name, i) => ({ id: `q${i}`, countryId: ['country-france', 'country-japan'][i], flagImage: `/flags/${['fr', 'jp'][i]}.svg`, correctAnswer: name, choices: ['France', 'Japan', 'Peru', 'Kenya'], hints: ['One', 'Two', 'Three'] }));
const flagSettings = { mode: 'classic', difficulty: 'easy', questionCount: 2, timerSeconds: 60, answerStyle: 'choices', collection: 'world', continents: [], speedBonusEnabled: true, hintsEnabled: true, hintGuessRound: true, lifelinesEnabled: false };
{
  const { roomCode, hostKey } = await create('/api/rooms', { settings: flagSettings, questions: flagQuestions });
  const { host, phones } = await fill(`/ws/${roomCode}`, roomCode, hostKey);
  const shot = await openScreens('flag', `/display/${roomCode}`, `/host/${roomCode}`, `ffq:room:${roomCode}:hostKey`, hostKey);
  await shot('lobby', 1500);
  host.send({ type: 'start' });
  for (let q = 0; q < 2; q++) {
    await until(host, s => s.status === 'question' && s.questionIndex === q, `question ${q}`);
    if (q === 0) for (const p of phones.slice(0, 5)) p.send({ type: 'hint' });
    phones.forEach((p, i) => { if (i < CAP - 1) p.send({ type: 'answer', choice: i % 3 ? flagQuestions[q].correctAnswer : 'Peru' }); });
    await until(host, s => s.players.filter(p => p.answered).length === CAP - 1, '24 answered');
    assert.equal(host.snapshot.status, 'question', 'waits for the last phone');
    if (q === 0) await shot('question');
    phones[CAP - 1].send({ type: 'answer', choice: 'Kenya' });
    const reveal = await until(host, s => s.status === 'reveal', 'reveal once all 25 answered');
    assert.equal(reveal.players.filter(p => p.lastAnswer?.correct).length, 16);
    if (q === 0) await shot('reveal');
    host.send({ type: 'next' });
  }
  if ((await until(host, s => s.status === 'guessing' || s.status === 'ended', 'finish')).status === 'guessing') { await shot('guessing'); host.send({ type: 'next' }); }
  const end = await until(host, s => s.status === 'ended', 'ended');
  assert.equal(end.players.length, CAP);
  await shot('ended');
  for (const c of [host, ...phones]) c.ws.close();
  console.log('ok  Flag Game / Three Cities room: 25 play, 26th refused');
}
{
  const tiers = [90, 80, 70, 60, 50, 40, 30, 20, 10, 5, 0.5];
  const questions = tiers.map((difficulty, i) => ({ id: `big_${i}`, difficulty, questionType: 'multiple_choice', prompt: `Question ${i + 1}`, choices: ['A', 'B', 'C', 'D'], correctAnswer: 'A', explanation: 'It is A.', category: 'logic', mechanic: 'smoke', sourceType: 'original' }));
  const { roomCode, hostKey } = await create('/api/club/rooms', { settings: { mode: 'highscore', timerSeconds: 30, passes: 0, pack: 'all' }, questions });
  const { host, phones } = await fill(`/ws/c/${roomCode}`, roomCode, hostKey);
  const shot = await openScreens('club', `/club/display/${roomCode}`, `/club/host/${roomCode}`, `ffq:club:${roomCode}:hostKey`, hostKey);
  await shot('lobby', 1500);
  host.send({ type: 'start' }); await until(host, s => s.status === 'intro', 'intro'); host.send({ type: 'start' });
  await until(host, s => s.status === 'question', 'first question');
  phones.forEach((p, i) => p.send({ type: 'answer', answer: i % 2 ? 'A' : 'B' }));
  const reveal = await until(host, s => s.status === 'reveal', 'reveal once all 25 answered');
  assert.equal(reveal.players.filter(p => p.lastResult?.correct).length, 12);
  await shot('reveal', 3600);
  host.send({ type: 'end' });
  assert.equal((await until(host, s => s.status === 'ended', 'ended')).players.length, CAP);
  await shot('ended');
  for (const c of [host, ...phones]) c.ws.close();
  console.log('ok  0.5% Club room: 25 play, 26th refused');
}
{
  const { roomCode } = await create('/api/rooms', { settings: { ...flagSettings, headToHead: true }, questions: flagQuestions });
  const a = await connect(`/ws/${roomCode}`, { role: 'player', name: 'A' }); const b = await connect(`/ws/${roomCode}`, { role: 'player', name: 'B' });
  const c = await connect(`/ws/${roomCode}`, { role: 'player', name: 'C' });
  assert(c.error, 'head to head stays at two'); for (const x of [a, b, c]) x.ws.close();
  console.log('ok  Head to Head is still two players');
}
await browser?.close();
