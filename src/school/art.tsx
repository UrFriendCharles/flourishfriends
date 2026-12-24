import type { ReactNode } from 'react';
import type { View } from './engine';
import { MAP_STATES } from './usMap';

export const photoUrl = (code: string, photo: string) => `/api/school/rooms/${code}/photo/${photo}`;
export type Pupil = View['students'][number];
export function Face({ s, code, size = 44 }: { s?: Pick<Pupil, 'photo' | 'avatar' | 'name'>; code: string; size?: number }) {
  return <span className="sc-face" style={{ width: size, height: size, fontSize: size * 0.58 }}>{s?.photo ? <img src={photoUrl(code, s.photo)} alt="" /> : s?.avatar ?? '🙂'}</span>;
}

const FULL = [0, 0, 975, 610];
export const REGIONS: Record<string, number[]> = { 'All': FULL, 'West': [0, 0, 430, 480], 'Midwest': [400, 30, 340, 340], 'South': [400, 270, 480, 330], 'Northeast': [715, 30, 255, 250], 'AK + HI': [30, 440, 370, 170] };
/** Zoom far enough that Rhode Island is visible but neighbours still give context. */
export function cropFor(id: string): number[] {
  const s = MAP_STATES.find(x => x.id === id); if (!s) return FULL;
  const [x, y, w, h] = s.box; const width = Math.min(975, Math.max(w * 2.4, h * 3, 230)); const height = width * 0.72;
  return [Math.max(-10, Math.min(985 - width, x + w / 2 - width / 2)), Math.max(-10, Math.min(620 - height, y + h / 2 - height / 2)), width, height];
}
export function UsMap({ highlight, fills = {}, crop = FULL, onPick, picked }: { highlight?: string; fills?: Record<string, string>; crop?: number[]; onPick?: (id: string) => void; picked?: string }) {
  const lit = MAP_STATES.filter(s => s.id === highlight || s.id === picked);
  const path = (s: (typeof MAP_STATES)[number], top = false) => <path key={s.id + (top ? '-top' : '')} d={s.d} data-state={s.id} fill={s.id === highlight ? '#fbbf24' : s.id === picked ? '#38bdf8' : fills[s.id] ?? '#dbe7d8'}
    stroke={top ? '#7c2d12' : '#3f5a4a'} strokeWidth={top ? 2.4 : 1} vectorEffect="non-scaling-stroke" strokeLinejoin="round" onClick={onPick && (() => onPick(s.id))} style={onPick ? { cursor: 'pointer' } : undefined} />;
  return <svg className="sc-map" viewBox={crop.join(' ')} role="img" aria-label="Map of the United States">{MAP_STATES.map(s => path(s))}{lit.map(s => path(s, true))}</svg>;
}

