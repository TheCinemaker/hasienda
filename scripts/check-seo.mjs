// Checks the built site (run after: npm run build): for every language and page type:
// title, description, canonical, hreflang, structured data, headings, image descriptions, footer registration data,
// internal links, and the sitemap and robots.txt.
import { existsSync, readFileSync } from 'node:fs';

const langs = ['en', 'hu', 'de', 'fr', 'it', 'es', 'ru', 'ar'];
const pages = [['', 'home'], ['legal/', 'legal'], ['travel-info/', 'travel']];
const DOMAIN = process.env.SITE_URL || 'https://aurorahaciendazanzibar.com';
let problems = 0;
const bad = (page, msg) => (problems++, console.log(`PROBLEM ${page}: ${msg}`));
const seenTitles = new Set();
const seenDescriptions = new Set();
const fileFor = (path) => {
  const clean = decodeURIComponent(path.split('#')[0].split('?')[0]);
  return existsSync('dist' + clean) && !clean.endsWith('/') ? 'dist' + clean : `dist${clean.replace(/\/$/, '')}/index.html`;
};

for (const l of langs) {
  for (const [slug, kind] of pages) {
    const id = `${l}/${slug}`;
    const html = readFileSync(`dist/${l}/${slug}index.html`, 'utf8');
    const one = (re) => re.exec(html)?.[1] ?? '';
    const title = one(/<title>([^<]*)<\/title>/);
    const desc = one(/<meta name="description" content="([^"]*)"/);
    if (!title || title.length > 66) bad(id, `title length ${title.length}`);
    if (desc.length < 70 || desc.length > 170) bad(id, `description length ${desc.length}`);
    if (seenTitles.has(title)) bad(id, 'duplicate title');
    if (seenDescriptions.has(desc)) bad(id, 'duplicate description');
    seenTitles.add(title);
    seenDescriptions.add(desc);
    const canonical = one(/<link rel="canonical" href="([^"]*)"/);
    if (canonical !== `${DOMAIN}/${l}/${slug}`) bad(id, `canonical ${canonical}`);
    const alternates = [...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="(https?:[^"]+)"/g)];
    if (alternates.length !== 9) bad(id, `hreflang count ${alternates.length}`);
    for (const [, , href] of alternates) if (!href.startsWith(DOMAIN) || !href.endsWith(`/${slug}`)) bad(id, 'hreflang target ' + href);
    for (const k of ['og:title', 'og:description', 'og:image', 'og:url', 'og:locale']) if (!html.includes(`property="${k}"`)) bad(id, k);
    if ((html.match(/<h1[\s>]/g) || []).length !== 1) bad(id, 'h1 count');
    try {
      const data = JSON.parse(one(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/));
      const hotel = data['@graph'].find((x) => x['@type'] === 'Hotel');
      if (!hotel?.geo || !hotel.address || !hotel.telephone || hotel.numberOfRooms !== 4) bad(id, 'hotel data incomplete');
      if (hotel?.legalName !== 'Aurora Hacienda' || hotel?.taxID !== '100-638-212') bad(id, 'legal data missing in structured data');
      if (kind !== 'home' && !data['@graph'].some((x) => x['@type'] === 'BreadcrumbList')) bad(id, 'breadcrumb');
      for (const img of hotel.image) if (!existsSync('dist' + new URL(img).pathname)) bad(id, 'schema image missing ' + img);
    } catch (e) {
      bad(id, 'JSON-LD ' + e.message);
    }
    // legally required identity data in every footer
    for (const n of ['Z0000324302', '100-638-212', '225644729']) if (!html.includes(n)) bad(id, 'footer is missing ' + n);
    if (!/© \d{4} Aurora Hacienda\./.test(html) || !html.includes('SA Software')) bad(id, 'copyright / maker line');
    // images
    const photos = [...html.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]).filter((i) => /class="panel-img/.test(i));
    for (const i of photos) if (!/ alt="[^"]{10,}"/.test(i)) bad(id, 'photo without description');
    // every internal link and file reference must exist
    for (const m of html.matchAll(/(?:href|src)="(\/[^"#]*)[^"]*"/g)) {
      const p = m[1];
      if (p.startsWith('//') || p.endsWith('.xml') || p === '/') continue;
      if (!existsSync('dist' + p.replace(/\/$/, '')) && !existsSync(fileFor(p))) bad(id, 'broken internal link ' + p);
    }
    for (const m of html.matchAll(/(\/images\/opt\/[a-z0-9-]+\.webp) \d+w/g)) if (!existsSync('dist' + m[1])) bad(id, 'missing file ' + m[1]);
    if (kind === 'home') console.log(l, `title ${title.length}, description ${desc.length}, photos ${photos.length}, ${/content="noindex/.test(html) ? 'noindex' : 'indexable'}`);
  }
}
const map = readFileSync('dist/sitemap.xml', 'utf8');
if ((map.match(/<loc>/g) || []).length !== langs.length * pages.length) bad('sitemap', 'url count');
if (map.match(/<loc>([^<]+)<\/loc>/g).some((x) => !x.includes(DOMAIN))) bad('sitemap', 'wrong domain');
console.log('robots.txt:', readFileSync('dist/robots.txt', 'utf8').trim().replace(/\n+/g, ' | '));
console.log(problems ? `${problems} problem(s)` : `SEO checks passed (${langs.length * pages.length} pages)`);
process.exit(problems ? 1 : 0);
