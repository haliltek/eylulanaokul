/** Ders programı ve personel hesapları – saf hesap çekirdeği (arayüzden bağımsız). */
import type { DayTimes, RatePeriod, StaffData, Teacher } from './types';

export const DAYS = ['Pzt', 'Salı', 'Çrş', 'Prş', 'Cuma'];
export const DAYS_FULL = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
/** 08:00–17:30 arası 30 dakikalık blok sayısı */
export const SLOTS = 19;
const BLOCK_MIN = 30;
const LESSON_MIN = 40;

const pad = (n: number) => String(n).padStart(2, '0');
export const dateKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export function parseDate(s?: string | null): Date | null {
  if (!s) return null;
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}
export const money = (n: number) => `${(Math.round(n * 100) / 100).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₺`;
export const num = (n: number, d = 2) => n.toLocaleString('tr-TR', { maximumFractionDigits: d });
export const trDate = (d: Date) => d.toLocaleDateString('tr-TR');
export const slotTime = (s: number) => { const m = 480 + BLOCK_MIN * s; return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; };
export const lessonHours = (blocks: number) => (blocks * BLOCK_MIN) / LESSON_MIN;

export function holidays(text: string): Record<string, { w: number; name: string }> {
  const out: Record<string, { w: number; name: string }> = {};
  for (const line of text.split('\n')) {
    const p = line.trim().split(/\s+/);
    if (!/^\d{4}-\d\d-\d\d$/.test(p[0] || '')) continue;
    const half = p[1] === '0.5';
    out[p[0]] = { w: half ? 0.5 : 1, name: p.slice(half ? 2 : 1).join(' ') };
  }
  return out;
}

// ---------------------------------------------------------------- PROGRAM
export const teacherOf = (S: StaffData, id: string) => S.teachers.find((t) => t.id === id);
export const firstName = (S: StaffData, id: string) => (teacherOf(S, id)?.name || '').split(' ')[0];

/** Bir bloktaki dersi yürüten öğretmen(ler). Rutin bloklarda boş döner. */
export function responsible(S: StaffData, cid: string, d: number, s: number): string[] {
  const o = S.ovr[`${cid}|${d}|${s}`];
  if (o) return [o];
  const a = S.acts.find((x) => x.id === S.prog[cid]?.[d]?.[s]);
  const c = S.classes.find((x) => x.id === cid);
  if (!a || !c || a.kind === 'rutin') return [];
  const ow = a.by[cid] || a.owner;
  if (ow === 'ING' && c.ing) return [c.ing];
  if (ow === 'BRANS3') return S.teachers.filter((t) => t.atolye).map((t) => t.id);
  return teacherOf(S, ow) ? [ow] : [...c.sinif];
}

export const isResting = (S: StaffData, t: string, d: number, s: number) => {
  const r = S.rest[t]?.[d];
  return r != null && r >= 0 && (s === r || s === r + 1);
};

export interface Session { acts: string[]; cls: string[] }
export interface Issue { type: 'clash' | 'rest' | 'absent' | 'cover'; text: string }
export interface Analysis {
  sessions: Record<string, Record<string, Session>>;
  bad: Set<string>;
  issues: Issue[];
  /** Öğretmen başına haftalık ders bloğu (birleşik grup bir kez sayılır) */
  blocks: Record<string, number>;
}

export function analyse(S: StaffData): Analysis {
  const sessions: Analysis['sessions'] = {};
  const bad = new Set<string>();
  const issues: Issue[] = [];
  const cname = (id: string) => S.classes.find((c) => c.id === id)?.name || '';
  const aname = (id: string | null) => S.acts.find((a) => a.id === id)?.name || '';

  for (const c of S.classes) for (let d = 0; d < 5; d++) for (let s = 0; s < c.end; s++) {
    const aid = S.prog[c.id]?.[d]?.[s];
    if (!aid) continue;
    for (const t of responsible(S, c.id, d, s)) {
      const x = ((sessions[t] ||= {})[`${d}|${s}`] ||= { acts: [], cls: [] });
      if (!x.acts.includes(aid)) x.acts.push(aid);
      x.cls.push(c.id);
    }
  }
  for (const t in sessions) for (const k in sessions[t]) {
    const x = sessions[t][k];
    const [d, s] = k.split('|').map(Number);
    const teacher = teacherOf(S, t);
    const when = `${DAYS_FULL[d]} ${slotTime(s)}`;
    const mark = (type: Issue['type'], text: string) => { x.cls.forEach((c) => bad.add(`${c}|${k}`)); issues.push({ type, text }); };
    if (x.acts.length > 1) mark('clash', `${teacher?.name} aynı anda iki farklı derste: ${when} – ${x.cls.map((c) => `${cname(c)} (${aname(S.prog[c][d][s])})`).join(', ')}`);
    if (isResting(S, t, d, s)) mark('rest', `${teacher?.name} dinlenme saatinde derste: ${when}`);
    if (teacher && !teacher.gun[d]) mark('absent', `${teacher.name} okula gelmediği günde derse yazılmış: ${when} – ${x.cls.map(cname).join(', ')}`);
  }
  for (const c of S.classes) for (let d = 0; d < 5; d++) for (let s = 0; s < c.end; s++) {
    if (!S.prog[c.id]?.[d]?.[s]) continue;
    const r = responsible(S, c.id, d, s);
    const here = [...new Set([...c.sinif, ...(c.ing ? [c.ing] : []), ...r])].some((t) => {
      if (isResting(S, t, d, s) && !r.includes(t)) return false;
      const x = sessions[t]?.[`${d}|${s}`];
      return !x || x.cls.includes(c.id);
    });
    if (!here) {
      bad.add(`${c.id}|${d}|${s}`);
      issues.push({ type: 'cover', text: `${c.name}: ${DAYS_FULL[d]} ${slotTime(s)} sınıfta öğretmen kalmıyor` });
    }
  }
  const blocks: Record<string, number> = {};
  for (const t in sessions) blocks[t] = Object.keys(sessions[t]).length;
  return { sessions, bad, issues, blocks };
}

