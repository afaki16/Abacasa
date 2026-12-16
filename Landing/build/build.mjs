// en/index.html'i index.html (Türkçe, tek kaynak) + build/en.mjs (İngilizce metinler) ile üretir.
//
//   node build/build.mjs          → en/index.html'i yazar
//   node build/build.mjs --check  → en/index.html güncel değilse HATA verir (yayın öncesi; GitHub iş akışı çalıştırır)
//
// Hata verdiği durumlar: EN'de karşılığı olmayan anahtar, EN'de HTML'de olmayan anahtar, iç içe etiketli
// çeviri öğesi, görünen SSS ile JSON-LD SSS'inin farklı olması, beklenen bir etiketin bulunamaması.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EN, LD } from './en.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const site = 'https://abacasa.app';
const check = process.argv.includes('--check');

const fail = (message) => { console.error(`HATA: ${message}`); process.exit(1); };
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const unesc = (s) => s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const norm = (s) => unesc(s).trim().replace(/\s+/g, ' ');
// Satır sonu LF'ye çevrilir: Windows'ta (CRLF) ve GitHub'da (LF) aynı sonuç çıkar
const tr = readFileSync(join(root, 'index.html'), 'utf8').replace(/\r\n/g, '\n');
let html = tr;
const used = new Set();

function t(key) {
  if (!(key in EN)) fail(`build/en.mjs'te "${key}" yok`);
  used.add(key);
  return EN[key];
}

function replaceOnce(from, to, what) {
  const count = html.split(from).length - 1;
  if (count !== 1) fail(`${what}: index.html'de ${count} kez bulundu (1 bekleniyor)`);
  html = html.replace(from, to);
}

// Görünen Türkçe metinler (SSS denetimi için)
const trText = {};

// 1. data-i18n: öğenin metni (yalnızca düz metin; iç içe etiket desteklenmez)
const textCount = (tr.match(/\sdata-i18n="/g) || []).length;
let replaced = 0;
html = html.replace(/(<(\w+)\b[^>]*?\sdata-i18n="([^"]+)"[^>]*>)([\s\S]*?)(<\/\2>)/g, (m, open, tag, key, inner, close) => {
  if (inner.includes('<')) fail(`"${key}" öğesinin içinde etiket var; çeviri öğeleri düz metin olmalı`);
  trText[key] = norm(inner);
  replaced++;
  return open + esc(t(key)) + close;
});
if (replaced !== textCount) fail(`data-i18n: ${textCount} öğeden ${replaced} tanesi işlenebildi`);

// 2. data-i18n-attr="öznitelik:anahtar;..." öznitelik değerleri
html = html.replace(/<[^>]*\sdata-i18n-attr="([^"]+)"[^>]*>/g, (tagHtml, spec) => {
  let out = tagHtml;
  for (const pair of spec.split(';')) {
    const [attr, key] = pair.split(':');
    const re = new RegExp(`(\\s${attr}=")[^"]*(")`);
    if (!re.test(out)) fail(`"${key}": öğede ${attr} özniteliği yok`);
    out = out.replace(re, `$1${esc(t(key))}$2`);
  }
  return out;
});

const unused = Object.keys(EN).filter((k) => !used.has(k));
if (unused.length) fail(`build/en.mjs'te index.html'de karşılığı olmayan anahtarlar: ${unused.join(', ')}`);

// 3. Sayfa dili, kendi adresi, dil bağlantıları
replaceOnce('<html lang="tr">', '<html lang="en">', 'html lang');
replaceOnce(`<link rel="canonical" href="${site}/">`, `<link rel="canonical" href="${site}/en/">`, 'canonical');
replaceOnce(`<meta property="og:url" content="${site}/">`, `<meta property="og:url" content="${site}/en/">`, 'og:url');
replaceOnce('<meta property="og:locale" content="tr_TR">', '<meta property="og:locale" content="en_US">', 'og:locale');
replaceOnce('<meta property="og:locale:alternate" content="en_US">', '<meta property="og:locale:alternate" content="tr_TR">', 'og:locale:alternate');
replaceOnce('data-lang="tr" aria-current="page">', 'data-lang="tr">', 'TR bağlantısı');
replaceOnce('data-lang="en">', 'data-lang="en" aria-current="page">', 'EN bağlantısı');
replaceOnce('<!doctype html>\n', '<!doctype html>\n<!-- Bu dosya build/build.mjs ile index.html ve build/en.mjs\'ten üretilir; elle düzenleme. -->\n', 'doctype');

// 4. JSON-LD
const ldMatch = html.match(/(<script type="application\/ld\+json">\n)([\s\S]*?)(\n\s*<\/script>)/);
if (!ldMatch) fail('JSON-LD bulunamadı');
const ld = JSON.parse(ldMatch[2]);
const node = (type) => ld['@graph'].find((n) => n['@type'] === type) ?? fail(`JSON-LD'de ${type} yok`);

const page = node('WebPage');
page['@id'] = `${site}/en/#webpage`;
page.url = `${site}/en/`;
page.name = LD.webPageName;
page.inLanguage = 'en';

const app = node('SoftwareApplication');
app.applicationSubCategory = LD.applicationSubCategory;
app.description = LD.description;
if (LD.featureList.length !== app.featureList.length) fail(`featureList: Türkçe ${app.featureList.length}, İngilizce ${LD.featureList.length} madde`);
app.featureList = LD.featureList;

const faq = node('FAQPage');
faq.mainEntity.forEach((q, i) => {
  // Türkçe JSON-LD görünen SSS ile aynı olmalı (Google, yapısal verinin sayfada görünmesini ister)
  if (norm(q.name) !== trText[`faq.q${i}`] || norm(q.acceptedAnswer.text) !== trText[`faq.a${i}`])
    fail(`index.html: JSON-LD SSS ${i + 1}. soru görünen SSS'ten farklı`);
  q.name = t(`faq.q${i}`);
  q.acceptedAnswer.text = t(`faq.a${i}`);
});
if (`faq.q${faq.mainEntity.length}` in trText) fail('Görünen SSS JSON-LD\'den uzun');
faq['@id'] = `${site}/en/#faq`;
faq.inLanguage = 'en';

html = html.replace(ldMatch[0], ldMatch[1] + JSON.stringify(ld, null, 1) + ldMatch[3]);

// 5. Yaz ya da denetle
const target = join(root, 'en', 'index.html');
if (check) {
  const current = existsSync(target) ? readFileSync(target, 'utf8').replace(/\r\n/g, '\n') : '';
  if (current !== html) fail('en/index.html güncel değil. Landing klasöründe `node build/build.mjs` çalıştırıp sonucu ekleyin.');
  console.log('en/index.html güncel.');
} else {
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, html);
  console.log(`en/index.html yazıldı (${replaced} metin, ${used.size} anahtar).`);
}
