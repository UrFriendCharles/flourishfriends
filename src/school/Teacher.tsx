import { useEffect, useRef, useState } from 'react';
import { PRESETS, SUBJECTS, defaultSeconds, subjectInfo, type Mode, type Settings, type SubjectSetting, type View } from './engine';
import { Face } from './art';
import { muted } from './Stage';
import { clock, type School } from './useSchool';

export function speak(text: string): boolean {
  if (!('speechSynthesis' in window)) return false;
  speechSynthesis.cancel(); const line = new SpeechSynthesisUtterance(text); line.rate = 0.85; line.lang = 'en-US'; speechSynthesis.speak(line); return true;
}
/** Reads spelling words from this device. The word is spoken and never drawn, because this screen is usually on the TV. */
export function useSpeller(view: View | null) {
  const say = view?.say; const spoken = useRef(-1);
  useEffect(() => { if (!say?.aloud || spoken.current === say.nonce) return; spoken.current = say.nonce; speak(`Your word is: ${say.word}. ${say.sentence || say.definition}. ${say.word}.`); }, [say]);
}

export function Controls({ school, view }: { school: School; view: View }) {
  const [panel, setPanel] = useState<'' | 'students' | 'review'>(''); const [quiet, setQuiet] = useState(muted); const run = view.plan[view.step]; const at = `${view.step}:${view.phase}:${view.qi}`; const send = school.send;
  const nextLabel = { lobby: '', final: '', intro: 'Start now', exam: 'Collect papers', question: 'Reveal answer', reveal: run && view.qi + 1 < run.total ? 'Next question' : 'Show grades', results: view.plan.slice(view.step + 1).some(p => !p.skipped) ? 'Next subject →' : '🎓 Report cards' }[view.phase];
  return <>{panel === 'students' && <Roster school={school} view={view} />}{panel === 'review' && view.review && <Review school={school} view={view} />}
    <div className="sc-dock" role="toolbar" aria-label="Teacher controls">
      {nextLabel && <button className="sc-btn primary" onClick={() => send({ type: 'next', at })}>{nextLabel}</button>}
      {['intro', 'exam', 'question', 'reveal'].includes(view.phase) && <button className="sc-btn" onClick={() => send({ type: 'pause' })}>{view.paused ? '▶ Resume' : '⏸ Pause'}</button>}
      {view.question?.kind === 'spell' && view.phase === 'question' && !view.readerId && <button className="sc-btn" onClick={() => send({ type: 'repeat' })}>🔊 Say it again</button>}
      {view.host && <>{view.review && <button className="sc-btn" aria-expanded={panel === 'review'} onClick={() => setPanel(p => p === 'review' ? '' : 'review')}>⚖️ Disputes</button>}
        <button className="sc-btn" aria-expanded={panel === 'students'} onClick={() => setPanel(p => p === 'students' ? '' : 'students')}>👥 Students ({view.students.length})</button>
        <button className="sc-btn" onClick={() => send({ type: 'lock' })}>{view.locked ? '🚪 Open door' : '🔒 Close door'}</button><button className="sc-btn" onClick={() => send({ type: 'theme', on: !view.settings.christmas })}>{view.settings.christmas ? '🍎 Regular' : '🎄 Christmas'}</button>
        <button className="sc-btn" aria-pressed={quiet} onClick={() => { localStorage.setItem('ff:school:muted', String(!quiet)); setQuiet(!quiet); }}>{quiet ? '🔕 Bell off' : '🔔 Bell on'}</button>
        {!['lobby', 'final'].includes(view.phase) && <button className="sc-btn" onClick={() => { if (confirm('End the school day now and hand out report cards?')) send({ type: 'end' }); }}>End day</button>}
        {view.phase === 'final' && <><button className="sc-btn primary" onClick={() => send({ type: 'lobby' })}>New school day</button><button className="sc-btn" onClick={() => { if (confirm('Erase this classroom, including every photo and report card?')) send({ type: 'erase' }); }}>🗑️ Erase class</button></>}</>}
    </div></>;
}
function Roster({ school, view }: { school: School; view: View }) {
  return <div className="sc-panel"><h2>Students</h2><p>📣 <b>Reader:</b> sees each spelling word on their phone and reads it out, instead of the computer voice. They skip that test. 🎮 <b>Helper:</b> gets next and pause buttons on their phone.</p><ul className="sc-roster">{view.students.map(s => <li key={s.id}><Face s={s} code={view.code} size={34} /><span>{s.name}{!s.connected && <small> (away)</small>}</span><button className={`sc-btn ${view.readerId === s.id ? 'on' : ''}`} aria-pressed={view.readerId === s.id} onClick={() => school.send({ type: 'reader', student: s.id })}>📣 Reader</button><button className={`sc-btn ${view.deputyId === s.id ? 'on' : ''}`} aria-pressed={view.deputyId === s.id} onClick={() => school.send({ type: 'deputy', student: s.id })}>🎮 Helper</button><button className="sc-btn" aria-label={`Remove ${s.name}`} onClick={() => { if (confirm(`Expel ${s.name}? Their answers will be erased.`)) school.send({ type: 'remove', student: s.id }); }}>✕</button></li>)}</ul></div>;
}
function Review({ school, view }: { school: School; view: View }) {
  return <div className="sc-panel"><h2>Disputed answers</h2>{!view.review!.length && <p>Nothing to argue about.</p>}<ul className="sc-roster">{view.review!.map(r => <li key={r.student + r.q}><span><b>{view.students.find(s => s.id === r.student)?.name}</b> wrote “{r.text}” <small>(answer: {r.answer})</small></span><button className={`sc-btn ${r.correct ? 'on' : ''}`} onClick={() => school.send({ type: 'override', student: r.student, subject: r.subject, q: r.q, correct: !r.correct })}>{r.correct ? 'Undo' : 'Give credit'}</button></li>)}</ul></div>;
}

