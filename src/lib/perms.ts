/**
 * Yönetim paneli modülleri ve yetki seviyeleri (Edge + Node uyumlu, bağımlılıksız).
 * Her rol, her modül için bir seviye taşır: none (menüde görünmez), view (yalnız okur), edit (okur + değiştirir).
 */
export type Level = 'none' | 'view' | 'edit';

export const MODULES = [
  { key: 'cms', label: 'Sayfa Editörü', hint: 'Site sayfalarının metin ve görselleri' },
  { key: 'blog', label: 'Blog Yazıları', hint: 'Blog yazılarını oluşturma, yayınlama, silme' },
  { key: 'meals', label: 'Haftalık Yemek Menüsü', hint: 'Yemek listesi' },
  { key: 'media', label: 'Medya Kütüphanesi', hint: 'Görsel, video ve dosya yükleme' },
  { key: 'messages', label: 'Gelen Mesajlar & Başvurular', hint: 'Veli formları, iş başvuruları (kişisel veri içerir)' },
  { key: 'staff', label: 'Ders Programı & Personel', hint: 'Ders programı, ücret, mesai ve izin hesapları (kişisel veri içerir)' },
  { key: 'seo', label: 'SEO & Analitik', hint: 'SEO ayarları, sıralama takibi, sosyal medya planı' },
  { key: 'settings', label: 'Site & İletişim Ayarları', hint: 'Telefon, adres, sosyal medya bağlantıları' },
  { key: 'users', label: 'Kullanıcılar & Roller', hint: 'Kullanıcı ve yetki yönetimi' },
  { key: 'ai', label: 'AI Otomasyon', hint: 'Asistan sohbeti ve otomasyonlar (araçlar kullanıcının kendi yetkileriyle çalışır)' },
  { key: 'ai_settings', label: 'AI Ayarları', hint: 'Claude API anahtarı, model ve limitler' },
  { key: 'ai_code', label: 'AI Kod Onayı', hint: 'AI’nın hazırladığı site kodu önerilerini onaylama / geri alma' },
] as const;

export type ModuleKey = (typeof MODULES)[number]['key'];
export type PermMap = Partial<Record<ModuleKey, Level>>;

export const MODULE_KEYS: ModuleKey[] = MODULES.map((m) => m.key);

const RANK: Record<Level, number> = { none: 0, view: 1, edit: 2 };

export function levelOf(perms: PermMap, mod: ModuleKey): Level {
  return perms[mod] || 'none';
}

export function can(perms: PermMap, mod: ModuleKey, need: Level = 'view'): boolean {
  return RANK[levelOf(perms, mod)] >= RANK[need];
}

/** Çerez içinde taşınan kısa biçim: "cms:e,blog:v" */
export function packPerms(perms: PermMap): string {
  return MODULE_KEYS.filter((k) => perms[k] && perms[k] !== 'none')
    .map((k) => `${k}:${perms[k] === 'edit' ? 'e' : 'v'}`)
    .join(',');
}

export function unpackPerms(s: string | undefined | null): PermMap {
  const out: PermMap = {};
  for (const part of (s || '').split(',')) {
    const [k, v] = part.split(':');
    if ((MODULE_KEYS as string[]).includes(k)) out[k as ModuleKey] = v === 'e' ? 'edit' : v === 'v' ? 'view' : 'none';
  }
  return out;
}

export function allEdit(): PermMap {
  return Object.fromEntries(MODULE_KEYS.map((k) => [k, 'edit'])) as PermMap;
}

/** API yolundan ilgili modülü bulur (yetki denetimi middleware'de bu eşlemeyle yapılır). */
export function moduleForApi(pathname: string): ModuleKey | null {
  const map: [string, ModuleKey][] = [
    ['/api/cms', 'cms'],
    ['/api/blog', 'blog'],
    ['/api/meals', 'meals'],
    ['/api/media', 'media'],
    ['/api/crm', 'messages'],
    ['/api/hr', 'messages'],
    ['/api/staff', 'staff'],
    ['/api/settings', 'settings'],
    ['/api/seo', 'seo'],
    ['/api/social', 'seo'],
    ['/api/users', 'users'],
    ['/api/ai/settings', 'ai_settings'],
    ['/api/ai/code', 'ai_code'],
    ['/api/ai', 'ai'],
  ];
  for (const [prefix, mod] of map) if (pathname === prefix || pathname.startsWith(prefix + '/')) return mod;
  return null;
}

export interface RoleDef {
  id: string;
  name: string;
  description: string;
  /** Sistem rolü: silinemez; "owner" ayrıca düzenlenemez. */
  system?: boolean;
  perms: PermMap;
}

export const DEFAULT_ROLES: RoleDef[] = [
  { id: 'owner', name: 'Süper Yönetici', description: 'Tüm modüllere tam erişim', system: true, perms: allEdit() },
  {
    id: 'editor', name: 'İçerik Editörü', description: 'Sayfa, blog, yemek ve medya yönetimi', system: true,
    perms: { cms: 'edit', blog: 'edit', meals: 'edit', media: 'edit', seo: 'view', ai: 'edit' },
  },
  {
    id: 'registrar', name: 'Kayıt & İletişim', description: 'Veli mesajları ve iş başvuruları', system: true,
    perms: { messages: 'edit', media: 'view', blog: 'view' },
  },
  {
    id: 'marketing', name: 'Pazarlama / SEO', description: 'SEO, blog ve sosyal medya', system: true,
    perms: { seo: 'edit', blog: 'edit', media: 'edit', cms: 'view', ai: 'edit' },
  },
  {
    id: 'viewer', name: 'Salt Okunur', description: 'Yalnızca görüntüleme', system: true,
    perms: { cms: 'view', blog: 'view', meals: 'view', media: 'view', messages: 'view', seo: 'view', settings: 'view', ai: 'view' },
  },
];
