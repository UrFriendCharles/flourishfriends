import { useEffect, useState } from 'react';
import { BuntingMark } from '../components/BuntingMark';
import { Stage } from './Stage';
import { Register, StudentScreen } from './Student';
import { Controls, LessonPlan, useSpeller } from './Teacher';
import { save, saved, useSchool, useSecondsLeft, type Role } from './useSchool';
import './school.css';

export function SchoolApp() {
  const match = location.pathname.match(/^\/school\/([A-Za-z]{5})(?:\/(teacher|tv))?\/?$/);
  useEffect(() => { document.title = 'Back to School | Flourish Friends'; }, []);
  return match ? <Room code={match[1].toUpperCase()} role={(match[2] as Role) ?? 'student'} /> : <Landing />;
}
function Shell({ children, wide, christmas, tv }: { children: React.ReactNode; wide?: boolean; christmas?: boolean; tv?: boolean }) {
  return <main className={`sc ${wide ? 'wide' : ''} ${christmas ? 'xmas' : ''} ${tv ? 'tv' : ''}`}><header className="sc-head"><a href="/"><BuntingMark size={38} /><span>Flourish Friends <b>Back to School</b></span></a>{christmas && <span className="sc-lights" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} />)}</span>}</header>{children}</main>;
}
function Landing() {
  const [code, setCode] = useState(''); const [problem, setProblem] = useState(location.pathname.length > 8 ? 'That class code doesn’t look right.' : ''); const [busy, setBusy] = useState(false);
  const open = async () => { setBusy(true); try { const r = await fetch('/api/school/rooms', { method: 'POST' }); const body = await r.json(); if (!r.ok) throw Error(body.error); save(body.code, { hostKey: body.hostKey }); location.assign(`/school/${body.code}/teacher`); } catch (e) { setProblem(e instanceof Error ? e.message : 'Try again.'); setBusy(false); } };
  const join = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); try { const r = await fetch(`/api/school/rooms/${code}`); const body = await r.json(); if (!body.exists) throw Error('No class with that code. Check the TV.'); location.assign(`/school/${code}`); } catch (x) { setProblem(x instanceof Error ? x.message : 'Try again.'); setBusy(false); } };
  return <Shell><div className="sc-board"><h1>Back to School</h1><p>Think you’re smarter than the rest of the family? Math, states, spelling and science, then everyone gets a report card.</p></div>
    <form className="sc-paper" onSubmit={join}><h2>I’m a student</h2><label>Class code<input value={code} onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5))} autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false} placeholder="ABCDE" /></label><button className="sc-btn primary wide" disabled={code.length !== 5 || busy}>Go to class</button>{problem && <p className="sc-error" role="alert">{problem}</p>}</form>
    <div className="sc-paper"><h2>I’m the teacher</h2><p>Open the classroom on the laptop that’s hooked up to the TV. Everyone joins from their phone.</p><button className="sc-btn primary wide" disabled={busy} onClick={() => void open()}>Open a classroom</button></div></Shell>;
}
function Room({ code, role }: { code: string; role: Role }) {
  const school = useSchool(code, role); const { view, status } = school; const left = useSecondsLeft(view, school.offset); useSpeller(view); const [busy, setBusy] = useState(false);
  useEffect(() => { if (school.error) setBusy(false); }, [school.error]);
  const toast = <>{school.error && <div className="sc-toast" role="alert">{school.error}</div>}{!school.online && status !== 'gone' && status !== 'removed' && view && <div className="sc-toast">Reconnecting…</div>}</>;
  if (status === 'gone' || status === 'removed') return <Shell><div className="sc-paper center"><div className="sc-huge">🏫</div><h1>{status === 'gone' ? 'This classroom is closed' : 'You’ve been expelled'}</h1><p>{status === 'gone' ? 'Check the code, or start a new class.' : 'Take it up with the teacher.'}</p><a className="sc-btn primary" href="/school">Back to the front office</a></div></Shell>;
  if (status === 'enroll') return <Shell>{toast}<Register code={code} busy={busy && !school.error} onSave={e => { setBusy(true); school.enroll(e); }} /></Shell>;
  if (!view) return <Shell><div className="sc-paper center"><h1>{school.error || 'Finding your classroom…'}</h1></div></Shell>;
  const christmas = view.settings.christmas;
  if (role === 'student') return <Shell christmas={christmas}>{toast}<StudentScreen school={school} view={view} left={left} />{view.control && <><p className="sc-fine">{view.host ? 'You’re the teacher too' : 'Teacher’s helper'}</p><Controls school={school} view={view} />{view.host && view.phase === 'lobby' && <LessonPlan school={school} view={view} />}</>}</Shell>;
  return <Shell wide christmas={christmas} tv={role === 'tv'}>{toast}<Stage view={view} left={left} />{role === 'teacher' && <><Controls school={school} view={view} />{view.phase === 'lobby' && <><LessonPlan school={school} view={view} /><p className="sc-links">{saved(code).id ? '' : 'No TV? '}<a href={`/school/${code}`}>Teach and play from this one device</a> · <a href={`/school/${code}/tv`} target="_blank" rel="noreferrer">Open a TV-only screen</a></p></>}</>}</Shell>;
}