// ---------------------------------------------------------------- MAAŞ / EK DERS / YEMEK
export function rateFor(S: StaffData, ym: string): RatePeriod {
  const sorted = [...S.rates].sort((a, b) => (a.from < b.from ? -1 : 1));
  return sorted.filter((r) => r.from <= ym).pop() || sorted[0];
}

function eachDay(ym: string, fn: (d: Date, weekday: number) => void) {
  const [y, m] = ym.split('-').map(Number);
  for (const d = new Date(y, m - 1, 1); d.getMonth() === m - 1; d.setDate(d.getDate() + 1)) fn(d, (d.getDay() + 6) % 7);
}
/** Aydaki iş günü (yarım gün tatil 0,5 düşer) */
export function workDays(S: StaffData, ym: string): number {
  const H = holidays(S.hol);
  let n = 0;
  eachDay(ym, (d, w) => { if (w < 5) n += 1 - (H[dateKey(d)]?.w || 0); });
  return n;
}
/** Öğretmenin o ay okula geldiği gün sayısı */
export function teachDays(S: StaffData, t: Teacher, ym: string): number {
  const H = holidays(S.hol);
  let n = 0;
  eachDay(ym, (d, w) => { if (w < 5 && t.gun[w] && H[dateKey(d)]?.w !== 1) n++; });
  return n;
}
export const defaultWeeks = (S: StaffData, ym: string) => Math.round((workDays(S, ym) / 5) * 10) / 10;

export interface PayRow {
  t: Teacher; saat: number; esas: number; haftalikEk: number; il: number; ex: number; eksik: number;
  aylikEk: number; ekBrut: number; ekNet: number; gun: number; yemek: number; maas: number; net: number; maliyet: number;
}
export function payroll(S: StaffData, ym: string) {
  const R = rateFor(S, ym);
  const M = S.monthly[ym];
  const hafta = M?.hafta ?? defaultWeeks(S, ym);
  const X = analyse(S);
  const rows: PayRow[] = S.teachers.map((t) => {
    const saat = lessonHours(X.blocks[t.id] || 0);
    const esas = t.role === 'ing' ? t.ingSaat || 15 : saat;
    const e = M?.ek[t.id] || {};
    const il = e.il || 0, ex = e.ex || 0, eksik = e.eksik || 0;
    const haftalikEk = t.muaf ? 0 : Math.max(0, esas - (t.kars || 20));
    const aylikEk = t.muaf ? 0 : Math.max(0, haftalikEk * hafta + il - ex);
    const ekBrut = aylikEk * R.ucret;
    const sgk = ekBrut * 0.15; // işçi SGK %14 + işsizlik %1
    const ekNet = ekBrut - sgk - ((ekBrut - sgk) * R.gv) / 100 - (ekBrut * R.dv) / 1000;
    const gun = t.yemekKart ? Math.max(0, teachDays(S, t, ym) - eksik) : 0;
    const yemek = gun * R.yemek;
    const isv = 1 + R.isv / 100;
    return { t, saat, esas, haftalikEk, il, ex, eksik, aylikEk, ekBrut, ekNet, gun, yemek, maas: R.asgN, net: R.asgN + ekNet + yemek, maliyet: R.asgB * isv + ekBrut * isv + yemek };
  });
  const sum = (k: 'maas' | 'ekNet' | 'yemek' | 'net' | 'maliyet') => rows.reduce((n, r) => n + r[k], 0);
  return { R, hafta, rows, total: { maas: sum('maas'), ekNet: sum('ekNet'), yemek: sum('yemek'), net: sum('net'), maliyet: sum('maliyet') } };
}