const MODES: { id: 'quick' | 'day' | 'finals'; name: string; note: string }[] = [{ id: 'quick', name: 'Quick Class', note: 'about 15–20 min' }, { id: 'day', name: 'School Day', note: 'about 30–40 min' }, { id: 'finals', name: 'Final Exams', note: 'all 100 problems, all 50 states' }];
export function LessonPlan({ school, view }: { school: School; view: View }) {
  const [draft, setDraft] = useState<Settings>(view.settings); const [words, setWords] = useState(''); const [math, setMath] = useState(''); const [saved, setSaved] = useState(''); const latest = useRef(draft);
  const update = (next: Settings) => { const withTheme = { ...next, christmas: view.settings.christmas }; latest.current = withTheme; setDraft(withTheme); school.send({ type: 'settings', settings: withTheme }); };
  const subject = (id: string, change: Partial<SubjectSetting>) => update({ ...latest.current, mode: 'custom', subjects: latest.current.subjects.map(s => s.id === id ? { ...s, ...change } : s) });
  const move = (index: number) => { const list = [...latest.current.subjects]; [list[index - 1], list[index]] = [list[index], list[index - 1]]; update({ ...latest.current, subjects: list }); };
  const mode = (id: Mode) => update({ ...latest.current, mode: id, subjects: structuredClone(PRESETS[id as 'quick']) });
  return <div className="sc-panel plan"><h2>Lesson plan</h2><div className="sc-modes">{MODES.map(m => <button key={m.id} aria-pressed={draft.mode === m.id} className={draft.mode === m.id ? 'on' : ''} onClick={() => mode(m.id)}><b>{m.name}</b><small>{m.note}</small></button>)}</div>
    <div className="sc-subjects">{draft.subjects.map((s, i) => { const info = subjectInfo(s.id); return <div key={s.id} className={s.on ? '' : 'off'}><label className="sc-check"><input type="checkbox" checked={s.on} onChange={e => subject(s.id, { on: e.target.checked })} /><b>{info.icon} {info.title}</b></label>
      <div className="sc-row"><button className="sc-btn" onClick={() => update({ ...latest.current, mode: 'custom', subjects: latest.current.subjects.map(x => ({ ...x, on: x.id === s.id })) })}>Only this</button>{i > 0 && <button className="sc-btn" aria-label={`Move ${info.title} earlier`} onClick={() => move(i)}>↑</button>}</div>
      {info.togetherOnly ? <span className="sc-fixed">📺 Together on the TV</span> : <div className="sc-seg" role="group" aria-label={`${info.title} pace`}><button aria-pressed={s.pace === 'together'} onClick={() => { const count = Math.min(s.count, s.id === 'science' ? 23 : 15); subject(s.id, { pace: 'together', count, seconds: defaultSeconds(s.id, 'together', count) }); }}>📺 Together</button><button aria-pressed={s.pace === 'own'} onClick={() => subject(s.id, { pace: 'own', seconds: defaultSeconds(s.id, 'own', s.count) })}>📱 Own pace</button></div>}
      <label>Questions<select value={s.count} onChange={e => { const count = Number(e.target.value); subject(s.id, { count, ...(s.pace === 'own' ? { seconds: defaultSeconds(s.id, 'own', count) } : {}) }); }}>{[...new Set([3, 5, 7, 8, 10, 12, 15, 20, 23, 25, 30, 40, 50, 75, 100, s.count, info.max])].filter(n => n <= info.max).sort((a, b) => a - b).map(n => <option key={n}>{n}</option>)}</select></label>
      <label>{s.pace === 'own' ? 'Total time' : 'Per question'}<select value={s.seconds} onChange={e => subject(s.id, { seconds: Number(e.target.value) })}>{[...new Set([...(s.pace === 'own' ? [60, 90, 120, 180, 240, 300, 420, 480, 600, 900] : [8, 10, 12, 15, 20, 25, 30, 45, 60, 90]), s.seconds])].sort((a, b) => a - b).map(n => <option key={n} value={n}>{n < 60 ? `${n} sec` : clock(n)}</option>)}</select></label></div>; })}</div>
    <div className="sc-options"><label>Difficulty<select value={draft.difficulty} onChange={e => update({ ...latest.current, difficulty: e.target.value as Settings['difficulty'] })}><option value="mixed">Mixed</option><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select></label>
      <label>Geography style<select value={draft.geoStyle} onChange={e => update({ ...latest.current, geoStyle: e.target.value as Settings['geoStyle'] })}><option value="type">Type the name</option><option value="tap">Tap the state</option><option value="mix">A bit of both</option></select></label>
      <label>Math style<select value={draft.mathStyle} onChange={e => update({ ...latest.current, mathStyle: e.target.value as Settings['mathStyle'] })}><option value="test">Regular test</option><option value="speed">60-second speed round (own pace)</option></select></label>
      <label className="sc-check"><input type="checkbox" checked={draft.auto} onChange={e => update({ ...latest.current, auto: e.target.checked })} /><span>Move on by itself after each answer</span></label>
      <button className="sc-btn" onClick={() => { if (!speak('Good morning, class. Please take your seats.')) school.setError('This browser has no voice. Pick a Reader under Students instead.'); }}>🔊 Test the spelling voice</button></div>
    <details><summary>Add your own questions ({view.customMath} math, {view.customWords} spelling)</summary><p>⚠️ Whatever you type here shows on this screen. If it’s on the TV, do this before everyone sits down.</p>
      <label>Math questions, one per line: <code>question | number</code><textarea rows={4} value={math} onChange={e => setMath(e.target.value)} placeholder="Tasha has 3 pies cut into 8 slices. How many slices? | 24" /></label>
      <label>Spelling words, one per line: <code>word | definition | sentence</code><textarea rows={4} value={words} onChange={e => setWords(e.target.value)} placeholder="gratuity | A tip for service | They added gratuity to the bill." /></label>
      <div className="sc-row"><button className="sc-btn primary" disabled={!math.trim() && !words.trim()} onClick={() => { if (school.send({ type: 'content', ...(math.trim() ? { math } : {}), ...(words.trim() ? { words } : {}) })) setSaved('Sent. The counts above update when they are saved.'); }}>Save questions</button><button className="sc-btn" onClick={() => { school.send({ type: 'content', words: '', math: '' }); setWords(''); setMath(''); setSaved('Cleared.'); }}>Clear all</button></div><p role="status">{saved}</p></details>
    <button className="sc-btn primary wide big" disabled={!view.students.length || !draft.subjects.some(s => s.on)} onClick={() => school.send({ type: 'start' })}>🔔 {view.students.length ? 'Ring the bell and start class' : 'Waiting for students…'}</button>
    {draft.subjects.find(s => s.id === 'guess')?.on && view.students.length < 3 && <p>Guess the Classmate needs at least three students.</p>}<p className="sc-fine">{SUBJECTS.length} subjects. Academic subjects count equally toward the grade; Guess the Classmate is scored separately.</p></div>;
}
