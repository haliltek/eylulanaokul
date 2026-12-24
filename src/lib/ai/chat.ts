/** Yönetici sohbet asistanı: kullanıcı başına sohbet geçmişi ve araç döngüsü. */
import { runAgent } from './agent';
import { toolsFor, type ToolCtx } from './tools';
import { getSettings, readJson, writeJson } from './store';
import type { Session } from '../adminAuth';
import { MODULES } from '../perms';

export interface ChatMsg { role: 'user' | 'assistant'; text: string; at: string; steps?: { tool: string; ok: boolean; note: string }[] }

const FILE = 'ai-chats.json';
const key = (u: string) => u.toLocaleLowerCase('tr');

export function getChat(user: string): ChatMsg[] {
  return readJson<Record<string, ChatMsg[]>>(FILE, {})[key(user)] || [];
}
export function clearChat(user: string) {
  const all = readJson<Record<string, ChatMsg[]>>(FILE, {});
  delete all[key(user)];
  writeJson(FILE, all);
}

export async function chat(session: Session, message: string): Promise<{ reply: ChatMsg; history: ChatMsg[] }> {
  const settings = getSettings();
  const all = readJson<Record<string, ChatMsg[]>>(FILE, {});
  const history = all[key(session.username)] || [];
  const ctx: ToolCtx = { mode: 'chat', who: session.username, perms: session.perms, settings };
  const tools = toolsFor(ctx);

  const mods = MODULES.filter((m) => session.perms[m.key]).map((m) => `${m.label} (${session.perms[m.key] === 'edit' ? 'düzenleme' : 'görüntüleme'})`).join(', ');
  const now = new Date().toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', dateStyle: 'full', timeStyle: 'short' });
  const system = [
    `Sen Eylül Çocuk Akademisi (Kars) web sitesinin yönetim panelindeki yapay zekâ asistanısın. Konuştuğun kişi: ${session.name} (${session.roleName}). Türkçe, kısa, net ve profesyonel konuş.`,
    settings.extraInstructions,
    `Kullanıcının panel yetkileri: ${mods || 'yok'}. Yalnızca sana verilen araçlarla çalış; bir iş için aracın yoksa yetkisinin olmadığını söyle, uydurma.`,
    'Otomasyon kurarken: ne zaman çalışacağını, neye bakacağını (kaynaklar) ve neler yapabileceğini (eylemler) açıkça belirle; eksik bilgi varsa önce 1-2 kısa soru sor. Riskli eylemleri (doğrudan yayınlama, canlı metin değiştirme) yalnızca kullanıcı açıkça isterse ver; blog otomasyonlarında varsayılan olarak taslak oluştur. Oluşturduktan sonra özetle: ad, zamanlama, kaynaklar, eylemler.',
    'Kod değişikliği istenirse: görsel/stil/küçük davranış değişiklikleri için propose_site_code (CSS/JS), kaynak kod gerektiren işler için önce read_repo_file ile ilgili dosyaların güncel içeriğini oku, sonra propose_source_patch ile tam dosya içeriklerini öner (ayrı GitHub dalına yazılır, ana dal ve canlı site değişmez; yayın için kullanıcının Deploy onayı gerekir). Bunlar uygulanmaz, onay bekler; bunu kullanıcıya açıkça söyle. Kod önerirken güvenli, küçük ve geri alınabilir ol; dış kaynaktan script yükleme, form/ödeme alanlarına müdahale veya veri toplama kodu yazma.',
    'Silme gibi geri alınamaz işlemlerden önce kullanıcıdan onay iste. API anahtarını, şifreleri ve kişisel verileri asla açığa çıkarma.',
    `Şu an: ${now} (Türkiye saati).`,
  ].join('\n\n');

  // Önceki turlardan yalnızca metinler gönderilir (son 24 mesaj)
  const msgs = history.slice(-24).map((m) => ({ role: m.role, content: m.text }));
  msgs.push({ role: 'user', content: message });

  const r = await runAgent({ system, messages: msgs as any, tools, ctx, maxSteps: settings.maxToolSteps });
  const reply: ChatMsg = { role: 'assistant', text: r.text || '(Yanıt üretilemedi)', at: new Date().toISOString(), steps: r.steps };
  const next = [...history, { role: 'user' as const, text: message, at: new Date().toISOString() }, reply].slice(-100);
  all[key(session.username)] = next;
  writeJson(FILE, all);
  return { reply, history: next };
}
