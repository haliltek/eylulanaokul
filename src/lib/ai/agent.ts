/** Araç kullanan Claude döngüsü: yanıt "tool_use" olduğu sürece araçları çalıştırıp sonucu geri verir. */
import { callClaude, type Block, type Msg, type ToolDef } from './claude';
import { execTool, type ToolCtx } from './tools';

export interface AgentResult {
  text: string;
  steps: { tool: string; ok: boolean; note: string }[];
  tokens: number;
}

export async function runAgent(opts: { system: string; messages: Msg[]; tools: ToolDef[]; ctx: ToolCtx; maxSteps: number; maxTokens?: number }): Promise<AgentResult> {
  const messages = [...opts.messages];
  const steps: AgentResult['steps'] = [];
  let tokens = 0;
  let text = '';
  for (let i = 0; i <= opts.maxSteps; i++) {
    const r = await callClaude({ system: opts.system, messages, tools: opts.tools, maxTokens: opts.maxTokens });
    tokens += (r.usage?.input_tokens || 0) + (r.usage?.output_tokens || 0);
    text = r.content.filter((b): b is Extract<Block, { type: 'text' }> => b.type === 'text').map((b) => b.text).join('\n').trim();
    const uses = r.content.filter((b): b is Extract<Block, { type: 'tool_use' }> => b.type === 'tool_use');
    if (r.stop_reason !== 'tool_use' || !uses.length) break;
    if (i === opts.maxSteps) { text = (text ? text + '\n\n' : '') + '(Araç adım sınırına ulaşıldı; işlem yarım kalmış olabilir.)'; break; }
    messages.push({ role: 'assistant', content: r.content });
    const results: Block[] = [];
    for (const u of uses) {
      const out = await execTool(u.name, u.input, opts.ctx);
      steps.push({ tool: u.name, ok: out.ok, note: out.text.slice(0, 200) });
      results.push({ type: 'tool_result', tool_use_id: u.id, content: out.text, is_error: !out.ok });
    }
    messages.push({ role: 'user', content: results });
  }
  return { text, steps, tokens };
}
