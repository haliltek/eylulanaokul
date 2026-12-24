/**
 * Kaynak kod geliştirme akışı: GitHub'da ayrı dal + yayın aracısı (sunucuda çalışan küçük servis).
 * AI hiçbir zaman doğrudan ana dala yazmaz ve kendi başına deploy etmez; her adımı yetkili kullanıcı başlatır.
 */
import { getGithubToken, getSettings } from './store';
import { getProposal, setProposal, type Proposal } from './codeStore';

/** AI'nın değiştiremeyeceği yollar: dağıtım altyapısı, gizli bilgiler, kimlik doğrulama ve AI'nın kendi güvenlik kodu. */
const BLOCKED = [
  /^\.env/i, /^\.git\//, /^\.github\//, /^data\//, /^uploads\//, /^node_modules\//, /^bin\//, /^scripts\//,
  /^Dockerfile$/i, /^docker-compose.*\.ya?ml$/i, /^nginx\.conf$/i,
  /^src\/middleware\.ts$/, /^src\/lib\/(adminAuth|userStore|requireAdmin|perms)\.ts$/, /^src\/lib\/ai\//, /^src\/app\/api\/(ai|users|admin)\//,
];
export function checkPath(path: string): string | null {
  const p = path.replace(/\\/g, '/').replace(/^\.\//, '');
  if (!p || p.startsWith('/') || p.includes('..') || p.length > 200) return 'Geçersiz dosya yolu.';
  if (BLOCKED.some((r) => r.test(p))) return `“${p}” güvenlik nedeniyle AI tarafından değiştirilemez (dağıtım, kimlik doğrulama, gizli bilgi ve AI güvenlik dosyaları).`;
  return null;
}

function cfg() {
  const s = getSettings();
  const token = getGithubToken();
  if (!s.githubRepo || !token) throw new Error('GitHub deposu ve anahtarı tanımlı değil. AI Ayarları > Kod geliştirme bölümünden ekleyin.');
  return { repo: s.githubRepo, base: s.githubBranch || 'main', token };
}
export const githubReady = () => { const s = getSettings(); return !!(s.githubRepo && getGithubToken()); };

async function gh(path: string, init: RequestInit = {}, okCodes: number[] = []): Promise<{ status: number; json: any }> {
  const { token } = cfg();
  const res = await fetch(`https://api.github.com${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'content-type': 'application/json', 'user-agent': 'eylul-ai-panel', ...(init.headers || {}) },
    signal: AbortSignal.timeout(30_000),
  });
  const json: any = res.status === 204 ? {} : await res.json().catch(() => ({}));
  if (!res.ok && !okCodes.includes(res.status)) {
    if (res.status === 401) throw new Error('GitHub anahtarı geçersiz.');
    if (res.status === 403 || res.status === 404) throw new Error(`GitHub erişimi reddedildi veya depo bulunamadı (${res.status}). Anahtarın bu depoda “Contents: Read and write” yetkisi olmalı.`);
    throw new Error(`GitHub hatası (${res.status}): ${json?.message || ''}`);
  }
  return { status: res.status, json };
}

const enc = (p: string) => p.split('/').map(encodeURIComponent).join('/');
const b64 = (s: string) => Buffer.from(s, 'utf8').toString('base64');

export async function testGithub(): Promise<string> {
  const { repo, base } = cfg();
  const r = await gh(`/repos/${repo}/branches/${encodeURIComponent(base)}`);
  return `${repo} · ${base} dalı bulundu (son commit ${String(r.json?.commit?.sha || '').slice(0, 7)}).`;
}

/** AI'nın mevcut kodu okuyabilmesi için */
export async function readRepoFile(path: string, offset = 0): Promise<{ path: string; content: string; offset: number; nextOffset: number | null; totalChars: number } | { path: string; entries: string[] }> {
  const { repo, base } = cfg();
  if (/^\.env/i.test(path) || path.includes('..')) throw new Error('Bu dosya okunamaz.');
  const r = await gh(`/repos/${repo}/contents/${enc(path.replace(/^\/+/, ''))}?ref=${encodeURIComponent(base)}`);
  if (Array.isArray(r.json)) return { path, entries: r.json.map((e: any) => `${e.type === 'dir' ? '[klasör] ' : ''}${e.path}`) };
  const text = Buffer.from(r.json.content || '', 'base64').toString('utf8');
  const o = Math.max(0, Math.floor(offset) || 0);
  const end = Math.min(text.length, o + 10_000);
  return { path, content: text.slice(o, end), offset: o, nextOffset: end < text.length ? end : null, totalChars: text.length };
}

function lineStats(oldT: string, newT: string) {
  const m = new Map<string, number>();
  for (const l of oldT.split('\n')) m.set(l, (m.get(l) || 0) + 1);
  let added = 0;
  for (const l of newT.split('\n')) { const n = m.get(l) || 0; if (n > 0) m.set(l, n - 1); else added++; }
  let removed = 0;
  for (const v of m.values()) removed += v;
  return { added, removed };
}

const ascii = (t: string) => t.toLowerCase().replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 36) || 'degisiklik';

/** Öneriyi GitHub'da yeni bir dala yazar (ana dal değişmez) ve değişiklik özetini çıkarır. */
export async function pushProposal(id: string): Promise<Proposal> {
  const p = getProposal(id);
  if (p.kind !== 'source_patch' || !p.files?.length) throw new Error('Bu öneri kaynak kod paketi değil.');
  if (!['pending', 'exported', 'failed', 'rolledback'].includes(p.status)) throw new Error('Bu öneri bu aşamada dala gönderilemez.');
  for (const f of p.files) { const e = checkPath(f.path); if (e) throw new Error(e); }
  const { repo, base } = cfg();

  // 1) Önce tüm dosyaların yeni içeriğini hesapla; bir bul-değiştir uyuşmazsa dal hiç oluşturulmaz
  const plan: { path: string; newText: string; sha?: string; kind: 'yeni' | 'değişti'; added: number; removed: number; note?: string }[] = [];
  for (const f of p.files) {
    const path = f.path.replace(/^\.\//, '');
    const cur = await gh(`/repos/${repo}/contents/${enc(path)}?ref=${encodeURIComponent(base)}`, {}, [404]);
    const exists = cur.status === 200 && !Array.isArray(cur.json);
    const oldText = exists ? Buffer.from(cur.json.content || '', 'base64').toString('utf8') : '';
    let newText: string;
    if (typeof f.content === 'string') newText = f.content;
    else {
      if (!exists) throw new Error(`“${path}” depoda yok; bul-değiştir yalnızca var olan dosyada kullanılabilir.`);
      newText = oldText;
      for (const e of f.edits || []) {
        const n = e.find ? newText.split(e.find).length - 1 : 0;
        if (n !== 1) throw new Error(`“${path}” içinde aranan metin ${n === 0 ? 'bulunamadı' : 'birden fazla yerde var'}; hiçbir şey yazılmadı. Asistandan dosyayı yeniden okuyup öneriyi güncellemesini isteyin. Aranan: “${e.find.slice(0, 60)}…”`);
        newText = newText.replace(e.find, () => e.replace);
      }
    }
    const st = exists ? lineStats(oldText, newText) : { added: newText.split('\n').length, removed: 0 };
    plan.push({ path, newText, sha: exists ? cur.json.sha : undefined, kind: exists ? 'değişti' : 'yeni', ...st, note: f.note });
  }

  // 2) Dal oluştur ve dosyaları yaz
  const baseRef = await gh(`/repos/${repo}/git/ref/heads/${encodeURIComponent(base)}`);
  const baseSha = baseRef.json?.object?.sha;
  if (!baseSha) throw new Error(`“${base}” dalı bulunamadı.`);
  const d = new Date();
  const stamp = `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}-${String(d.getUTCHours()).padStart(2, '0')}${String(d.getUTCMinutes()).padStart(2, '0')}`;
  const branch = `ai/${stamp}-${ascii(p.title)}`;
  await gh(`/repos/${repo}/git/refs`, { method: 'POST', body: JSON.stringify({ ref: `refs/heads/${branch}`, sha: baseSha }) });
  for (const f of plan) {
    await gh(`/repos/${repo}/contents/${enc(f.path)}`, {
      method: 'PUT',
      body: JSON.stringify({ message: `AI: ${p.title}${f.note ? ` — ${f.note}` : ''}`.slice(0, 200), content: b64(f.newText), branch, ...(f.sha ? { sha: f.sha } : {}) }),
    });
  }
  const summary = plan.map(({ path, kind, added, removed, note }) => ({ path, kind, added, removed, note }));
  return setProposal(id, { status: 'branch', branch, branchUrl: `https://github.com/${repo}/compare/${base}...${branch}`, summary, pushedAt: new Date().toISOString() });
}

// ------------------------------------------------------------- YAYIN AracISI (sunucuda çalışır)
function agent() {
  const url = (process.env.DEPLOY_AGENT_URL || 'http://host.docker.internal:8790').replace(/\/+$/, '');
  const token = process.env.DEPLOY_AGENT_TOKEN || '';
  return { url, token };
}
async function callAgent(path: string, body?: unknown): Promise<any> {
  const { url, token } = agent();
  if (!token) throw new Error('Yayın aracısı kurulu değil (DEPLOY_AGENT_TOKEN yok). Sunucuda bin/install-deploy-agent.sh çalıştırılmalı.');
  let res: Response;
  try {
    res = await fetch(`${url}${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { Authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(8_000),
    });
  } catch {
    // Yayın sırasında site yeniden başlarken bağlantı kısa süre kopabilir
    throw new Error('Yayın aracısına ulaşılamadı. Kurulu ve çalışıyor mu? (sunucuda: systemctl status anaokulu-agent)');
  }
  const json: any = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.error || `Yayın aracısı hatası (${res.status})`);
  return json;
}

export const agentStatus = () => callAgent('/status');

export async function startDeploy(id: string): Promise<Proposal> {
  const p = getProposal(id);
  if (!p.branch || !['branch', 'failed', 'rolledback'].includes(p.status)) throw new Error('Önce öneriyi GitHub dalına gönderin.');
  const st = await callAgent('/status');
  if (st.running) throw new Error('Başka bir yayın şu an çalışıyor.');
  await callAgent('/deploy', { ref: p.branch });
  return setProposal(id, { status: 'deploying', deployLog: undefined, merged: undefined, mergeNote: undefined });
}

/** Yayın bitmişse sonucu işler: başarılıysa dalı ana dala birleştirir. */
export async function pollDeploy(id: string): Promise<{ proposal: Proposal; agent: any }> {
  let p = getProposal(id);
  let st: any;
  try { st = await callAgent('/status'); } catch (e: any) { return { proposal: p, agent: { running: true, note: e.message } }; }
  if (p.status === 'deploying' && !st.running && st.ref === p.branch && st.mode === 'deploy') {
    if (st.exitCode === 0) {
      let merged = false; let note = '';
      try {
        const { repo, base } = cfg();
        const r = await gh(`/repos/${repo}/merges`, { method: 'POST', body: JSON.stringify({ base, head: p.branch, commit_message: `AI değişikliği yayına alındı: ${p.title}` }) }, [409]);
        if (r.status === 409) note = 'Dal ana dalla çakıştı; GitHub’da elle birleştirilmeli. Sunucu dal sürümünü çalıştırıyor.';
        else { merged = true; note = r.status === 204 ? 'Ana dal zaten güncel.' : 'Dal ana dala birleştirildi.'; }
      } catch (e: any) { note = `Birleştirme yapılamadı: ${e.message}`; }
      p = setProposal(id, { status: 'deployed', deployedAt: new Date().toISOString(), deployLog: st.log, merged, mergeNote: note });
    } else {
      p = setProposal(id, { status: 'failed', deployLog: st.log });
    }
  }
  return { proposal: p, agent: st };
}

export async function startRollback(id: string): Promise<Proposal> {
  const p = getProposal(id);
  if (p.status !== 'deployed') throw new Error('Yalnızca yayındaki değişiklik geri alınabilir.');
  const st = await callAgent('/status');
  if (st.running) throw new Error('Başka bir işlem çalışıyor.');
  await callAgent('/rollback', {});
  return setProposal(id, { status: 'rolledback', mergeNote: p.merged ? 'Sunucu önceki sürüme döndü; ancak GitHub ana dalında değişiklik duruyor. Bir sonraki normal deploy onu yeniden yayına alır — kalıcı kaldırmak için GitHub’da revert yapın.' : p.mergeNote });
}
