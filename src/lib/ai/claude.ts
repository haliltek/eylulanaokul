/** Anthropic Messages API istemcisi (araç kullanımı destekli, bağımlılıksız). */
import { addUsage, assertWithinBudget, getApiKey, getSettings, keyStatus } from './store';

export type Block =
  | { type: 'text'; text: string }
  | { type: 'tool_use'; id: string; name: string; input: Record<string, any> }
  | { type: 'tool_result'; tool_use_id: string; content: string; is_error?: boolean };

export interface Msg { role: 'user' | 'assistant'; content: string | Block[] }
export interface ToolDef { name: string; description: string; input_schema: Record<string, any> }

export interface ClaudeResponse { content: Block[]; stop_reason: string; usage: { input_tokens: number; output_tokens: number } }

export async function callClaude(opts: { system: string; messages: Msg[]; tools?: ToolDef[]; maxTokens?: number; signal?: AbortSignal; apiKey?: string }): Promise<ClaudeResponse> {
  const s = getSettings();
  const key = opts.apiKey || getApiKey();
  if (!s.enabled) throw new Error('AI özelliği kapalı. AI Ayarları’ndan açın.');
  if (!key) throw new Error(keyStatus() === 'undecryptable' ? 'Kayıtlı anahtar çözülemedi (sunucudaki ADMIN_SECRET/ADMIN_PASSWORD değişmiş olabilir). Anahtarı yeniden girip kaydedin.' : 'Claude API anahtarı tanımlı değil. AI Ayarları’na anahtarınızı ekleyin.');
  assertWithinBudget();

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model: s.model,
      max_tokens: opts.maxTokens || s.maxTokens,
      system: opts.system,
      messages: opts.messages,
      ...(opts.tools?.length ? { tools: opts.tools } : {}),
    }),
    signal: opts.signal ?? AbortSignal.timeout(120_000),
  });
  const json: any = await res.json().catch(() => ({}));
  if (!res.ok) {
    const m = json?.error?.message || `HTTP ${res.status}`;
    if (res.status === 401) throw new Error('Claude API anahtarı geçersiz veya yetkisiz.');
    if (res.status === 429) throw new Error('Claude API istek sınırına takıldı; biraz sonra tekrar deneyin.');
    throw new Error(`Claude API hatası: ${m}`);
  }
  addUsage(json.usage?.input_tokens || 0, json.usage?.output_tokens || 0);
  return json as ClaudeResponse;
}
