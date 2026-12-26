import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PRESETS, SUBJECTS, advance, buildGuess, buildQuestions, cleanProfile, cleanSettings, defaultSettings, endDay, everyoneDone, grade, lastMark, letter, matchesState, matchesText, newRoom, overrideAnswer, parseMath, parseWords, project, reportCards, startDay, submit, togglePause } from './engine.ts';
import { CELL_PARTS, CLOUDS, FILL_TASKS, SCIENCE_BANK, SPELLING, STATES, STATE_ALIASES } from './content.ts';
import { MAP_STATES } from './usMap.ts';

const kid = (id, profile = {}, consent = true) => ({ id, token: `secret-${id}`, name: id.toUpperCase(), avatar: '😎', photo: null, age: '40', consent, profile, joinedAt: 0, work: {} });
const only = (id, extra = {}, rest = {}) => cleanSettings({ ...defaultSettings(), ...rest, subjects: [{ ...PRESETS.quick.find(s => s.id === id), on: true, ...extra }] });
const room = settings => Object.assign(newRoom('ABCDE', 'host-secret', 0), { settings });
const rand = () => 0.42;

test('banks are complete and consistent', () => {
  assert.deepEqual(MAP_STATES.map(s => s.id).sort(), Object.keys(STATES).sort()); assert.equal(MAP_STATES.length, 50);
  for (const list of Object.values(SPELLING)) for (const w of list) { assert.ok(w.word && w.definition && w.sentence.includes('~'), w.word); assert.ok(!`${w.definition} ${w.sentence}`.toLowerCase().includes(w.word.toLowerCase()), `${w.word} is given away`); }
  assert.equal(FILL_TASKS.find(t => t.id === 'cell').slots.length, CELL_PARTS.length);
  for (const t of [...CLOUDS, ...SCIENCE_BANK]) assert.ok(matchesText(t.answer, [t.answer, ...t.accept]));
  for (const a of CLOUDS) for (const b of CLOUDS) if (a !== b) assert.equal(matchesText(b.answer, [a.answer, ...a.accept]), false, `${b.answer} passes as ${a.answer}`);
  assert.equal(SUBJECTS.find(s => s.id === 'science').max, 7 + SCIENCE_BANK.length);
});
test('state names accept abbreviations and typos but never another state', () => {
  for (const [id, name] of Object.entries(STATES)) { assert.ok(matchesState(name, id)); assert.ok(matchesState(id.toUpperCase(), id)); for (const a of STATE_ALIASES[id] ?? []) assert.ok(matchesState(a, id), a); for (const other of Object.keys(STATES)) if (other !== id) assert.equal(matchesState(name, other), false, `${name} vs ${other}`); }
  for (const [typed, id] of [['missisipi', 'ms'], ['Massachusets', 'ma'], ['conneticut', 'ct'], ['pensylvania', 'pa'], ['  new  york ', 'ny'], ['Tennesee', 'tn']]) assert.ok(matchesState(typed, id), typed);
  for (const [typed, id] of [['', 'ia'], ['Kansas', 'ar'], ['North Carolina', 'sc'], ['asdf', 'oh'], ['Virginia', 'wv']]) assert.equal(matchesState(typed, id), false, typed);
});
test('multiplication: right count, in range, correctly keyed', () => {
  for (const difficulty of ['easy', 'medium', 'hard', 'mixed']) { const qs = buildQuestions(room(only('math', { count: 100 }, { difficulty })), 'math', [], Math.random); assert.equal(qs.length, 100); assert.equal(new Set(qs.map(q => q.id)).size, 100); for (const q of qs) { const [a, b] = q.prompt.split(' × ').map(Number); assert.ok(a >= 1 && a <= 12 && b >= 1 && b <= 12); assert.equal(grade(q, String(a * b)), 1); assert.equal(grade(q, String(a * b + 1)), 0); } }
});
test('every times-table fact is marked correctly', () => {
  for (let a = 1; a <= 12; a++) for (let b = 1; b <= 12; b++) { const q = { kind: 'number', prompt: `${a} × ${b}`, answer: String(a * b) }; for (let n = 0; n <= 150; n++) assert.equal(grade(q, String(n)), n === a * b ? 1 : 0, `${q.prompt} = ${n}`); }
});
test('own-pace feedback names the answer it is about', () => {
  assert.equal(lastMark({ kind: 'number', prompt: '6 × 8' }, { v: '46', s: 0 }), '✗ Last one: 6 × 8 = 46'); assert.equal(lastMark({ kind: 'number', prompt: '7 × 10' }, { v: '70', s: 1 }), '✓ Last one: 7 × 10 = 70');
  assert.equal(lastMark({ kind: 'number', prompt: 'How many slices?' }, { v: '8', s: 1 }), '✓ Last one: “8”'); assert.equal(lastMark({ kind: 'map', prompt: 'Name this state' }, { v: 'Ohio', s: 0 }), '✗ Last one: “Ohio”');
  assert.equal(lastMark({ kind: 'maptap', prompt: 'Tap Iowa' }, { v: 'oh', s: 0 }), '✗ Last one: “Ohio”'); assert.equal(lastMark({ kind: 'fill', prompt: 'Planets' }, { v: { 1: 'Mars' }, s: 0.5 }), '½ Last one: partly right');
});
test('spelling is exact apart from case and curly quotes; custom words come first', () => {
  const r = room(only('spelling', { count: 5 })); r.customWords = parseWords('gratuity | A gratuity tip | Pay the gratuity.\n\nbrunch');
  const qs = buildQuestions(r, 'spelling', [], rand); assert.equal(qs[0].answer, 'gratuity'); assert.equal(qs[1].answer, 'brunch'); assert.ok(!qs[0].hint.includes('gratuity'));
  assert.equal(grade(qs[0], ' Gratuity '), 1); assert.equal(grade(qs[0], 'gratuety'), 0); assert.equal(grade({ kind: 'spell', answer: "hors d'oeuvres" }, 'Hors d’oeuvres'), 1);
});
test('custom math parses and rejects junk', () => { assert.deepEqual(parseMath('Pies | 8 slices? | $1,200'), [{ prompt: 'Pies | 8 slices?', answer: '1200' }]); assert.throws(() => parseMath('no answer here')); assert.throws(() => parseMath('q | twelve')); });
test('fill-in tasks give partial credit', () => { const q = buildQuestions(room(only('science')), 'science', [], rand).find(x => x.id === 'planets'); const v = { ...q.solution }; assert.equal(grade(q, v), 1); [v['1'], v['2']] = [v['2'], v['1']]; assert.equal(grade(q, v), 0.75); });
test('guess the classmate: consent, duplicates and minimum size', () => {
  const people = [kid('a', { food: 'Mac & Cheese', animal: 'Dog' }), kid('b', { food: 'mac cheese', dream: 'Travel the world' }), kid('c', { food: 'Lobster' }, false), kid('d', { animal: 'Elephant' })];
  const qs = buildGuess(people, 20, Math.random); assert.deepEqual(qs.map(q => q.answer).sort(), ['a', 'b', 'd']); assert.ok(!JSON.stringify(qs).includes('Lobster')); assert.ok(qs.every(q => q.choices.includes(q.answer))); assert.equal(buildGuess(people.slice(0, 2), 5, rand).length, 0);
  const shared = [kid('a', { food: 'pizza' }), kid('b', { food: 'Pizza!' }, false), kid('c')]; assert.equal(buildGuess(shared, 5, rand).length, 0, 'an answer shared with a non-consenting student is skipped');
});
test('secrets stay off the TV, the teacher laptop and other phones', () => {
  const people = [kid('a', { food: 'Secret stew' }), kid('b'), kid('c')]; const r = room(only('spelling', { count: 3 })); r.customWords = parseWords('zebra | striped | The zebra ran.');
  startDay(r, people, 0, rand); advance(r, people, 0, rand);
  const see = v => JSON.stringify(project(r, people, v, () => true, 0));
  for (const v of [{ role: 'tv' }, { role: 'student', id: 'a' }]) assert.ok(!see(v).includes('zebra'));
  const teacher = project(r, people, { role: 'teacher' }, () => true, 0); assert.equal(teacher.say.word, 'zebra'); delete teacher.say; assert.ok(!JSON.stringify(teacher).includes('zebra'));
  submit(r, people[1], r.plan[0].questions[0].id, 'zeebra', 0);
  for (const v of [{ role: 'tv' }, { role: 'teacher' }, { role: 'student', id: 'a' }]) assert.ok(!see(v).includes('zeebra'), 'answers hidden until the reveal');
  for (const v of [{ role: 'tv' }, { role: 'teacher' }, { role: 'student', id: 'b' }]) for (const secret of ['Secret stew', 'secret-', 'host-secret']) assert.ok(!see(v).includes(secret), secret);
  advance(r, people, 0, rand); assert.ok(see({ role: 'tv' }).includes('zebra'));
});
test('own-pace exam hides answers and only the student sees their own work', () => {
  const people = [kid('a'), kid('b')]; const r = room(only('math', { count: 20, pace: 'own' })); startDay(r, people, 0, Math.random); advance(r, people, 0, rand); submit(r, people[0], 'm0', '999', 1000);
  const a = project(r, people, { role: 'student', id: 'a' }, () => true, 0), b = project(r, people, { role: 'student', id: 'b' }, () => true, 0);
  assert.equal(a.exam.answers.m0.s, 0); assert.deepEqual(b.exam.answers, {}); assert.ok(a.exam.questions.every(q => !('answer' in q) && !('solution' in q))); assert.notDeepEqual(a.exam.questions.map(q => q.id), b.exam.questions.map(q => q.id), 'neighbours get a different order');
});
test('a named reader is the only one with the word and is excused', () => {
  const people = [kid('a'), kid('b')]; const r = room(only('spelling', { count: 1 })); r.readerId = 'a'; startDay(r, people, 0, rand); advance(r, people, 0, rand);
  assert.ok(project(r, people, { role: 'student', id: 'a' }, () => true, 0).say); assert.equal(project(r, people, { role: 'teacher' }, () => true, 0).say, undefined); assert.throws(() => submit(r, people[0], 's0', 'x', 0));
  submit(r, people[1], 's0', r.plan[0].questions[0].answer, 0); assert.ok(everyoneDone(r, people, () => true)); advance(r, people, 0, rand); advance(r, people, 0, rand); advance(r, people, 0, rand);
  assert.equal(r.phase, 'final'); assert.equal(reportCards(r, people).find(c => c.id === 'a').grades[0].letter, 'Excused');
});
test('first answer stands, closed questions reject, pausing freezes the clock', () => {
  const people = [kid('a'), kid('b')]; const r = room(only('math', { count: 2, pace: 'together', seconds: 10 })); startDay(r, people, 0, rand); assert.throws(() => submit(r, people[0], 'm0', '1', 0)); advance(r, people, 1000, rand); assert.equal(r.deadline, 11000);
  submit(r, people[0], 'm0', '1', 2000); submit(r, people[0], 'm0', '2', 3000); assert.equal(people[0].work.math.a.m0.v, '1'); assert.equal(people[0].work.math.a.m0.ms, 1000); assert.throws(() => submit(r, people[0], 'm1', '1', 2000));
  togglePause(r, 5000); assert.equal(r.deadline, null); assert.throws(() => submit(r, people[1], 'm0', '1', 6000)); togglePause(r, 60000); assert.equal(r.deadline, 66000);
});
function graded(marks, times = {}) {
  const people = Object.keys(marks).map(id => kid(id)); const r = room(cleanSettings({ ...defaultSettings(), subjects: ['math', 'geography'].map(id => ({ id, on: true, count: 10, pace: 'own', seconds: 100 })) })); startDay(r, people, 0, Math.random);
  for (const subject of [0, 1]) { advance(r, people, 0, rand); for (const p of people) r.plan[subject].questions.forEach((q, i) => submit(r, p, q.id, i < marks[p.id][subject] ? q.answer : 'zzz', (times[p.id] ?? 50) * 1000)); advance(r, people, 0, rand); advance(r, people, 0, Math.random); }
  assert.equal(r.phase, 'final'); return { r, people, cards: Object.fromEntries(reportCards(r, people).map(c => [c.id, c])) };
}
test('subjects weigh equally, accuracy beats speed, speed breaks ties, true ties share a rank', () => {
  const { cards } = graded({ slow: [10, 8], fast: [8, 10], quickwrong: [2, 2], twin: [8, 10] }, { slow: 90, fast: 20, quickwrong: 1, twin: 20 });
  assert.equal(cards.slow.overall, 90); assert.equal(cards.fast.rank, 1); assert.equal(cards.twin.rank, 1); assert.equal(cards.slow.rank, 3); assert.equal(cards.quickwrong.rank, 4); assert.ok(cards.fast.awards.includes('valedictorian')); assert.ok(cards.quickwrong.awards.includes('summer')); assert.ok(!cards.quickwrong.awards.includes('fast'));
});
test('teacher overrides change the grade only once answers are public', () => {
  const people = [kid('a')]; const r = room(only('spelling', { count: 1 })); startDay(r, people, 0, rand); advance(r, people, 0, rand); submit(r, people[0], 's0', 'nope', 0); assert.throws(() => overrideAnswer(r, people[0], 'spelling', 's0', true)); advance(r, people, 0, rand); overrideAnswer(r, people[0], 'spelling', 's0', true); advance(r, people, 0, rand); assert.equal(reportCards(r, people)[0].overall, 100);
});
test('ending early grades only what was asked; latecomers are tardy, not ranked', () => {
  const people = [kid('a'), kid('b')]; const r = room(cleanSettings({ ...defaultSettings(), subjects: ['math', 'geography'].map(id => ({ id, on: true, count: 10, pace: 'together', seconds: 20 })) })); startDay(r, people, 0, Math.random); advance(r, people, 0, rand); submit(r, people[0], 'm0', r.plan[0].questions[0].answer, 0);
  endDay(r, 0); let cards = reportCards(r, people); assert.equal(cards.find(c => c.id === 'a').overall, 100); assert.equal(cards[0].grades.length, 1);
  const { r: full, people: class2 } = graded({ a: [10, 10] }); const late = kid('late'); late.work.geography = { a: {}, from: 0 }; cards = reportCards(full, [...class2, late]); const l = cards.find(c => c.id === 'late'); assert.equal(l.rank, null); assert.equal(l.grades[0].letter, 'Absent'); assert.ok(l.awards.includes('tardy'));
});
test('speed round: twenty right is full marks', () => { const people = [kid('a')]; const r = room(only('math', { pace: 'own' }, { mathStyle: 'speed' })); startDay(r, people, 0, Math.random); assert.equal(r.plan[0].questions.length, 100); assert.equal(r.plan[0].seconds, 60); advance(r, people, 0, rand); for (const q of r.plan[0].questions.slice(0, 20)) submit(r, people[0], q.id, q.answer, 0); advance(r, people, 0, rand); assert.equal(project(r, people, { role: 'tv' }, () => true, 0).results.standings[0].pct, 100); });
test('hostile input is contained', () => { const s = cleanSettings({ subjects: [{ id: '__proto__', on: true }, { id: 'math', on: true, count: 1e9, seconds: -5 }, null] }); assert.equal(s.subjects.length, 5); assert.equal(s.subjects[0].count, 100); assert.equal(s.subjects.filter(x => x.on).length, 1); assert.equal(cleanProfile({ name: ' x '.repeat(50), age: '4a2' }).age, '42'); assert.ok(cleanProfile({ name: 'x'.repeat(99) }).name.length <= 24); assert.deepEqual([97, 93, 90, 59].map(letter), ['A+', 'A', 'A−', 'F']); });
