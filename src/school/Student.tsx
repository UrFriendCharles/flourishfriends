import { useEffect, useRef, useState } from 'react';
import { PROFILE_FIELDS, lastMark, subjectInfo, type AnswerValue, type Profile, type View } from './engine';
import { STATES } from './content';
import { Face, UsMap } from './art';
import { AnswerPad } from './inputs';
import { CardPicture, pupil } from './Stage';
import { clock, type Enrollment, type School } from './useSchool';

const AVATARS = ['😎', '🤓', '🥳', '😜', '🤠', '👑', '🦄', '🐶', '🐱', '🦁', '🐸', '🐼', '🦊', '🐵', '🦖', '🐝', '🍕', '🌮', '🎸', '🏀', '🚀', '🎅'];
async function shrink(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((done, fail) => { const i = new Image(); i.onload = () => done(i); i.onerror = () => fail(Error('That file is not a photo this phone can read.')); i.src = url; });
    const side = Math.min(img.naturalWidth, img.naturalHeight); const canvas = document.createElement('canvas'); canvas.width = canvas.height = 420;
    canvas.getContext('2d')!.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 420, 420); return canvas.toDataURL('image/jpeg', 0.82);
  } finally { URL.revokeObjectURL(url); }
}

export function Register({ code, me, busy, onSave }: { code: string; me?: View['me']; busy: boolean; onSave: (e: Enrollment) => void }) {
  const [name, setName] = useState(me?.name ?? localStorage.getItem('ff:school:name') ?? ''); const [avatar, setAvatar] = useState(me?.avatar ?? AVATARS[Math.floor(Math.random() * AVATARS.length)]);
  const [photo, setPhoto] = useState<string | null | undefined>(undefined); const [age, setAge] = useState(me?.age ?? ''); const [consent, setConsent] = useState(me?.consent ?? true); const [profile, setProfile] = useState<Profile>(me?.profile ?? {}); const [problem, setProblem] = useState('');
  const pickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => { const file = e.target.files?.[0]; e.target.value = ''; if (!file) return; try { setPhoto(await shrink(file)); setProblem(''); } catch (x) { setProblem(x instanceof Error ? x.message : 'Try another photo.'); } };
  const preview = photo ? <img src={photo} alt="Your photo" /> : photo === undefined && me?.photo ? <Face s={me} code={code} size={120} /> : avatar; const hasPhoto = !!photo || (photo === undefined && !!me?.photo);
  return <form className="sc-paper" onSubmit={e => { e.preventDefault(); if (!name.trim()) return; try { localStorage.setItem('ff:school:name', name.trim()); } catch { /* fine */ } onSave({ data: { name, avatar, age, consent, profile }, ...(photo !== undefined ? { photo } : {}) }); }}>
    <h1>All About Me</h1><div className="sc-photo">{preview}</div>
    <div className="sc-row"><label className="sc-btn">🤳 Take a selfie<input type="file" accept="image/*" capture="user" onChange={pickPhoto} /></label><label className="sc-btn">🖼️ Upload<input type="file" accept="image/*" onChange={pickPhoto} /></label>{hasPhoto && <button type="button" className="sc-btn" onClick={() => setPhoto(null)}>Remove</button>}</div>
    {!hasPhoto && <div className="sc-avatars" role="group" aria-label="Pick an avatar">{AVATARS.map(a => <button type="button" key={a} aria-pressed={a === avatar} className={a === avatar ? 'on' : ''} onClick={() => setAvatar(a)}>{a}</button>)}</div>}
    {problem && <p className="sc-error">{problem}</p>}
    <label>My name<input required maxLength={24} value={name} onChange={e => setName(e.target.value)} autoComplete="given-name" /></label>
    <label>I am ___ years old <small>(optional, only you see it)</small><input inputMode="numeric" maxLength={3} value={age} onChange={e => setAge(e.target.value.replace(/\D/g, ''))} /></label>
    {PROFILE_FIELDS.map(f => <label key={f.key}>{f.label}<input maxLength={80} value={profile[f.key] ?? ''} onChange={e => setProfile(p => ({ ...p, [f.key]: e.target.value }))} autoComplete="off" /></label>)}
    <label className="sc-check"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} /><span>Use my answers in <b>Guess the Classmate</b>. The more you fill in, the better it gets.</span></label>
    <button className="sc-btn primary wide" disabled={busy || !name.trim()}>{me ? 'Save my student ID' : 'Enroll in class'}</button>
    <p className="sc-fine">Your photo and name show up on the class TV. Everything is erased after the room sits idle for six hours.</p></form>;
}

