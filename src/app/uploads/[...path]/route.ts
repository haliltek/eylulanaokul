import fs from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';

const TYPES: Record<string, string> = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', avif: 'image/avif', svg: 'image/svg+xml',
  mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', pdf: 'application/pdf',
};

/**
 * Panelden yüklenen dosyalar. Normalde nginx doğrudan sunar; nginx ayarı ya da önbellek yüzünden dosya
 * bulunamazsa (Next.js üretim modu sonradan eklenen public dosyalarını sunmaz) bu yol devreye girer.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const { path: parts } = await ctx.params;
  const root = path.resolve(process.cwd(), 'public', 'uploads');
  const file = path.resolve(root, ...parts.map((p) => decodeURIComponent(p)));
  if (!file.startsWith(root + path.sep)) return new Response('Not found', { status: 404 });
  try {
    const st = await fs.promises.stat(file);
    if (!st.isFile()) return new Response('Not found', { status: 404 });
    const ext = path.extname(file).slice(1).toLowerCase();
    const type = TYPES[ext];
    if (!type) return new Response('Not found', { status: 404 });
    const body = await fs.promises.readFile(file);
    return new Response(new Uint8Array(body), {
      headers: { 'Content-Type': type, 'Content-Length': String(st.size), 'Cache-Control': 'public, max-age=86400' },
    });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}
