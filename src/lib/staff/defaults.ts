/**
 * Okulun başlangıç programı ve kadrosu. YALNIZ SUNUCUDA kullanılır: kişi adı içerdiği için
 * istemci bileşenlerinden içe aktarılmamalıdır (aksi hâlde herkese açık JS dosyalarına girer).
 */
import type { Activity, SchoolClass, StaffData, Teacher, TeacherRole } from './types';

const HOLIDAYS = `2026-01-01 Yılbaşı
2026-03-19 0.5 Ramazan Bayramı arifesi
2026-03-20 Ramazan Bayramı
2026-03-21 Ramazan Bayramı
2026-03-22 Ramazan Bayramı
2026-04-23 Ulusal Egemenlik ve Çocuk Bayramı
2026-05-01 Emek ve Dayanışma Günü
2026-05-19 Gençlik ve Spor Bayramı
2026-05-26 0.5 Kurban Bayramı arifesi
2026-05-27 Kurban Bayramı
2026-05-28 Kurban Bayramı
2026-05-29 Kurban Bayramı
2026-05-30 Kurban Bayramı
2026-07-15 Demokrasi ve Millî Birlik Günü
2026-08-30 Zafer Bayramı
2026-10-28 0.5 Cumhuriyet Bayramı arifesi
2026-10-29 Cumhuriyet Bayramı
2027-01-01 Yılbaşı
2027-03-08 0.5 Ramazan Bayramı arifesi
2027-03-09 Ramazan Bayramı
2027-03-10 Ramazan Bayramı
2027-03-11 Ramazan Bayramı
2027-04-23 Ulusal Egemenlik ve Çocuk Bayramı
2027-05-01 Emek ve Dayanışma Günü
2027-05-15 0.5 Kurban Bayramı arifesi
2027-05-16 Kurban Bayramı
2027-05-17 Kurban Bayramı
2027-05-18 Kurban Bayramı
2027-05-19 Kurban Bayramı / Gençlik ve Spor Bayramı
2027-07-15 Demokrasi ve Millî Birlik Günü
2027-08-30 Zafer Bayramı
2027-10-28 0.5 Cumhuriyet Bayramı arifesi
2027-10-29 Cumhuriyet Bayramı`;

const TEACHERS: [string, string, TeacherRole, boolean, string, number[]][] = [
  ['semanur', 'Semanur Saçu', 'sinif', true, '', [1, 1, 1, 1, 1]],
  ['nazar', 'Nazar Bulut', 'sinif', true, '', [1, 1, 1, 1, 1]],
  ['cansu', 'Cansu Çiçek', 'sinif', false, '', [1, 1, 1, 1, 1]],
  ['aysenur', 'Ayşenur Mutluer', 'ing', false, '', [1, 1, 1, 1, 1]],
  ['tore', 'Töre Kurter', 'sinif', false, '', [1, 1, 1, 1, 1]],
  ['ceren', 'Ceren Uzlu', 'ing', false, '', [1, 1, 1, 1, 1]],
  ['funda', 'Funda Alpaslan', 'sinif', false, '', [1, 1, 1, 1, 1]],
  ['asli', 'Aslı Çalışkan', 'ing', false, '', [1, 1, 1, 1, 1]],
  ['yaren', 'Yaren Deniz', 'brans', false, 'Müzik', [0, 1, 1, 0, 0]],
  ['oznur', 'Öznur Günce', 'brans', false, 'Beden eğitimi', [1, 1, 0, 0, 0]],
  ['eylul', 'Eylül Yılmaz', 'brans', false, 'Resim', [1, 1, 0, 0, 0]],
];

const CLASSES: SchoolClass[] = [
  { id: 'c2', name: '2 Yaş', end: 19, sinif: ['semanur', 'nazar'], ing: '' },
  { id: 'c3', name: '3 Yaş', end: 19, sinif: ['cansu'], ing: 'aysenur' },
  { id: 'c4', name: '4 Yaş', end: 18, sinif: ['tore'], ing: 'ceren' },
  { id: 'c5', name: '5 Yaş', end: 18, sinif: ['funda'], ing: 'asli' },
];

