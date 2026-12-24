import { useEffect, useRef, useState } from 'react';
import { QrCode } from '../components/QrCode';
import { AWARDS, subjectInfo, type Card, type View } from './engine';
import { CellArt, Face, MachineArt, UsMap } from './art';
import { CloudPhoto } from './inputs';
import { drawReportCard, ordinal, savePicture } from './reportCard';
import { clock } from './useSchool';

const RED = '#f87171', GREEN = '#4ade80';
export const pupil = (view: View, id: string) => view.students.find(s => s.id === id);
export function CardPicture({ card, view }: { card: Card; view: View }) {
  const [blob, setBlob] = useState<Blob | null>(null); const [url, setUrl] = useState(''); const student = pupil(view, card.id)!; const size = view.cards!.filter(c => c.rank).length; const stamp = JSON.stringify([card, student.photo, student.name, size, view.settings.christmas]);
  useEffect(() => { let gone = false; let made = ''; void drawReportCard(card, student, view.code, size, view.settings.christmas).then(b => { if (gone) return; made = URL.createObjectURL(b); setBlob(b); setUrl(made); }); return () => { gone = true; if (made) URL.revokeObjectURL(made); }; /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [stamp]);
  return <div className="sc-cardpic">{url ? <img src={url} alt={`${student.name}’s report card. Overall ${card.letter}. ${card.comment}`} /> : <p>Grading papers…</p>}<button className="sc-btn primary wide" disabled={!blob} onClick={() => blob && void savePicture(blob, student.name)}>📸 Save report card</button></div>;
}

/** What the whole room sees. Used by the TV link and by the teacher's laptop, so nothing secret may appear here. */
export function Stage({ view, left }: { view: View; left: number | null }) {
  const run = view.plan[view.step]; const info = run && subjectInfo(run.id); const sound = useRef(''); const stamp = `${view.step}:${view.phase}`;
  useEffect(() => { if (sound.current && sound.current !== stamp && ['intro', 'results', 'final'].includes(view.phase)) ringBell(); sound.current = stamp; }, [stamp, view.phase]);
  return <div className={`sc-stage ${view.students.length > 18 ? 'crowd' : ''}`}>{view.phase !== 'lobby' && view.phase !== 'final' && <div className="sc-stagebar"><span>{info?.icon} {info?.title}{view.question ? ` · ${view.qi + 1} of ${run.total}` : ''}</span><span className="sc-joincode">Join: /school · <b>{view.code}</b></span>{left !== null && <b className={`sc-clock ${left < 6 && !view.paused ? 'low' : ''}`}>{view.paused ? '⏸' : '⏱'} {clock(left)}</b>}</div>}
    <Board view={view} left={left} />{view.paused && <div className="sc-paused">✋ Class is paused</div>}</div>;
}
function Board({ view, left }: { view: View; left: number | null }) {
  const run = view.plan[view.step];
  if (view.phase === 'lobby') return <Lobby view={view} />;
  if (view.phase === 'intro') { const info = subjectInfo(run.id); return <div className="sc-center"><div className="sc-huge">{info.icon}</div><h1>{info.title}</h1><p className="sc-sub">{INTRO[run.id]}</p><p className="sc-sub"><b>{run.total} questions</b> · {run.speed ? '60 seconds. Go as fast as you can. 20 right is full marks!' : run.pace === 'own' ? `${clock(run.seconds)} on the clock, work at your own pace` : 'everybody answers together'}</p></div>; }
  if (view.phase === 'exam') return <Race view={view} left={left} />;
  if (view.phase === 'question' && view.question) return <Asked view={view} />;
  if (view.phase === 'reveal' && view.question && view.reveal) return <Revealed view={view} />;
  if (view.phase === 'results' && view.results) return <Results view={view} />;
  return <Final view={view} />;
}
const INTRO = { math: 'Phones out, calculators away.', geography: 'All those road trips are about to pay off. Or not.', spelling: 'Listen to the word, then type it. No autocorrect. We are watching you.', science: 'Clouds, machines, planets and one very labeled cell.', guess: 'How well do you actually know these people?' };

function Lobby({ view }: { view: View }) {
  const url = `${location.origin}/school/${view.code}`;
  return <div className="sc-lobby"><div className="sc-joinbox"><div className="sc-qr"><QrCode value={url} size={230} /></div><p>Scan to enroll, or go to</p><b>{location.host}/school</b><div className="sc-code">{view.code}</div></div>
    <div><h1>Class is in session!</h1><p className="sc-sub">{view.students.length ? `${view.students.length} enrolled` : 'Waiting for the first student…'}{view.locked && ' · 🚪 door closed'}</p>
      <div className="sc-ids">{view.students.map(s => <div key={s.id} className={`sc-id ${s.connected ? '' : 'away'}`}><Face s={s} code={view.code} size={64} /><div><b>{s.name}</b><small>{s.filled ? 'All About Me ✓' : 'Student'}</small></div></div>)}</div></div></div>;
}
function Race({ view, left }: { view: View; left: number | null }) {
  const run = view.plan[view.step]; const list = [...view.students].sort((a, b) => b.done - a.done);
  return <div className="sc-race"><div className={`sc-bigclock ${left !== null && left < 11 ? 'low' : ''}`}>{left === null ? '' : clock(left)}</div><p className="sc-sub">Eyes on your own phone! Questions finished (not a score):</p>
    <div className={`sc-tracks ${list.length > 12 ? 'many' : ''}`}>{list.map(s => <div key={s.id} className="sc-track"><Face s={s} code={view.code} size={36} /><b>{s.name}</b><span className="bar"><i style={{ width: `${s.done / run.total * 100}%` }} /></span><em>{s.done >= run.total ? '🏁' : s.done}</em></div>)}</div></div>;
}
function Asked({ view }: { view: View }) {
  const q = view.question!; const waiting = view.students.filter(s => s.connected && !s.done);
  return <div className="sc-center">
    {q.kind === 'spell' ? <><div className="sc-huge">{view.readerId ? '📣' : '🔊'}</div><h1>{q.prompt}</h1>{view.readerId && <p className="sc-sub">{pupil(view, view.readerId)?.name} has the word</p>}<p className="sc-clue">{q.hint}</p></>
      : q.kind === 'map' ? <><h1 className="small">{q.prompt}</h1><UsMap highlight={q.art} /></> : q.kind === 'maptap' ? <><h1 className="small">{q.prompt}</h1><UsMap /></>
      : q.kind === 'fill' ? <><h1 className="small">{q.prompt}</h1>{q.art === 'cell' && <CellArt />}{q.art === 'machines' && <div className="sc-gallery">{q.slots!.map(s => <figure key={s.key}><MachineArt slot={s.key} /><figcaption>{s.label}</figcaption></figure>)}</div>}{q.art === 'planets' && <div className="sc-planets">☀️ {q.slots!.map(s => <i key={s.key}>?</i>)}</div>}<p className="sc-bankline">{q.bank!.join('  ·  ')}</p></>
      : <>{q.art && <CloudPhoto art={q.art} />}<h1 className={q.prompt.length > 14 ? 'small' : 'sum'}>{q.prompt}{/^\d+ × \d+$/.test(q.prompt) ? ' = ?' : ''}</h1></>}
    <p className="sc-waiting">{waiting.length ? <>Waiting on {waiting.slice(0, 14).map(s => <Face key={s.id} s={s} code={view.code} size={34} />)}{waiting.length > 14 && ` +${waiting.length - 14}`}</> : 'All answers are in!'}</p></div>;
}
function Revealed({ view }: { view: View }) {
  const q = view.question!; const r = view.reveal!; const right = r.results.filter(x => x.s === 1); const wrong = r.results.filter(x => x.s < 1); const who = q.kind === 'guess' ? pupil(view, r.answer) : undefined;
  return <div className="sc-center reveal">
    {who ? <div className="sc-who"><Face s={who} code={view.code} size={180} /><div><p className="sc-sub">{q.prompt}</p><h1>{who.name}!</h1></div></div>
      : r.fill ? <><h1 className="small">Answer key</h1>{q.art === 'cell' && <CellArt />}<div className="sc-key">{q.slots!.map(s => <div key={s.key}>{q.art === 'machines' && <MachineArt slot={s.key} />}<small>{q.art === 'cell' ? s.key : s.label}</small><b>{r.fill![s.key]}</b></div>)}</div></>
      : <>{r.state ? <><h1>{r.answer}</h1><UsMap highlight={r.state} /></> : <>{q.art && <CloudPhoto art={q.art} />}<p className="sc-sub">{q.kind === 'number' ? q.prompt : 'The answer is'}</p><h1 className="answer">{r.answer}</h1></>}{r.fact && <p className="sc-sub">{r.fact}</p>}</>}
    <div className="sc-verdicts"><section><h3>✅ Got it ({right.length})</h3><div>{right.slice(0, 24).map((x, i) => <span key={x.id}><Face s={pupil(view, x.id)} code={view.code} size={30} />{pupil(view, x.id)?.name}{i === 0 && right.length > 1 && ' ⚡'}</span>)}{!right.length && <em>Absolutely nobody.</em>}</div></section>
      {wrong.length > 0 && <section className="bad"><h3>🫣 {r.fill ? 'Partial credit' : 'Did not'} ({wrong.length})</h3><div>{wrong.slice(0, 14).map(x => <span key={x.id}><b>{pupil(view, x.id)?.name}</b> {r.fill ? `${Math.round(x.s * q.points)}/${q.points}` : q.kind === 'guess' ? `→ ${pupil(view, x.text)?.name ?? '?'}` : `“${x.text}”`}</span>)}</div></section>}</div></div>;
}
function Results({ view }: { view: View }) {
  const run = view.plan[view.step]; const { standings, overall, key } = view.results!; const geo = run.id === 'geography'; const takers = Math.max(1, standings.length);
  const hardest = [...key].filter(k => k.missed).sort((a, b) => b.missed - a.missed).slice(0, 5);
  const fills = geo ? Object.fromEntries(key.filter(k => k.state).map(k => [k.state!, k.missed / takers > 0.5 ? RED : k.missed ? '#fcd34d' : GREEN])) : {};
  const label = (k: (typeof key)[number]) => k.fill ? k.prompt : k.kind === 'number' ? `${k.prompt} = ${k.answer}` : k.kind === 'guess' ? k.prompt : k.answer;
  return <div className="sc-results"><section><h1 className="small">{subjectInfo(run.id).title} grades</h1><ol className={standings.length > 10 ? 'cols' : ''}>{standings.map((s, i) => <li key={s.id}><b>{i + 1}</b><Face s={pupil(view, s.id)} code={view.code} size={38} /><span>{pupil(view, s.id)?.name}</span><em>{run.id === 'guess' ? `${s.right}/${s.total}` : `${s.pct}%`}</em></li>)}</ol></section>
    <section>{geo && <><UsMap fills={fills} /><p className="sc-legend"><i style={{ background: GREEN }} />everyone <i style={{ background: '#fcd34d' }} />some missed <i style={{ background: RED }} />most missed</p></>}
      {hardest.length > 0 && <div className="sc-note"><h3>Class needs to review</h3><ul>{hardest.map(k => <li key={k.id}>{label(k)} <small>missed by {k.missed}</small></li>)}</ul></div>}
      {run.id !== 'guess' && view.plan.filter(p => p.done && p.id !== 'guess' && !p.skipped).length > 1 && <div className="sc-note"><h3>Race for valedictorian</h3><ul>{overall.slice(0, 5).map((o, i) => <li key={o.id}>{i + 1}. {pupil(view, o.id)?.name} <small>{o.overall}%</small></li>)}</ul></div>}</section></div>;
}
function Final({ view }: { view: View }) {
  const [open, setOpen] = useState<string>(); const cards = view.cards ?? []; const tops = cards.filter(c => c.awards.includes('valedictorian')); const awards = Object.keys(AWARDS).filter(a => a !== 'valedictorian' && a !== 'tardy').map(a => ({ a, who: cards.filter(c => c.awards.includes(a)) })).filter(x => x.who.length); const shown = cards.find(c => c.id === open);
  return <div className="sc-final"><section className="sc-top"><p className="sc-sub">{tops.length ? '🏆 Class Valedictorian' : 'School’s out!'}</p>{tops.slice(0, 3).map(c => <div key={c.id}><Face s={pupil(view, c.id)} code={view.code} size={tops.length > 1 ? 100 : 170} /><h1>{pupil(view, c.id)?.name}</h1><p>{c.overall}% · {c.letter}</p></div>)}</section>
    <section><h2>Awards</h2><ul className="sc-awards">{awards.map(({ a, who }) => <li key={a}><span>{AWARDS[a]}</span><b>{who.map(c => pupil(view, c.id)?.name).join(', ')}</b></li>)}</ul></section>
    <section><h2>Class rank <small>(tap for the report card)</small></h2><ol className="sc-ranks">{cards.map(c => <li key={c.id}><button onClick={() => setOpen(c.id)}><b>{c.rank ? ordinal(c.rank) : '—'}</b><Face s={pupil(view, c.id)} code={view.code} size={34} /><span>{pupil(view, c.id)?.name}</span><em>{c.overall === null ? '—' : `${c.overall}%`} {c.letter}</em></button></li>)}</ol></section>
    {shown && <div className="sc-modal" role="dialog" aria-modal="true" aria-label="Report card" onClick={() => setOpen(undefined)}><div onClick={e => e.stopPropagation()}><button className="sc-btn" onClick={() => setOpen(undefined)}>✕ Close</button><CardPicture card={shown} view={view} /></div></div>}</div>;
}

let audio: AudioContext | undefined;
export const muted = () => localStorage.getItem('ff:school:muted') === 'true';
function ringBell() {
  if (muted()) return;
  try {
    audio ??= new AudioContext(); if (audio.state === 'suspended') { void audio.resume(); }
    const start = audio.currentTime; const out = audio.createGain(); out.gain.setValueAtTime(0.09, start); out.gain.exponentialRampToValueAtTime(0.001, start + 1.3); out.connect(audio.destination);
    const strike = audio.createOscillator(); const depth = audio.createGain(); strike.type = 'square'; strike.frequency.value = 22; depth.gain.value = 0.05; strike.connect(depth).connect(out.gain); strike.start(start); strike.stop(start + 1.3);
    for (const f of [1480, 2217, 3110]) { const o = audio.createOscillator(); o.frequency.value = f; o.connect(out); o.start(start); o.stop(start + 1.3); }
  } catch { /* sound is decoration */ }
}
