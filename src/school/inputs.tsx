import { useEffect, useRef, useState } from 'react';
import type { AnswerValue, PublicQuestion, View } from './engine';
import { CellArt, Face, MachineArt, REGIONS, UsMap, cropFor } from './art';

export function CloudPhoto({ art }: { art: string }) { return <img className="sc-cloud" src={`/school-art/${art}.jpg`} alt="A cloud to identify" />; }
/** Keeps the phone keyboard up between questions instead of losing focus to the button. */
const keepFocus = (e: React.PointerEvent | React.MouseEvent) => e.preventDefault();

interface Props { q: PublicQuestion; view: View; onAnswer: (value: AnswerValue) => void; draft: React.RefObject<AnswerValue | null>; fills?: Record<string, string> }
export function AnswerPad(props: Props) {
  const { q } = props;
  if (q.kind === 'number' && /^\d+ × \d+$/.test(q.prompt)) return <NumberPad key={q.id} {...props} />;
  if (q.kind === 'fill') return <FillPad key={q.id} {...props} />;
  if (q.kind === 'guess') return <GuessPad {...props} />;
  if (q.kind === 'maptap') return <TapPad key={q.id} {...props} />;
  return <TextPad {...props} />;
}

function NumberPad({ q, onAnswer, draft }: Props) {
  const [value, setValue] = useState('');
  const latest = useRef(''); latest.current = value; draft.current = value || null;
  const press = (key: string) => {
    if (key === 'go') { if (latest.current) onAnswer(latest.current); return; }
    setValue(v => key === 'del' ? v.slice(0, -1) : (v + key).slice(0, 4));
  };
  const pressRef = useRef(press); pressRef.current = press;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (/^\d$/.test(e.key)) pressRef.current(e.key); else if (e.key === 'Backspace') pressRef.current('del'); else if (e.key === 'Enter') { e.preventDefault(); pressRef.current('go'); } };
    addEventListener('keydown', onKey); return () => removeEventListener('keydown', onKey);
  }, []);
  return <div className="sc-math"><div className="sc-sum"><span>{q.prompt} =</span><output aria-label="Your answer">{value || '?'}</output></div>
    <div className="sc-pad">{['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'go'].map(k => <button key={k} type="button" className={k === 'go' ? 'go' : ''} disabled={k === 'go' && !value} aria-label={k === 'del' ? 'Delete' : k === 'go' ? 'Submit' : k} onPointerDown={e => { e.preventDefault(); press(k); }} onClick={e => { if (e.detail === 0) press(k); }}>{k === 'del' ? '⌫' : k === 'go' ? '✓' : k}</button>)}</div></div>;
}

function TextPad({ q, onAnswer, draft, fills }: Props) {
  const [value, setValue] = useState(''); const input = useRef<HTMLInputElement>(null);
  draft.current = value.trim() || null;
  useEffect(() => { setValue(''); input.current?.focus({ preventScroll: true }); }, [q.id]);
  const number = q.kind === 'number';
  return <form className="sc-text" onSubmit={e => { e.preventDefault(); if (value.trim()) onAnswer(value.trim()); }}>
    {q.kind === 'map' && <UsMap highlight={q.art} crop={cropFor(q.art!)} fills={fills} />}
    {q.kind === 'text' && q.art && <CloudPhoto art={q.art} />}
    <h2 className={number || q.kind === 'text' ? 'long' : ''}>{q.prompt}</h2>
    {q.hint && <p className="sc-hint">{q.hint}</p>}
    <div className="sc-answer-row"><input ref={input} name={`answer-${q.id}`} aria-label="Your answer" value={value} onChange={e => setValue(e.target.value)} inputMode={number ? 'decimal' : 'text'} placeholder={q.kind === 'map' ? 'State name' : q.kind === 'spell' ? 'Spell it' : 'Your answer'}
      maxLength={80} autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} enterKeyHint="send" data-gramm="false" data-1p-ignore /><button className="sc-btn primary" onPointerDown={keepFocus} onMouseDown={keepFocus} disabled={!value.trim()}>Submit</button></div>
  </form>;
}

function TapPad({ q, onAnswer, draft, fills }: Props) {
  const [picked, setPicked] = useState<string>(); const [region, setRegion] = useState('All'); draft.current = picked ?? null;
  return <div className="sc-text"><h2>{q.prompt}</h2>
    <div className="sc-chips" role="group" aria-label="Zoom the map">{Object.keys(REGIONS).map(r => <button key={r} type="button" className={r === region ? 'on' : ''} onClick={() => setRegion(r)}>{r}</button>)}</div>
    <UsMap crop={REGIONS[region]} fills={fills} picked={picked} onPick={setPicked} />
    <button className="sc-btn primary wide" disabled={!picked} onClick={() => picked && onAnswer(picked)}>{picked ? 'That’s the one' : 'Tap a state'}</button></div>;
}

function FillPad({ q, onAnswer, draft }: Props) {
  const [filled, setFilled] = useState<Record<string, string>>({}); const slots = q.slots!; const next = slots.find(s => !filled[s.key])?.key;
  const [chosen, setChosen] = useState<string>(); const active = chosen && !filled[chosen] ? chosen : next;
  draft.current = Object.keys(filled).length ? filled : null;
  const place = (word: string, slot = active) => { if (!slot) return; setFilled(f => ({ ...Object.fromEntries(Object.entries(f).filter(([, w]) => w !== word)), [slot]: word })); setChosen(undefined); };
  const used = new Set(Object.values(filled));
  return <div className="sc-text"><h2>{q.prompt}</h2><p className="sc-hint">Tap a word to fill the highlighted spot, or drag it. Tap an answer to take it back.</p>
    {q.art === 'cell' && <CellArt active={active} />}
    <div className={`sc-slots ${q.art}`}>{slots.map(s => <button type="button" key={s.key} className={`${s.key === active ? 'active' : ''} ${filled[s.key] ? 'full' : ''}`} onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); place(e.dataTransfer.getData('text/plain'), s.key); }}
      onClick={() => { if (filled[s.key]) setFilled(f => { const copy = { ...f }; delete copy[s.key]; return copy; }); setChosen(s.key); }}>{q.art === 'machines' && <MachineArt slot={s.key} />}<small>{s.label}</small><b>{filled[s.key] ?? '_____'}</b></button>)}</div>
    <div className="sc-bank">{q.bank!.filter(w => !used.has(w)).map(w => <button type="button" key={w} draggable onDragStart={e => e.dataTransfer.setData('text/plain', w)} onClick={() => place(w)}>{w}</button>)}</div>
    <button className="sc-btn primary wide" disabled={slots.some(s => !filled[s.key])} onClick={() => onAnswer(filled)}>Turn it in</button></div>;
}

function GuessPad({ q, view, onAnswer, draft }: Props) {
  draft.current = null;
  return <div className="sc-text"><h2 className="long">{q.prompt}</h2><div className="sc-people">{q.choices!.map(id => { const s = view.students.find(x => x.id === id); return s && <button type="button" key={id} onClick={() => onAnswer(id)}><Face s={s} code={view.code} size={46} /><span>{s.name}</span></button>; })}</div></div>;
}
