/**
 * Ders programı ve personel hesapları (Node). Kalıcı dosya: data/staff.json (git'e yazılmaz).
 * Ücret, doğum tarihi ve izin gibi kişisel veriler içerir; yalnız "staff" yetkisi olan API üzerinden okunur.
 */
import fs from 'fs';
import path from 'path';
import { SLOTS } from './core';
import { defaultStaffData } from './defaults';
import { LEAVE_KINDS, type Activity, type DayTimes, type Leave, type MonthData, type OvertimeLog, type RatePeriod, type SchoolClass, type StaffData, type Teacher, type TeacherRole } from './types';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const FILE = path.join(DATA_DIR, 'staff.json');

export interface StaffFile { rev: number; updatedAt?: string; updatedBy?: string; data: StaffData }

/** Kayıt, siz açtıktan sonra başka bir oturumda değişmiş. */
export class StaffConflictError extends Error {}

export function getStaff(): StaffFile {
  // Bozuk dosya sessizce varsayılana dönmez; aksi hâlde ilk kayıtta gerçek verinin üzerine yazılırdı.
  if (!fs.existsSync(FILE)) return { rev: 0, data: defaultStaffData() };
  return JSON.parse(fs.readFileSync(FILE, 'utf-8')) as StaffFile;
}

function write(f: StaffFile): StaffFile {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${FILE}.tmp.${process.pid}.${Date.now()}`;
  fs.writeFileSync(tmp, JSON.stringify(f, null, 2), { encoding: 'utf-8', mode: 0o600 });
  fs.renameSync(tmp, FILE);
  return f;
}

export function saveStaff(input: unknown, rev: number, by: string): StaffFile {
  const cur = getStaff();
  if (cur.rev !== rev) throw new StaffConflictError('Kayıtlar başka bir oturumda değiştirilmiş.');
  return write({ rev: cur.rev + 1, updatedAt: new Date().toISOString(), updatedBy: by, data: cleanStaff(input) });
}

/** Program, sınıf, etkinlik ve tatilleri başlangıca döndürür; ücret, izin, mesai ve aylık kayıtları korur. */
export function resetProgram(rev: number, by: string): StaffFile {
  const cur = getStaff().data;
  const def = defaultStaffData();
  const teachers = def.teachers.map((t) => {
    const o = cur.teachers.find((x) => x.id === t.id);
    return o ? { ...t, brut: o.brut, soz: o.soz, giris: o.giris, dog: o.dog, izin: o.izin } : t;
  });
  // Sonradan eklenen öğretmenlerin kişisel kayıtları kaybolmasın
  teachers.push(...cur.teachers.filter((t) => !teachers.some((x) => x.id === t.id)));
  return saveStaff({ ...def, teachers, rates: cur.rates, monthly: cur.monthly, mlog: cur.mlog, mDays: cur.mDays, cmt: cur.cmt }, rev, by);
}

// ---------------------------------------------------------------- GİRDİ DOĞRULAMA
type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Raw) : {});
const arr = (v: unknown, max = 500): unknown[] => (Array.isArray(v) ? v.slice(0, max) : []);
const str = (v: unknown, max = 120) => (typeof v === 'string' ? v.slice(0, max) : '');
const numb = (v: unknown, def = 0, min = 0, max = 1e8) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def);
const isId = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(v) && v !== '__proto__' && v !== 'constructor';
const date = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');
const time = (v: unknown) => (typeof v === 'string' && /^\d{2}:\d{2}$/.test(v) ? v : '');
const MONTH = /^\d{4}-\d{2}$/;

export function cleanStaff(input: unknown): StaffData {
  const r = obj(input);
  const teachers: Teacher[] = arr(r.teachers, 200).map(obj).filter((t) => isId(t.id)).map((t) => ({
    id: t.id as string,
    name: str(t.name).trim() || 'Adsız',
    role: (['sinif', 'ing', 'brans'].includes(t.role as string) ? t.role : 'sinif') as TeacherRole,
    muaf: !!t.muaf,
    brans: str(t.brans),
    atolye: !!t.atolye,
    kars: numb(t.kars, 20, 0, 60),
    ingSaat: numb(t.ingSaat, 15, 0, 60),
    brut: numb(t.brut),
    soz: numb(t.soz, 45, 0, 45),
    giris: date(t.giris),
    dog: date(t.dog),
    izin: arr(t.izin).map(obj).filter((l) => date(l.a) && date(l.b) && (l.a as string) <= (l.b as string)).map((l): Leave => ({
      a: l.a as string, b: l.b as string, tur: LEAVE_KINDS.find((k) => k === l.tur) || 'Yıllık izin',
    })),
    yemekKart: !!t.yemekKart,
    gun: [0, 1, 2, 3, 4].map((i) => (arr(t.gun)[i] ? 1 : 0)),
  }));
  const tids = new Set(teachers.map((t) => t.id));

  const classes: SchoolClass[] = arr(r.classes, 50).map(obj).filter((c) => isId(c.id)).map((c) => ({
    id: c.id as string,
    name: str(c.name).trim() || 'Sınıf',
    end: numb(c.end, 18, 1, SLOTS),
    sinif: arr(c.sinif, 4).filter((t): t is string => tids.has(t as string)),
    ing: tids.has(c.ing as string) ? (c.ing as string) : '',
  }));
  const owner = (v: unknown) => (['SINIF', 'ING', 'BRANS3'].includes(v as string) || tids.has(v as string) ? (v as string) : '');
  const acts: Activity[] = arr(r.acts, 300).map(obj).filter((a) => isId(a.id)).map((a) => ({
    id: a.id as string,
    name: str(a.name).trim() || 'Etkinlik',
    kind: a.kind === 'rutin' ? 'rutin' : 'ders',
    color: /^#[0-9a-fA-F]{6}$/.test(str(a.color)) ? (a.color as string) : '#e9edf2',
    owner: owner(a.owner) || 'SINIF',
    by: Object.fromEntries(classes.map((c) => [c.id, owner(obj(a.by)[c.id])]).filter(([, v]) => v)),
  }));
  const aids = new Set(acts.map((a) => a.id));

  const prog: StaffData['prog'] = {};
  for (const c of classes) {
    const days = arr(obj(r.prog)[c.id]);
    prog[c.id] = [0, 1, 2, 3, 4].map((d) => Array.from({ length: SLOTS }, (_, s) => { const v = arr(days[d])[s]; return aids.has(v as string) ? (v as string) : null; }));
  }
  const ovr = Object.fromEntries(Object.entries(obj(r.ovr)).filter(([k, v]) => {
    const [c, d, s] = k.split('|');
    return prog[c]?.[Number(d)]?.[Number(s)] && tids.has(v as string);
  })) as Record<string, string>;
  const rest = Object.fromEntries(teachers.map((t) => [t.id, [0, 1, 2, 3, 4].map((d) => Math.round(numb(arr(obj(r.rest)[t.id])[d], -1, -1, SLOTS - 2)))]));

  const rates: RatePeriod[] = arr(r.rates, 60).map(obj).filter((p) => MONTH.test(str(p.from))).map((p) => ({
    from: p.from as string, asgB: numb(p.asgB), asgN: numb(p.asgN), isv: numb(p.isv, 0, 0, 100), ucret: numb(p.ucret), kats: numb(p.kats), gv: numb(p.gv, 0, 0, 100), dv: numb(p.dv, 0, 0, 1000), yemek: numb(p.yemek),
  })).sort((a, b) => (a.from < b.from ? -1 : 1));

  const monthly: Record<string, MonthData> = {};
  for (const [ym, v] of Object.entries(obj(r.monthly))) {
    if (!MONTH.test(ym)) continue;
    const m = obj(v);
    monthly[ym] = {
      ...(typeof m.hafta === 'number' ? { hafta: numb(m.hafta, 0, 0, 6) } : {}),
      ek: Object.fromEntries(Object.entries(obj(m.ek)).filter(([k]) => tids.has(k)).map(([k, e]) => [k, { il: numb(obj(e).il, 0, 0, 300), ex: numb(obj(e).ex, 0, 0, 300), eksik: numb(obj(e).eksik, 0, 0, 31) }])),
    };
  }
  const mlog: OvertimeLog[] = arr(r.mlog, 20000).map(obj).filter((l) => isId(l.p) && date(l.w)).map((l) => ({
    p: l.p as string, name: str(l.name), w: l.w as string, tot: numb(l.tot), fsc: numb(l.fsc), fc: numb(l.fc), ub: numb(l.ub), ucr: numb(l.ucr),
  }));
  const mDays: Record<string, DayTimes[]> = {};
  for (const [k, v] of Object.entries(obj(r.mDays))) {
    const [t, w] = k.split('|');
    if (!tids.has(t) || !date(w)) continue;
    const days = arr(v, 7).map(obj);
    mDays[k] = Array.from({ length: 7 }, (_, i) => ({ g: time(days[i]?.g), c: time(days[i]?.c), m: /^\d{1,3}$/.test(str(days[i]?.m)) ? (days[i].m as string) : '' }));
  }
  if (!teachers.length || !classes.length || !acts.length || !rates.length) throw new Error('Eksik veri: öğretmen, sınıf, etkinlik ve ücret dönemi boş olamaz.');
  return { teachers, classes, acts, prog, ovr, rest, hol: str(r.hol, 20000), rates, monthly, mlog, mDays, cmt: !!r.cmt };
}
