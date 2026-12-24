'use client';

import React from 'react';
import { Card } from './shared';

const RULES: { title: string; items: string[] }[] = [
  { title: 'Okul kuralı: maaş, ek ders ve yemek', items: [
    'Her öğretmen haftada 20 saate kadar olan dersi için maaş karşılığı asgari ücret alır; üstü ek derstir.',
    'Bir blok 30 dakikadır; haftalık ders dakikası 40’a bölünerek ders saatine çevrilir. Rutin bloklar ders sayılmaz, serbest oyun sayılır.',
    'İngilizce öğretmenlerinde haftalık 15 saat esas alınır.',
    '2 yaş sınıfındaki iki öğretmen her bloğa birlikte yazılır; onlar için ek ders hesaplanmaz.',
    'Sınıflar branş atölyesinde aynı saatte birlikteyse öğretmene o saat bir kez yazılır.',
    'Yemek bedeli sınıf ve İngilizce öğretmenlerine, fiilen çalışılan gün başına yemek kartıyla verilir; branş öğretmenlerine verilmez.',
    'Ek ders saat ücreti MEB’in brüt gündüz ek ders ücretidir: 140 gösterge × memur aylık katsayısı.',
  ] },
  { title: 'Ocak ve Temmuz güncellemeleri', items: [
    'Asgari ücret, katsayı ve yemek istisnası değişince “Maaş, ek ders, yemek” sekmesinde değişikliğin başladığı ayı seçip “Yeni dönem başlat” deyin ve yeni rakamları girin. Önceki ayların hesabı eski rakamlarla kalır.',
    '2026’da kartla verilen yemekte günlük 330 ₺’ye kadar (KDV dahil) gelir ve damga vergisi istisnası, günlük 300 ₺’ye kadar SGK istisnası uygulanır; istisna yalnız fiilen çalışılan günler içindir.',
  ] },
  { title: 'Zorunlu: çalışma süresi ve dinlenme (4857 md. 41, 63, 68)', items: [
    'Haftalık 45 saati aşan çalışma fazla çalışmadır; %50 zamlı ödenir. Yılda en çok 270 saat.',
    '7,5 saati aşan günlerde en az 1 saat ara dinlenme verilir; dinlenme çalışma süresinden sayılmaz.',
    'Dinlenmenin fiilen kullandırıldığı, imzalı bir çizelgeyle gösterilebilmelidir.',
  ] },
  { title: 'Zorunlu: yıllık izin (4857 md. 53–56)', items: [
    '1–5 yıl: 14 iş günü · 5–15 yıl: 20 · 15 yıl ve üstü: 26. 18 yaş altı ve 50 yaş üstüne en az 20 gün.',
    'Hafta tatili ve resmî tatiller izin süresine sayılmaz. İzin bölünebilir; bir bölümü en az 10 gün olmalıdır.',
  ] },
  { title: 'MEB: resmî program', items: [
    'Okul öncesi eğitim kurumlarında günde 50’şer dakikalık 6 etkinlik saati esastır; haftalık program okul yönetimince hazırlanıp öğretmenlere imzayla duyurulur.',
    'Okul, resmî kayıtlarda bu düzene uygun programı ayrıca tutar; bu bölüm uygulama programını ve personel hesaplarını tutar.',
  ] },
];

export const RulesTab: React.FC = () => (
  <div className="grid lg:grid-cols-2 gap-5">
    {RULES.map((r) => <Card key={r.title} title={r.title}><ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-700">{r.items.map((i) => <li key={i}>{i}</li>)}</ul></Card>)}
  </div>
);
