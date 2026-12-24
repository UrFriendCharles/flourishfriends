import { useCallback, useEffect, useRef, useState } from 'react';
import type { AnswerValue, View } from './engine';

export type Role = 'student' | 'teacher' | 'tv';
export interface Saved { hostKey?: string; id?: string; token?: string }
const key = (code: string) => `ff:school:${code}`;
export function saved(code: string): Saved { try { return JSON.parse(localStorage.getItem(key(code)) || '{}'); } catch { return {}; } }
export function save(code: string, next: Saved) { try { localStorage.setItem(key(code), JSON.stringify({ ...saved(code), ...next })); } catch { /* private browsing: works until refresh */ } }
export interface Enrollment { data: Record<string, unknown>; photo?: string | null }

export function useSchool(code: string, role: Role) {
  const [view, setView] = useState<View | null>(null); const [status, setStatus] = useState<'connecting' | 'open' | 'enroll' | 'gone' | 'removed'>('connecting');
  const [error, setError] = useState(''); const [offset, setOffset] = useState(0); const [online, setOnline] = useState(false);
  const socket = useRef<WebSocket | null>(null); const enrollment = useRef<Enrollment | null>(null); const creds = useRef<Saved>(saved(code));
  // Answers stay here until the server's copy shows up, so a dropped connection never eats one.
  const unsent = useRef(new Map<string, AnswerValue>());
  const hello = useCallback(() => socket.current?.send(JSON.stringify({ type: 'hello', role, ...creds.current, ...(enrollment.current ?? {}) })), [role]);
  useEffect(() => {
    let closed = false; let retry = 0; let timer: ReturnType<typeof setTimeout>; let beat: ReturnType<typeof setInterval>; let heard = Date.now();
    const connect = () => {
      clearTimeout(timer); const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/ws/school/${code}`); socket.current = ws;
      ws.onopen = () => { retry = 0; heard = Date.now(); setOnline(true); hello(); };
      ws.onmessage = event => {
        heard = Date.now(); const msg = JSON.parse(event.data);
        if (msg.type === 'state') {
          const next = msg.view as View; setView(next); setOffset(next.now - Date.now()); setStatus('open');
          for (const id of [...unsent.current.keys()]) {
            const mine = next.exam ? id in next.exam.answers : next.question?.id === id && next.mine?.answer !== undefined;
            const asked = next.exam ? next.exam.questions.some(q => q.id === id) : next.phase === 'question' && next.question?.id === id;
            if (mine || !asked) unsent.current.delete(id); else if (msgAfterOpen) ws.send(JSON.stringify({ type: 'answer', q: id, value: unsent.current.get(id) }));
          }
          msgAfterOpen = false;
        } else if (msg.type === 'you') { creds.current = { ...creds.current, id: msg.id, token: msg.token }; save(code, { id: msg.id, token: msg.token }); enrollment.current = null; }
        else if (msg.type === 'enroll') setStatus('enroll');
        else if (msg.type === 'gone') { closed = true; setStatus('gone'); ws.close(); }
        else if (msg.type === 'removed') { closed = true; save(code, { id: undefined, token: undefined }); setStatus('removed'); }
        else if (msg.type === 'error') { setError(msg.message); }
      };
      let msgAfterOpen = true;
      ws.onclose = () => { if (socket.current !== ws) return; setOnline(false); if (!closed) timer = setTimeout(connect, Math.min(5000, 400 * 2 ** retry++)); };
    };
    connect();
    // Phones freeze sockets when they lock; notice quickly on wake instead of waiting for a timeout.
    const check = () => { if (closed) return; const ws = socket.current; if (ws?.readyState === 1 && Date.now() - heard < 25_000) ws.send('{"type":"ping"}'); else if (ws?.readyState !== 0) { ws?.close(); connect(); } };
    beat = setInterval(check, 10_000); const wake = () => { if (document.visibilityState === 'visible') check(); };
    document.addEventListener('visibilitychange', wake); addEventListener('online', wake);
    return () => { closed = true; clearTimeout(timer); clearInterval(beat); document.removeEventListener('visibilitychange', wake); removeEventListener('online', wake); const ws = socket.current; socket.current = null; ws?.close(); };
  }, [code, hello]);
  useEffect(() => { if (!error) return; const t = setTimeout(() => setError(''), 5000); return () => clearTimeout(t); }, [error]);
  const send = useCallback((msg: Record<string, unknown>) => { if (socket.current?.readyState === 1) { socket.current.send(JSON.stringify(msg)); return true; } setError('Reconnecting… try that again in a second.'); return false; }, []);
  const answer = useCallback((q: string, value: AnswerValue) => { unsent.current.set(q, value); if (socket.current?.readyState === 1) socket.current.send(JSON.stringify({ type: 'answer', q, value })); }, []);
  const enroll = useCallback((data: Enrollment) => { enrollment.current = data; if (socket.current?.readyState === 1) hello(); }, [hello]);
  return { view, status, error, setError, offset, online, send, answer, enroll };
}
export type School = ReturnType<typeof useSchool>;

export function useSecondsLeft(view: View | null, offset: number): number | null {
  const [now, setNow] = useState(Date.now()); useEffect(() => { const t = setInterval(() => setNow(Date.now()), 200); return () => clearInterval(t); }, []);
  if (!view) return null; if (view.paused) return view.pausedLeft === null ? null : view.pausedLeft / 1000;
  return view.deadline === null ? null : Math.max(0, (view.deadline - now - offset) / 1000);
}
export const clock = (seconds: number) => { const s = Math.max(0, Math.ceil(seconds - 0.25)); return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s}`; };
