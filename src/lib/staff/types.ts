/** Ders programı ve personel hesapları – ortak tipler (sunucu + tarayıcı). Kişi adı veya veri içermez. */
export type TeacherRole = 'sinif' | 'ing' | 'brans';
export type LeaveKind = 'Yıllık izin' | 'Mazeret izni' | 'Ücretsiz izin' | 'Rapor';
export const LEAVE_KINDS: LeaveKind[] = ['Yıllık izin', 'Mazeret izni', 'Ücretsiz izin', 'Rapor'];

export interface Leave { a: string; b: string; tur: LeaveKind }

export interface Teacher {
  id: string;
  name: string;
  role: TeacherRole;
  /** Ek ders hesaplanmaz */
  muaf: boolean;
  brans: string;
  /** Branş atölyesine birlikte girer */
  atolye: boolean;
  /** Maaş karşılığı haftalık ders saati */
  kars: number;
  /** İngilizce öğretmeninde esas alınan haftalık saat */
  ingSaat: number;
  brut: number;
  /** Sözleşmedeki haftalık çalışma saati */
  soz: number;
  giris: string;
  dog: string;
  izin: Leave[];
  yemekKart: boolean;
  /** Okula geldiği günler (Pzt–Cuma, 1/0) */
  gun: number[];
}

export interface SchoolClass { id: string; name: string; /** Son blok (17:00 = 18, 17:30 = 19) */ end: number; sinif: string[]; ing: string }

export interface Activity {
  id: string;
  name: string;
  kind: 'rutin' | 'ders';
  color: string;
  /** SINIF | ING | BRANS3 | öğretmen kimliği */
  owner: string;
  /** Sınıfa özel yürüten */
  by: Record<string, string>;
}

/** Yılda iki kez değişen resmî rakamlar; bir ay, başlangıcı kendisinden önceki en yeni dönemi kullanır. */
export interface RatePeriod {
  from: string; // YYYY-AA
  asgB: number;
  asgN: number;
  isv: number;
  ucret: number;
  kats: number;
  gv: number;
  dv: number;
  yemek: number;
}

export interface MonthAdjust { il?: number; ex?: number; eksik?: number }
export interface MonthData { hafta?: number; ek: Record<string, MonthAdjust> }

export interface DayTimes { g: string; c: string; m: string }
export interface OvertimeLog { p: string; name: string; w: string; tot: number; fsc: number; fc: number; ub: number; ucr: number }

export interface StaffData {
  teachers: Teacher[];
  classes: SchoolClass[];
  acts: Activity[];
  prog: Record<string, (string | null)[][]>;
  /** "sınıf|gün|blok" -> dersi yerine yürüten öğretmen */
  ovr: Record<string, string>;
  /** öğretmen -> gün başına dinlenmenin başladığı blok (-1: yok) */
  rest: Record<string, number[]>;
  hol: string;
  rates: RatePeriod[];
  monthly: Record<string, MonthData>;
  mlog: OvertimeLog[];
  /** "öğretmen|hafta başı" -> 7 günün giriş/çıkışı */
  mDays: Record<string, DayTimes[]>;
  /** Cumartesi izin hesabında iş günü sayılsın */
  cmt: boolean;
}
