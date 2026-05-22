import { readFileSync, existsSync, readdirSync } from 'node:fs';
import path from 'node:path';

const WRITE = process.argv.includes('--write');

const envPath = path.join(process.cwd(), '.env');
if (!existsSync(envPath)) {
  console.error(`No .env in ${process.cwd()}. See README.`);
  process.exit(1);
}
const env = Object.fromEntries(
  readFileSync(envPath, 'utf-8').split(/\r?\n/).filter((l) => l && !l.startsWith('#') && l.includes('='))
    .map((l) => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^["']|["']$/g, '')]; })
);

const STORE = env.SHOPIFY_STORE_URL;
const TOKEN = env.SHOPIFY_ACCESS_TOKEN;
if (!STORE || !TOKEN) {
  console.error('Missing SHOPIFY_STORE_URL or SHOPIFY_ACCESS_TOKEN');
  process.exit(1);
}

const hostname = STORE.replace(/^https?:\/\//, '').replace(/\/.*$/, '').toLowerCase();
if (!hostname.endsWith('.myshopify.com')) {
  console.error(`REFUSED: store URL must end in *.myshopify.com. Got: ${hostname}`);
  process.exit(1);
}

const API = `https://${hostname}/admin/api/2024-10`;

async function api(method, endpoint, body) {
  const r = await fetch(`${API}/${endpoint}`, {
    method,
    headers: { 'X-Shopify-Access-Token': TOKEN, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!r.ok) throw new Error(`${method} ${endpoint} ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return r.json();
}

const templatesDir = path.join(process.cwd(), 'templates');
const suffixes = new Set();
for (const file of readdirSync(templatesDir)) {
  const match = file.match(/^page\.([\w-]+)\.json$/);
  if (match) suffixes.add(match[1]);
}
console.log(`Found page templates: ${[...suffixes].join(', ')}`);

console.log(`\n${WRITE ? '✓ WRITE' : 'DRY-RUN'} → ${hostname}\n`);

const { pages } = await api('GET', 'pages.json?limit=250&fields=id,handle,title,template_suffix');

let fixed = 0;
let skipped = 0;
for (const page of pages) {
  if (!suffixes.has(page.handle)) continue;
  if (page.template_suffix === page.handle) {
    console.log(`  - skip ${page.handle} (already set)`);
    skipped++;
    continue;
  }
  console.log(`  ${WRITE ? '✓ PATCH' : 'would patch'} ${page.handle} (id=${page.id}): template_suffix → "${page.handle}"`);
  if (WRITE) {
    await api('PUT', `pages/${page.id}.json`, { page: { id: page.id, template_suffix: page.handle } });
  }
  fixed++;
}

console.log(`\nDone. ${fixed} ${WRITE ? 'patched' : 'would patch'}, ${skipped} already correct.`);
if (!WRITE) console.log(`\n(Pass --write to actually patch.)`);
