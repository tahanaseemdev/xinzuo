#!/usr/bin/env node
/*
 * One-off patch: populate the manual series collections by matching product tags.
 *
 * The seed script creates the 8 custom (manual) series collections — mo, lan,
 * supreme, retro, yi, master, ji, pin — but never assigns products to them.
 * Smart series collections auto-populate by title rules; manual ones stay
 * empty. The result is the Bundle Builder showing only ~5 products under
 * "All" instead of every series-tagged knife in the store.
 *
 * Products are tagged with `series:<key>` (e.g. `series:mo`, `series:supreme`).
 * This script reads those tags and creates the missing Collect records
 * linking product → collection.
 *
 * Usage:
 *   node scripts/fix-series-collections.mjs           # dry-run
 *   node scripts/fix-series-collections.mjs --write   # actually create collects
 */

import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const WRITE = process.argv.includes('--write');

// Maps custom collection handle → the product tag that signals membership.
// Smart collections (zhen-x05z, pm8m-zhen, pm8o-zhen, b38l-elegant, b13r-yu)
// are intentionally absent — they auto-populate by title rule.
const SERIES_HANDLE_TO_TAG = {
  'xinzuo-mo-series-knives': 'series:mo',
  'xinzuo-lan-series-knives': 'series:lan',
  'hezhen-supreme-series-knives': 'series:supreme',
  'hezhen-retro-series-knives': 'series:retro',
  'b27-yi-series': 'series:yi',
  'b30-master-series': 'series:master',
  'x08-ji-series': 'series:ji',
  'x020-pin-series': 'series:pin',
};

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

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(method, endpoint, body) {
  while (true) {
    const r = await fetch(`${API}/${endpoint}`, {
      method,
      headers: { 'X-Shopify-Access-Token': TOKEN, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (r.status === 429) {
      const wait = parseFloat(r.headers.get('retry-after') || '2') * 1000;
      await sleep(wait);
      continue;
    }
    if (!r.ok) throw new Error(`${method} ${endpoint} ${r.status}: ${(await r.text()).slice(0, 200)}`);
    return r.json();
  }
}

async function paginate(endpoint) {
  const sep = endpoint.includes('?') ? '&' : '?';
  let next = `${API}/${endpoint}${sep}limit=250`;
  const out = [];
  while (next) {
    const r = await fetch(next, { headers: { 'X-Shopify-Access-Token': TOKEN } });
    if (!r.ok) throw new Error(`${endpoint} ${r.status}`);
    const data = await r.json();
    const key = Object.keys(data)[0];
    out.push(...(data[key] ?? []));
    const match = (r.headers.get('link') || '').match(/<([^>]+)>;\s*rel="next"/);
    next = match ? match[1] : null;
  }
  return out;
}

console.log(`\n${WRITE ? '✓ WRITE' : 'DRY-RUN'} → ${hostname}\n`);

console.log('Fetching products and collections...');
const [products, customCollections] = await Promise.all([
  paginate('products.json?fields=id,handle,title,tags'),
  paginate('custom_collections.json?fields=id,handle,title'),
]);
console.log(`  ${products.length} products, ${customCollections.length} custom collections`);

// Resolve collection handle → id from the live store
const collectionIdByHandle = new Map();
for (const collection of customCollections) {
  collectionIdByHandle.set(collection.handle, collection.id);
}

const missingHandles = Object.keys(SERIES_HANDLE_TO_TAG).filter((handle) => !collectionIdByHandle.has(handle));
if (missingHandles.length > 0) {
  console.warn(`  ⚠ collections not found on store: ${missingHandles.join(', ')}`);
}

// Look up existing collects so we don't double-create
console.log('Fetching existing collects (this can take a moment)...');
const existingCollectKeys = new Set();
for (const handle of Object.keys(SERIES_HANDLE_TO_TAG)) {
  const collectionId = collectionIdByHandle.get(handle);
  if (!collectionId) continue;
  const collects = await paginate(`collects.json?collection_id=${collectionId}&fields=product_id,collection_id`);
  for (const collect of collects) {
    existingCollectKeys.add(`${collect.product_id}:${collect.collection_id}`);
  }
}
console.log(`  ${existingCollectKeys.size} existing collects across target collections`);

// Plan the collects: walk products, match tags to handles, queue collect creates
const plannedCollects = [];
for (const product of products) {
  const tags = (product.tags || '').split(',').map((tag) => tag.trim().toLowerCase());
  for (const [handle, requiredTag] of Object.entries(SERIES_HANDLE_TO_TAG)) {
    if (!tags.includes(requiredTag)) continue;
    const collectionId = collectionIdByHandle.get(handle);
    if (!collectionId) continue;
    const key = `${product.id}:${collectionId}`;
    if (existingCollectKeys.has(key)) continue;
    plannedCollects.push({ productId: product.id, productTitle: product.title, collectionId, collectionHandle: handle });
  }
}

console.log(`\nPlanned: ${plannedCollects.length} new collect(s)\n`);

// Group log output by collection for readability
const byCollection = new Map();
for (const collect of plannedCollects) {
  if (!byCollection.has(collect.collectionHandle)) byCollection.set(collect.collectionHandle, []);
  byCollection.get(collect.collectionHandle).push(collect);
}
for (const [handle, collects] of byCollection) {
  console.log(`  ${handle}: +${collects.length} product(s)`);
  for (const collect of collects.slice(0, 3)) {
    console.log(`    - ${collect.productTitle}`);
  }
  if (collects.length > 3) console.log(`    ... and ${collects.length - 3} more`);
}

if (!WRITE) {
  console.log(`\n(Pass --write to create.)`);
  process.exit(0);
}

console.log(`\nCreating collects...`);
let ok = 0;
let fail = 0;
for (const collect of plannedCollects) {
  try {
    await api('POST', 'collects.json', { collect: { product_id: collect.productId, collection_id: collect.collectionId } });
    ok++;
  } catch (error) {
    fail++;
    console.error(`  ✗ ${collect.collectionHandle} ← ${collect.productTitle}: ${error.message.slice(0, 120)}`);
  }
}

console.log(`\nDone. ${ok} created, ${fail} failed.`);