export function StudentScreen({ school, view, left }: { school: School; view: View; left: number | null }) {
  const [editing, setEditing] = useState(false); const me = view.me!; const run = view.plan[view.step]; const info = run && subjectInfo(run.id); const draft = useRef<AnswerValue | null>(null); const between = view.phase === 'lobby' || view.phase === 'final';
  if (editing && between) return <><button className="sc-btn" onClick={() => setEditing(false)}>← Back</button><Register code={view.code} me={me} busy={false} onSave={e => { if (school.send({ type: 'profile', ...e })) setEditing(false); }} /></>;
  if (view.phase === 'lobby') return <div className="sc-paper center"><div className="sc-idcard"><header>FLOURISH FRIENDS ELEMENTARY</header><Face s={me} code={view.code} size={130} /><h1>{me.name}</h1><p>STUDENT ID · {me.id.slice(0, 6).toUpperCase()}</p><dl>{PROFILE_FIELDS.filter(f => me.profile[f.key]).map(f => <div key={f.key}><dt>{f.label}</dt><dd>{me.profile[f.key]}</dd></div>)}</dl></div>
    <button className="sc-btn wide" onClick={() => setEditing(true)}>✏️ Edit my answers</button><p className="sc-sub">You’re enrolled! {view.students.length} in class. Waiting for the bell…</p></div>;
  const header = <div className="sc-phonebar"><span>{info?.icon} {info?.name}{view.question ? ` ${view.qi + 1}/${run.total}` : ''}</span>{left !== null && <b className={`sc-clock ${left < 6 && !view.paused ? 'low' : ''}`}>{view.paused ? '⏸' : '⏱'} {clock(left)}</b>}</div>;
  if (view.paused) return <>{header}<div className="sc-paper center"><div className="sc-huge">✋</div><h1>Class is paused</h1></div></>;
  if (view.phase === 'intro') return <>{header}<div className="sc-paper center"><div className="sc-huge">{info.icon}</div><h1>{info.title}</h1><p>{run.total} questions. {run.pace === 'own' ? `You get ${clock(run.seconds)}. Skip and come back whenever you want.` : 'Everybody answers together.'}</p>{view.readerId === me.id && run.id === 'spelling' && <p><b>📣 You’re the word reader.</b> Words show up only on your phone, so keep it to yourself.</p>}</div></>;
  if (view.phase === 'exam' && view.exam) return <>{header}<Exam key={run.id} school={school} view={view} left={left} /></>;
  if (view.phase === 'question' && view.question) return <>{header}<Together key={view.question.id + run.id} school={school} view={view} left={left} draft={draft} /></>;
  if (view.phase === 'reveal' && view.reveal) { const { mine, reveal: r, question: q } = view; const s = mine?.score ?? 0; const who = q!.kind === 'guess' ? pupil(view, r.answer) : undefined;
    return <>{header}<div className={`sc-paper center ${mine?.sitOut ? '' : s === 1 ? 'right' : s > 0 ? '' : 'wrong'}`}><div className="sc-huge">{mine?.sitOut ? '😇' : s === 1 ? '✅' : s > 0 ? '👍' : '❌'}</div>{who && <Face s={who} code={view.code} size={120} />}<h1>{mine?.sitOut ? (who ? 'It was you!' : 'Nicely read') : s === 1 ? 'Correct!' : s > 0 ? `${Math.round(s * q!.points)} of ${q!.points}` : mine?.answer === undefined ? 'No answer' : 'Nope'}</h1>
      {r.fill ? <ul className="sc-keylist">{q!.slots!.map(x => { const v = typeof mine?.answer === 'object' ? mine.answer[x.key] : undefined; return <li key={x.key} className={v === r.fill![x.key] ? 'ok' : 'no'}>{x.label}: <b>{r.fill![x.key]}</b></li>; })}</ul> : <p className="sc-answerline">{who ? who.name : r.answer}</p>}{r.fact && <p>{r.fact}</p>}</div></>; }
  if (view.phase === 'results' && view.results) return <>{header}<MyResults view={view} /></>;
  const card = view.cards?.find(c => c.id === me.id);
  return <div className="sc-paper center"><h1>School’s out!</h1>{card && <CardPicture card={card} view={view} />}<button className="sc-btn wide" onClick={() => setEditing(true)}>✏️ Edit my student ID</button></div>;
}

/** Hands in whatever is typed when the bell is about to ring. */
function useLastSecond(left: number | null, paused: boolean, turnIn: () => void) { const done = useRef(false); useEffect(() => { if (left !== null && left > 2) done.current = false; if (!paused && left !== null && left > 0 && left < 0.7 && !done.current) { done.current = true; turnIn(); } }); }