// ---------------------------------------------------------------- FAZLA MESAİ
const mins = (s: string) => { if (!s) return null; const [a, b] = s.split(':').map(Number); return a * 60 + b; };
/** 4857 md. 68: süreye göre en az ara dinlenme (dk) */
export const minBreak = (gross: number) => (gross <= 0 ? 0 : gross <= 240 ? 15 : gross <= 450 ? 30 : 60);
export function mondayOf(d: Date): string {
  const x = new Date(d);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return dateKey(x);
}
export const defaultDays = (): DayTimes[] => DAYS_FULL.map((_, i) => (i < 5 ? { g: '08:00', c: '17:30', m: '' } : { g: '', c: '', m: '' }));

export function overtime(S: StaffData, t: Teacher, week: string) {
  const H = holidays(S.hol);
  const days = S.mDays[`${t.id}|${week}`] || defaultDays();
  let tot = 0, ub = 0;
  const long: string[] = [];
  const rows = days.map((d, i) => {
    const date = parseDate(week)!;
    date.setDate(date.getDate() + i);
    const hol = H[dateKey(date)];
    const g = mins(d.g), c = mins(d.c);
    const gross = g != null && c != null && c > g ? c - g : 0;
    const net = Math.max(0, gross - (d.m === '' ? minBreak(gross) : Number(d.m) || 0)) / 60;
    if (hol?.w === 1 && net > 0) ub++; else tot += net;
    if (net > 11) long.push(DAYS_FULL[i]);
    return { ...d, date, hol: hol?.name, gross, net };
  });
  const soz = t.soz || 45;
  const saatUcreti = (t.brut || 0) / 225;
  const fsc = Math.max(0, Math.min(tot, 45) - soz);
  const fc = Math.max(0, tot - 45);
  const ucr = fsc * saatUcreti * 1.25 + fc * saatUcreti * 1.5 + (ub * (t.brut || 0)) / 30;
  const yil = week.slice(0, 4);
  const yillik = S.mlog.filter((r) => r.p === t.id && r.w.slice(0, 4) === yil && r.w !== week).reduce((n, r) => n + r.fc + r.fsc, 0) + fc + fsc;
  return { rows, tot, ub, fsc, fc, ucr, saatUcreti, yil, yillik, long };
}

// ---------------------------------------------------------------- İZİN
function workValue(S: StaffData, H: ReturnType<typeof holidays>, d: Date): number {
  const w = d.getDay();
  if (w === 0 || (w === 6 && !S.cmt)) return 0;
  return 1 - (H[dateKey(d)]?.w || 0);
}
export function countLeave(S: StaffData, a: string, b: string): number {
  const d = parseDate(a), e = parseDate(b), H = holidays(S.hol);
  if (!d || !e) return 0;
  let n = 0;
  for (; d <= e; d.setDate(d.getDate() + 1)) n += workValue(S, H, d);
  return n;
}
function fullYears(a: Date, b: Date): number {
  let y = b.getFullYear() - a.getFullYear();
  if (b.getMonth() < a.getMonth() || (b.getMonth() === a.getMonth() && b.getDate() < a.getDate())) y--;
  return Math.max(0, y);
}
export function annualLeave(S: StaffData, t: Teacher, on: string) {
  const g = parseDate(t.giris), at = parseDate(on);
  if (!g || !at) return null;
  const k = fullYears(g, at);
  const dog = parseDate(t.dog);
  const yas = dog ? fullYears(dog, at) : null;
  let hak = k < 1 ? 0 : k <= 5 ? 14 : k < 15 ? 20 : 26;
  const yasKurali = hak > 0 && hak < 20 && yas != null && (yas < 18 || yas >= 50);
  if (yasKurali) hak = 20;
  const plus = (n: number, day = 0) => new Date(g.getFullYear() + n, g.getMonth(), g.getDate() + day);
  const start = k >= 1 ? plus(k) : null;
  const end = k >= 1 ? plus(k + 1, -1) : null;
  const kullanilan = start && end
    ? t.izin.filter((r) => r.tur === 'Yıllık izin' && parseDate(r.a)! >= start && parseDate(r.a)! <= end).reduce((n, r) => n + countLeave(S, r.a, r.b), 0)
    : 0;
  return { k, hak, yasKurali, start, end, next: plus(k + 1), kullanilan, kalan: hak - kullanilan };
}
export function returnDate(S: StaffData, a: string, n: number): { last: Date; back: Date } | null {
  const d = parseDate(a);
  if (!d || !(n > 0) || n > 365) return null;
  const H = holidays(S.hol);
  let c = 0, last = new Date(d);
  while (c < n) {
    const w = workValue(S, H, d);
    if (w > 0) { c += w; last = new Date(d); }
    d.setDate(d.getDate() + 1);
  }
  while (workValue(S, H, d) < 1) d.setDate(d.getDate() + 1);
  return { last, back: d };
}