const CLASS_4_5 = { c4: 'tore', c5: 'tore' };
const ACTS: [string, string, Activity['kind'], string, string?, Record<string, string>?][] = [
  ['gelis', 'Okula geliş ve ön hazırlık', 'rutin', '#d7c4ee'],
  ['kahv', 'Sabah kahvaltısı', 'rutin', '#f2dca6'],
  ['yemek', 'Öğle yemeği – özbakım', 'rutin', '#f2dca6'],
  ['uykuh', 'Uyku hazırlığı', 'rutin', '#e2ecc0'],
  ['uyku', 'Uyku saati', 'rutin', '#cbd8bd'],
  ['ikindi', 'İkindi kahvaltısı', 'rutin', '#f6eaa8'],
  ['donus', 'Eve dönüş hazırlığı', 'rutin', '#d7c4ee'],
  ['serbest', 'Serbest oyun', 'ders', '#e9edf2'],
  ['ing', 'İngilizce', 'ders', '#e3c8f2', 'ING'],
  ['muzik', 'Müzik', 'ders', '#e6b8a8', 'yaren'],
  ['beden', 'Beden eğitimi', 'ders', '#c8d8ee', 'oznur'],
  ['resim', 'Resim', 'ders', '#c9cfc4', 'eylul'],
  ['atolye', 'Branş atölyesi (piyano/resim/jimnastik)', 'ders', '#e9c79a', 'BRANS3'],
  ['drama', 'Drama', 'ders', '#dccfb2', 'SINIF', CLASS_4_5],
  ['satranc', 'Satranç', 'ders', '#bfe8a8', 'SINIF', CLASS_4_5],
  ['fen', 'Fen – doğa – deney', 'ders', '#b5e3a0', 'SINIF', CLASS_4_5],
  ['kodlama', 'Kodlama', 'ders', '#a8dca0', 'SINIF', CLASS_4_5],
  ['dans', 'Dans (halk oyunları)', 'ders', '#e3c29a', 'SINIF', CLASS_4_5],
  ['ilkokul', 'İlkokula hazırlık', 'ders', '#b8e6b0'],
  ['okuma', 'Okuma-yazmaya hazırlık', 'ders', '#f3e3c0'],
  ['dilil', 'Dil ve iletişim etkinliği', 'ders', '#f3e3c0'],
  ['erkenmat', 'Erken matematik', 'ders', '#f0e6cf'],
  ['turkce', 'Türkçe dil etkinliği', 'ders', '#f3e3c0'],
  ['dilgel', 'Dil gelişimi', 'ders', '#f3e3c0'],
  ['cizgi', 'Çizgi çalışması', 'ders', '#eef0f3'],
  ['sanat', 'Sanat etkinliği', 'ders', '#f3d5d0'],
  ['hamur', 'Oyun hamuru saati', 'ders', '#f6d8e6'],
  ['kesme', 'Kesme-yapıştırma etkinliği', 'ders', '#f6d8e6'],
  ['mandala', 'Mandala', 'ders', '#f6d8e6'],
  ['kavram', 'Kavramlarla düşünme becerisi', 'ders', '#d4e7f2'],
  ['renk', 'Renk – şekil – sayı', 'ders', '#d4e7f2'],
  ['scamper', 'Scamper çalışması', 'ders', '#d4e7f2'],
  ['degerler', 'Değerler eğitimi', 'ders', '#e2ddf2'],
  ['hikaye', 'Hikâye saati', 'ders', '#e7e0cf'],
  ['kukla', 'Kukla saati', 'ders', '#e7e0cf'],
  ['psiko', 'Psikomotor etkinliği', 'ders', '#cfe3ea'],
  ['denge', 'Denge oyunları', 'ders', '#cfe3ea'],
  ['koord', 'Koordinasyon etkinliği', 'ders', '#cfe3ea'],
  ['kuralli', 'Kurallı oyun', 'ders', '#cfe3ea'],
  ['oyun', 'Oyun', 'ders', '#e9edf2'],
  ['animasyon', 'Animasyon saati', 'ders', '#dde1e6'],
  ['belgesel', 'Belgesel saati', 'ders', '#dde1e6'],
  ['sinema', 'Sinema saati', 'ders', '#dde1e6'],
];

/** 2 ve 3 yaş günü (uyku saatli, 17:30 çıkış) */
const young = (a: string[], b: string[]): (string | null)[] => ['gelis', 'kahv', 'kahv', ...a, 'yemek', 'yemek', 'uykuh', 'uyku', 'uyku', 'uyku', 'uyku', 'ikindi', ...b, 'donus'];
/** 4 ve 5 yaş günü (17:00 çıkış) */
const older = (a: string[], b: string[], c: string[]): (string | null)[] => ['gelis', 'kahv', 'kahv', ...a, 'yemek', 'yemek', ...b, 'ikindi', ...c, 'donus', null];

