import { ACADEMIC, AWARDS, subjectInfo, type Card } from './engine';
import { photoUrl } from './art';

const loadImage = (src: string) => new Promise<HTMLImageElement | null>(done => { const img = new Image(); img.onload = () => done(img); img.onerror = () => done(null); img.src = src; });
function wrap(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = []; let line = '';
  for (const word of text.split(' ')) { const next = line ? `${line} ${word}` : word; if (line && ctx.measureText(next).width > width) { lines.push(line); line = word; } else line = next; }
  return line ? [...lines, line] : lines;
}
export const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
/** Draws the shareable report card. The same picture is shown on screen and saved. */
export async function drawReportCard(card: Card, student: { name: string; avatar: string; photo: string | null }, code: string, classSize: number, christmas: boolean): Promise<Blob> {
  await document.fonts.load('60px Schoolbell').catch(() => undefined);
  const photo = student.photo ? await loadImage(photoUrl(code, student.photo)) : null;
  const W = 1080, H = 1500; const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H; const ctx = canvas.getContext('2d')!;
  const hand = (size: number) => { ctx.font = `${size}px Schoolbell, cursive`; }; const sans = (size: number, weight = 600) => { ctx.font = `${weight} ${size}px system-ui, sans-serif`; };
  const accent = christmas ? '#b91c1c' : '#1d4e3a'; const inkColor = '#1e293b';
  ctx.fillStyle = accent; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#fffdf3'; ctx.beginPath(); ctx.roundRect(28, 28, W - 56, H - 56, 26); ctx.fill();
  ctx.strokeStyle = '#dbe7f5'; ctx.lineWidth = 2; for (let y = 300; y < H - 60; y += 46) { ctx.beginPath(); ctx.moveTo(50, y); ctx.lineTo(W - 50, y); ctx.stroke(); }
  ctx.fillStyle = accent; ctx.fillRect(28, 60, W - 56, 150); ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; hand(66); ctx.fillText(`${christmas ? '🎄 ' : '🍎 '}Flourish Friends Elementary`, W / 2, 132, W - 120);
  sans(28, 700); ctx.fillText(`OFFICIAL ${christmas ? 'HOLIDAY ' : ''}REPORT CARD`, W / 2, 182);
  ctx.save(); ctx.beginPath(); ctx.roundRect(80, 246, 230, 230, 22); ctx.fillStyle = '#e2e8f0'; ctx.fill(); ctx.clip();
  if (photo) { const side = Math.min(photo.width, photo.height); ctx.drawImage(photo, (photo.width - side) / 2, (photo.height - side) / 2, side, side, 80, 246, 230, 230); } else { sans(140); ctx.fillText(student.avatar, 195, 412); }
  ctx.restore(); ctx.strokeStyle = inkColor; ctx.lineWidth = 6; ctx.beginPath(); ctx.roundRect(80, 246, 230, 230, 22); ctx.stroke();
  ctx.textAlign = 'left'; ctx.fillStyle = inkColor; hand(76); ctx.fillText(student.name, 350, 322, 440); sans(32); ctx.fillStyle = '#475569';
  ctx.fillText(card.rank ? `Class rank: ${ordinal(card.rank)} of ${classSize}` : 'Class rank: incomplete', 350, 382); ctx.fillText(`Overall: ${card.overall === null ? '—' : `${card.overall}%`}`, 350, 430);
  ctx.save(); ctx.translate(905, 350); ctx.rotate(0.14); ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(0, 0, 92, 0, 7); ctx.stroke(); ctx.fillStyle = '#dc2626'; ctx.textAlign = 'center'; hand(112); ctx.fillText(card.letter, 0, 38); ctx.restore();
  let y = 560; sans(24, 800); ctx.fillStyle = '#64748b'; ctx.fillText('SUBJECT', 90, y); ctx.textAlign = 'right'; ctx.fillText('SCORE', 780, y); ctx.fillText('GRADE', 985, y);
  for (const id of ACADEMIC) {
    const g = card.grades.find(x => x.subject === id); if (!g) continue; y += 78; ctx.textAlign = 'left'; ctx.fillStyle = inkColor; hand(52); ctx.fillText(`${subjectInfo(id).icon} ${subjectInfo(id).name}`, 90, y);
    ctx.textAlign = 'right'; sans(38); ctx.fillText(g.pct === null ? '—' : `${g.pct}%`, 780, y); hand(g.letter.length > 2 ? 40 : 60); ctx.fillStyle = '#dc2626'; ctx.fillText(g.letter, 985, y); ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(90, y + 20); ctx.lineTo(990, y + 20); ctx.stroke();
  }
  ctx.textAlign = 'left';
  if (card.guess) { y += 66; sans(30); ctx.fillStyle = '#475569'; ctx.fillText(`🕵️ Guess the Classmate (just for fun): ${card.guess.right} of ${card.guess.total}`, 90, y); }
  if (card.awards.length) { y += 78; hand(46); ctx.fillStyle = accent; ctx.fillText('Awards', 90, y); sans(32, 700); ctx.fillStyle = inkColor; for (const line of wrap(ctx, card.awards.map(a => AWARDS[a]).join('   '), 890).slice(0, 4)) { y += 50; ctx.fillText(line, 90, y); } }
  y += 78; hand(46); ctx.fillStyle = accent; ctx.fillText('Teacher’s comments', 90, y); hand(43); ctx.fillStyle = '#1d4ed8'; for (const line of wrap(ctx, card.comment, 890).slice(0, 5)) { y += 52; ctx.fillText(line, 90, y); }
  sans(25); ctx.fillStyle = '#94a3b8'; ctx.textAlign = 'center'; ctx.fillText(`${new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}  ·  flourishfriends.com/school`, W / 2, H - 56);
  return new Promise((done, fail) => canvas.toBlob(b => b ? done(b) : fail(Error('Could not draw the report card.')), 'image/png'));
}
export async function savePicture(blob: Blob, name: string) {
  const file = new File([blob], `${name.replace(/[^\w-]+/g, '-') || 'student'}-report-card.png`, { type: 'image/png' });
  // Phones: the share sheet is the only route to the photo library. Desktops: download.
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e instanceof DOMException && e.name === 'AbortError') return; } }
  const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = file.name; link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}