function Together({ school, view, left, draft }: { school: School; view: View; left: number | null; draft: React.RefObject<AnswerValue | null> }) {
  const q = view.question!; const [sent, setSent] = useState(false); const mine = view.mine;
  const submit = (v: AnswerValue) => { setSent(true); school.answer(q.id, v); };
  useLastSecond(left, view.paused, () => { if (!sent && !mine?.sitOut && mine?.answer === undefined && draft.current) submit(draft.current); });
  if (view.say && view.readerId) return <div className="sc-paper center"><p>📣 Read this out loud. Don’t show anyone!</p><h1 className="sc-word">{view.say.word}</h1><p><b>Means:</b> {view.say.definition || 'use your imagination'}</p><p>{view.say.sentence}</p></div>;
  if (mine?.sitOut) return <div className="sc-paper center"><div className="sc-huge">🤫</div><h1>{q.kind === 'guess' ? 'This one is about you' : 'Sit this one out'}</h1><p>{q.kind === 'guess' ? 'Act natural.' : ''}</p></div>;
  if (sent || mine?.answer !== undefined) return <div className="sc-paper center"><div className="sc-huge">✏️</div><h1>Locked in</h1><p>{typeof mine?.answer === 'string' && q.kind !== 'guess' && q.kind !== 'maptap' ? `You said “${mine.answer}”` : 'Now we wait for the slow ones.'}</p></div>;
  return <div className="sc-paper"><AnswerPad q={q} view={view} onAnswer={submit} draft={draft} /></div>;
}

function Exam({ school, view, left }: { school: School; view: View; left: number | null }) {
  const { questions, answers } = view.exam!; const [local, setLocal] = useState<Record<string, boolean>>({}); const [skipped, setSkipped] = useState<string[]>([]); const [last, setLast] = useState<string>(); const draft = useRef<AnswerValue | null>(null);
  const open = questions.filter(q => !(q.id in answers) && !local[q.id]); const q = open.find(x => !skipped.includes(x.id)) ?? skipped.map(id => open.find(x => x.id === id)).find(Boolean); const done = questions.length - open.length;
  const submit = (v: AnswerValue) => { if (!q) return; school.answer(q.id, v); setLocal(l => ({ ...l, [q.id]: true })); setLast(q.id); };
  useLastSecond(left, view.paused, () => { if (q && draft.current) submit(draft.current); });
  const fills: Record<string, string> = {}; for (const x of questions) { const a = answers[x.id]; if (!a) continue; if (x.art && x.art in STATES) fills[x.art] = a.s === 1 ? '#4ade80' : '#f87171'; else if (x.kind === 'maptap' && a.s === 1) fills[String(a.v)] = '#4ade80'; }
  const mark = last && answers[last]; const lastQ = questions.find(x => x.id === last);
  return <div className="sc-paper"><div className="sc-progress"><i style={{ width: `${done / questions.length * 100}%` }} /></div><div className="sc-examline"><span>{done} of {questions.length} done</span><b role="status" className={mark ? (mark.s === 1 ? 'ok' : 'no') : ''}>{mark && lastQ ? lastMark(lastQ, mark) : ''}</b></div>
    {q ? <><AnswerPad q={q} view={view} onAnswer={submit} draft={draft} fills={fills} />{open.length > 1 && <button className="sc-skip" onClick={() => setSkipped(s => [...s.filter(id => id !== q.id), q.id])}>Skip for now →</button>}</>
      : <div className="center"><div className="sc-huge">🏁</div><h1>Pencils down!</h1><p>You finished. Try to look smug.</p></div>}</div>;
}
function MyResults({ view }: { view: View }) {
  const run = view.plan[view.step]; const mine = view.results!.standings.find(s => s.id === view.me!.id); const place = view.results!.standings.findIndex(s => s.id === view.me!.id) + 1; const key = view.results!.key.filter(k => k.mine); const missed = key.filter(k => k.mine!.s < 1);
  const fills = Object.fromEntries(key.filter(k => k.state).map(k => [k.state!, k.mine!.s === 1 ? '#4ade80' : '#f87171']));
  return <div className="sc-paper center"><h1>{subjectInfo(run.id).title}</h1>{mine ? <><div className="sc-score">{run.id === 'guess' ? `${mine.right}/${mine.total}` : `${mine.pct}%`}</div><p>{place === 1 ? '🥇 Top of the class!' : `Number ${place} of ${view.results!.standings.length}`}</p></> : <p>You weren’t graded on this one.</p>}
    {run.id === 'geography' && <UsMap fills={fills} />}{missed.length > 0 && <div className="sc-corrections"><h3>Corrections</h3><ul>{missed.slice(0, 50).map(k => <li key={k.id}>{k.fill ? `${k.prompt}: partial credit` : <><b>{k.kind === 'number' ? `${k.prompt} = ${k.answer}` : k.kind === 'guess' ? `${k.prompt} ${pupil(view, k.answer)?.name ?? ''}` : k.answer}</b> {k.mine!.text ? <small>you said “{k.kind === 'guess' ? pupil(view, k.mine!.text)?.name : k.mine!.text}”</small> : <small>left blank</small>}</>}</li>)}</ul></div>}</div>;
}