export function defaultStaffData(): StaffData {
  const teachers: Teacher[] = TEACHERS.map(([id, name, role, muaf, brans, gun]) => ({
    id, name, role, muaf, brans, atolye: role === 'brans', kars: 20, ingSaat: 15, brut: 0, soz: 45, giris: '', dog: '', izin: [], yemekKart: role !== 'brans', gun: [...gun],
  }));
  const acts: Activity[] = ACTS.map(([id, name, kind, color, owner, by]) => ({ id, name, kind, color, owner: owner || 'SINIF', by: { ...by } }));
  const prog: StaffData['prog'] = {
    c2: [
    young(['serbest', 'beden', 'ing', 'cizgi'], ['kavram', 'hikaye', 'ing']),
    young(['serbest', 'kesme', 'ing', 'renk'], ['beden', 'muzik', 'ing']),
    young(['serbest', 'muzik', 'ing', 'muzik'], ['cizgi', 'kukla', 'ing']),
    young(['serbest', 'kavram', 'ing', 'renk'], ['dilgel', 'hikaye', 'ing']),
    young(['serbest', 'psiko', 'ing', 'hamur'], ['renk', 'degerler', 'ing'])],
    c3: [
    young(['serbest', 'ing', 'beden', 'beden'], ['ing', 'ing', 'degerler']),
    young(['serbest', 'atolye', 'atolye', 'atolye'], ['ing', 'ing', 'ing']),
    young(['serbest', 'dans', 'ing', 'ing'], ['muzik', 'muzik', 'ing']),
    young(['serbest', 'ing', 'dilil', 'dilil'], ['fen', 'ing', 'hikaye']),
    young(['serbest', 'ing', 'sanat', 'sanat'], ['scamper', 'ing', 'satranc'])],
    c4: [
    older(['serbest', 'fen', 'ing', 'ing', 'mandala'], ['beden', 'beden', 'resim', 'resim'], ['denge', 'animasyon']),
    older(['serbest', 'ing', 'ing', 'satranc', 'satranc'], ['atolye', 'atolye', 'atolye', 'ing'], ['degerler', 'hamur']),
    older(['serbest', 'ing', 'okuma', 'okuma', 'scamper'], ['muzik', 'muzik', 'ing', 'ing'], ['koord', 'animasyon']),
    older(['serbest', 'erkenmat', 'erkenmat', 'ing', 'hikaye'], ['ing', 'ing', 'turkce', 'kodlama'], ['kodlama', 'animasyon']),
    older(['serbest', 'sanat', 'sanat', 'ing', 'drama'], ['ing', 'ing', 'cizgi', 'cizgi'], ['hikaye', 'hamur'])],
    c5: [
    older(['serbest', 'cizgi', 'ing', 'drama', 'drama'], ['ing', 'ing', 'beden', 'beden'], ['okuma', 'belgesel']),
    older(['serbest', 'okuma', 'okuma', 'erkenmat', 'ing'], ['atolye', 'atolye', 'atolye', 'atolye'], ['denge', 'animasyon']),
    older(['denge', 'dans', 'cizgi', 'degerler', 'ing'], ['ing', 'ing', 'muzik', 'fen'], ['koord', 'cizgi']),
    older(['okuma', 'okuma', 'ing', 'satranc', 'satranc'], ['ing', 'ing', 'erkenmat', 'oyun'], ['kuralli', 'sinema']),
    older(['serbest', 'okuma', 'okuma', 'ing', 'ing'], ['ilkokul', 'ilkokul', 'ilkokul', 'ilkokul'], ['serbest', 'animasyon'])]};
  return {
    teachers,
    classes: CLASSES.map((c) => ({ ...c, sinif: [...c.sinif] })),
    acts,
    prog,
    ovr: {'c4|0|7': 'ceren', 'c4|3|7': 'ceren'},
    rest: {
      semanur: [10,10,10,10,10],
      nazar: [12,12,12,12,12],
      cansu: [10,10,10,10,10],
      aysenur: [12,12,12,12,12],
      tore: [10,4,10,10,10],
      ceren: [12,10,5,4,4],
      funda: [10,10,10,10,6],
      asli: [12,4,15,3,10],
      yaren: [-1,8,8,-1,-1],
      oznur: [8,8,-1,-1,-1],
      eylul: [8,8,-1,-1,-1],
    },
    hol: HOLIDAYS,
    // Temmuz–Aralık 2026 resmî rakamları. Yeni dönem panelden "Yeni dönem başlat" ile eklenir.
    rates: [{ from: '2026-07', asgB: 33030, asgN: 28075.5, isv: 19.75, ucret: 220.57, kats: 1.575512, gv: 15, dv: 7.59, yemek: 330 }],
    monthly: {},
    mlog: [],
    mDays: {},
    cmt: true,
  };
}