const ink = { stroke: '#26324a', strokeWidth: 4, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const MACHINE_ART: Record<string, ReactNode> = {
  '1': <><path d="M60 62 78 100H42Z" fill="#fb7185" {...ink} /><path d="M10 78 110 44" {...ink} strokeWidth={8} /><circle cx="18" cy="62" r="10" fill="#fbbf24" {...ink} /><circle cx="101" cy="34" r="8" fill="#38bdf8" {...ink} /></>,
  '2': <><rect x="22" y="10" width="76" height="100" rx="5" fill="#c98b4f" {...ink} /><circle cx="60" cy="60" r="24" fill="#fbbf24" {...ink} /><circle cx="60" cy="60" r="8" fill="#fde68a" {...ink} /><path d="M92 40a36 36 0 0 1 0 40m0 0-8-4m8 4 4-9" fill="none" {...ink} /></>,
  '3': <><path d="M48 112V14" {...ink} strokeWidth={7} /><circle cx="48" cy="16" r="9" fill="#fbbf24" {...ink} /><path d="M58 18v84M40 18c-14 30-14 60 0 84" fill="none" {...ink} strokeWidth={3} /><path d="M60 26h44l-10 14 10 14H60Z" fill="#fb7185" {...ink} /><path d="M24 112h50" {...ink} /></>,
  '4': <><path d="M8 100H112V52Z" fill="#94a3b8" {...ink} /><circle cx="56" cy="60" r="13" fill="none" {...ink} /><path d="M50 26v20h16l6 16M50 34l14 4" fill="none" {...ink} /><circle cx="49" cy="17" r="7" fill="#fbbf24" {...ink} /></>,
  '5': <><path d="M30 112 74 22" {...ink} strokeWidth={9} stroke="#8b5a2b" /><path d="M58 14 86 28 78 48 104 56C98 26 82 10 58 14Z" fill="#cbd5e1" {...ink} /></>,
  '6': <><path d="M28 48H92V106H28Z" fill="#bae6fd" {...ink} /><path d="M24 14H96V40H24Z" fill="#fbbf24" {...ink} /><path d="M30 54 90 62M30 64 90 72M30 74 90 82" fill="none" {...ink} strokeWidth={3} /></>,
};
export const MachineArt = ({ slot }: { slot: string }) => <svg viewBox="0 0 120 120" className="sc-machine" aria-hidden="true">{MACHINE_ART[slot]}</svg>;

/** Pin order matches CELL_PARTS in content.ts. */
const PINS: [number, number, number, number][] = [[42, 60, 121, 104], [40, 170, 118, 186], [60, 312, 148, 272], [210, 362, 243, 314], [440, 40, 392, 84], [558, 120, 398, 172], [556, 206, 316, 196], [552, 300, 438, 265], [420, 358, 344, 306]];
const Mito = ({ x, y, r }: { x: number; y: number; r: number }) => <g transform={`translate(${x} ${y}) rotate(${r})`}><ellipse rx="38" ry="19" fill="#fb923c" {...ink} strokeWidth={3} /><path d="M-28 0c5-14 8 14 14 0s8 14 14 0 8 14 14 0 7 10 12 0" fill="none" stroke="#7c2d12" strokeWidth="3" /></g>;
export function CellArt({ active }: { active?: string }) {
  return <svg viewBox="0 0 600 400" className="sc-cell" role="img" aria-label="Animal cell with nine numbered parts">
    <path d="M300 36C420 22 520 92 516 200S424 366 300 364 84 306 88 194 180 50 300 36Z" fill="#fde7d3" stroke="#be5b6d" strokeWidth="9" />
    <path d="M362 126c44 8 60 44 52 86M352 144c34 6 46 34 42 64M372 108c56 8 80 60 66 112" fill="none" stroke="#7c6cd6" strokeWidth="8" strokeLinecap="round" />
    <circle cx="300" cy="196" r="58" fill="#a78bfa" {...ink} /><circle cx="286" cy="204" r="17" fill="#5b3fb5" />
    <Mito x={146} y={190} r={-60} /><Mito x={420} y={310} r={-25} />
    <g fill="none" stroke="#0d9488" strokeWidth="9" strokeLinecap="round"><path d="M136 256q32 22 62-8M144 274q32 22 62-8M156 292q28 18 54-8" /></g><circle cx="216" cy="262" r="6" fill="#0d9488" /><circle cx="222" cy="280" r="5" fill="#0d9488" />
    <ellipse cx="244" cy="312" rx="32" ry="23" fill="#bae6fd" {...ink} strokeWidth={3} />
    <circle cx="438" cy="264" r="19" fill="#f472b6" {...ink} strokeWidth={3} /><g fill="#831843"><circle cx="432" cy="260" r="3" /><circle cx="443" cy="258" r="3" /><circle cx="440" cy="270" r="3" /></g>
    <g fill="#1e293b">{[[388, 90], [402, 98], [376, 82], [396, 80], [200, 100], [212, 92], [220, 106], [180, 116], [318, 330], [440, 160], [450, 176]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="4.5" />)}</g>
    {PINS.map(([x, y, tx, ty], i) => { const on = active === String(i + 1); return <g key={i}><path d={`M${x} ${y}L${tx} ${ty}`} stroke="#0f172a" strokeWidth={on ? 5 : 2.5} /><circle cx={tx} cy={ty} r="5" fill="#0f172a" /><circle cx={x} cy={y} r="21" fill={on ? '#fbbf24' : '#fff'} stroke="#0f172a" strokeWidth="3" /><text x={x} y={y + 8} textAnchor="middle" fontSize="23" fontWeight="800" fill="#0f172a">{i + 1}</text></g>; })}
  </svg>;
}
