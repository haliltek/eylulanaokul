#!/usr/bin/env node
// Medya kütüphanesi kayıtlarını (data/cms-store.json) ve blog/CMS içindeki /uploads/ başvurularını
// uploads/ klasörüyle karşılaştırır; eksik dosyaları ve kayıtsız dosyaları listeler.
// Kullanım (sunucuda proje dizininde): node scripts/check-uploads.mjs [veri.json] [uploads-dizini]
import fs from 'fs';
import path from 'path';

const storeFile = path.resolve(process.argv[2] || 'data/cms-store.json');
const uploadsDir = path.resolve(process.argv[3] || 'uploads');

const store = JSON.parse(fs.readFileSync(storeFile, 'utf-8'));
const onDisk = new Set(fs.existsSync(uploadsDir) ? fs.readdirSync(uploadsDir, { recursive: true }).map(String) : []);

// Store içindeki tüm "/uploads/..." dizelerini topla
const refs = new Set();
(function walk(v) {
  if (typeof v === 'string') {
    for (const m of v.matchAll(/\/uploads\/[^\s"'<>)\\]+/g)) refs.add(decodeURIComponent(m[0].slice('/uploads/'.length)));
  } else if (Array.isArray(v)) v.forEach(walk);
  else if (v && typeof v === 'object') Object.values(v).forEach(walk);
})(store);

const missing = [...refs].filter((r) => !onDisk.has(r));
const referenced = new Set(refs);
const orphan = [...onDisk].filter((f) => fs.statSync(path.join(uploadsDir, f)).isFile() && !referenced.has(f));
const empty = [...onDisk].filter((f) => { const p = path.join(uploadsDir, f); return fs.statSync(p).isFile() && fs.statSync(p).size === 0; });

console.log(`Veri: ${storeFile}\nUploads: ${uploadsDir} (${onDisk.size} öğe)\nBaşvuru sayısı: ${refs.size}\n`);
console.log(`DİSKTE OLMAYAN (404 veren) başvurular: ${missing.length}`);
missing.forEach((m) => console.log('  - /uploads/' + m));
console.log(`\n0 baytlık bozuk dosyalar: ${empty.length}`);
empty.forEach((m) => console.log('  - ' + m));
console.log(`\nHiçbir kayda bağlı olmayan dosyalar: ${orphan.length}`);
orphan.forEach((m) => console.log('  - ' + m));
process.exit(missing.length || empty.length ? 1 : 0);
