import fs from 'fs';
import path from 'path';
import { Readable } from 'stream';

// Yedek sunucu: İstekler Nginx'i atlayıp doğrudan Next.js'e ulaşırsa (veya Nginx kuralı
// bozulursa) çalışma anında yüklenen dosyalar yine de açılır. Next.js, derleme sonrası
// public/ içine eklenen dosyaları kendiliğinden sunmadığı için bu yol gereklidir.
export const dynamic = 'force-dynamic';

const UPLOADS_DIR = path.resolve(process.cwd(), 'public', 'uploads');

const MIME: Record<string, string> = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp',
  '.gif': 'image/gif', '.svg': 'image/svg+xml', '.avif': 'image/avif',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime', '.ogv': 'video/ogg',
  '.pdf': 'application/pdf',
};

export async function GET(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path: segments } = await params;
  let rel: string;
  try {
    rel = segments.map((s) => decodeURIComponent(s)).join('/');
  } catch {
    return new Response('Not found', { status: 404 });
  }

  // Dizin dışına çıkmayı (../) engelle
  const filePath = path.resolve(UPLOADS_DIR, rel);
  if (!filePath.startsWith(UPLOADS_DIR + path.sep)) {
    return new Response('Not found', { status: 404 });
  }

  let stat: fs.Stats;
  try {
    stat = await fs.promises.stat(filePath);
    if (!stat.isFile()) throw new Error('not a file');
  } catch {
    return new Response('Not found', { status: 404 });
  }

  const ext = path.extname(filePath).toLowerCase();
  const headers: Record<string, string> = {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': 'public, max-age=86400, must-revalidate',
    'Accept-Ranges': 'bytes',
    'X-Content-Type-Options': 'nosniff',
  };
  if (ext === '.svg') headers['Content-Security-Policy'] = "default-src 'none'; style-src 'unsafe-inline'";

  // Video için Range desteği
  const range = request.headers.get('range');
  const match = range && /^bytes=(\d*)-(\d*)$/.exec(range);
  if (match && (match[1] || match[2])) {
    let start = match[1] ? parseInt(match[1], 10) : stat.size - parseInt(match[2], 10);
    let end = match[1] && match[2] ? parseInt(match[2], 10) : stat.size - 1;
    start = Math.max(0, start);
    end = Math.min(end, stat.size - 1);
    if (start > end) {
      return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${stat.size}` } });
    }
    const stream = Readable.toWeb(fs.createReadStream(filePath, { start, end })) as ReadableStream;
    return new Response(stream, {
      status: 206,
      headers: { ...headers, 'Content-Range': `bytes ${start}-${end}/${stat.size}`, 'Content-Length': String(end - start + 1) },
    });
  }

  const stream = Readable.toWeb(fs.createReadStream(filePath)) as ReadableStream;
  return new Response(stream, { headers: { ...headers, 'Content-Length': String(stat.size) } });
}
