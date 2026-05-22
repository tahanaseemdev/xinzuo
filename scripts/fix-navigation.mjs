#!/usr/bin/env node
/*
 * One-off patch: create the `main-menu-restructured` menu so the header
 * navigation is no longer empty.
 *
 * The header section (sections/header-group.json) references a Shopify
 * navigation menu by handle. Menus live in the store (Online Store >
 * Navigation), not in the theme, and seed.json ships with `menus: []` so
 * nothing was created. This script builds the menu via the GraphQL Admin
 * API and points each item at the matching collection/page already in
 * the dev store.
 *
 * Required scope: write_online_store_navigation. If the custom app token
 * is missing this scope, the script will fail with a clear error and
 * print the steps to add it.
 *
 * Usage:
 *   node scripts/fix-navigation.mjs           # dry-run
 *   node scripts/fix-navigation.mjs --write   # create the menu
 *   node scripts/fix-navigation.mjs --write --replace  # delete + recreate if exists
 */

import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { MENU_HANDLE, MENU_TITLE, MENU_ITEMS, toMenuItemInput, countItems } from './lib/menu-structure.mjs';

const WRITE = process.argv.includes('--write');
const REPLACE = process.argv.includes('--replace');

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

const GRAPHQL_URL = `https://${hostname}/admin/api/2024-10/graphql.json`;

async function gql(query, variables = {}) {
  const r = await fetch(GRAPHQL_URL, {
    method: 'POST',
    headers: { 'X-Shopify-Access-Token': TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  });
  const text = await r.text();
  if (!r.ok) throw new Error(`graphql ${r.status}: ${text.slice(0, 300)}`);
  const data = JSON.parse(text);
  if (data.errors) {
    const isScopeError = JSON.stringify(data.errors).includes('access_denied') || JSON.stringify(data.errors).includes('scope');
    if (isScopeError) {
      console.error('\n✗ GRAPHQL ACCESS DENIED — your token is missing a required scope.\n');
      console.error('Steps to fix:');
      console.error('  1. Open Shopify admin → Settings → Apps and sales channels → Develop apps → your "seed" app');
      console.error('  2. "Configure Admin API scopes" → tick BOTH:');
      console.error('       - write_online_store_navigation');
      console.error('       - read_online_store_navigation');
      console.error('  3. Save → Install app (re-install applies the new scopes)');
      console.error('  4. Re-run this script — your existing token still works.\n');
    }
    throw new Error(`graphql errors: ${JSON.stringify(data.errors)}`);
  }
  return data.data;
}

console.log(`\n${WRITE ? '✓ WRITE' : 'DRY-RUN'} → ${hostname}\n`);
console.log(`Menu: "${MENU_TITLE}" (handle: ${MENU_HANDLE})`);
console.log(`Top-level items: ${MENU_ITEMS.length}`);
console.log(`Total items (with children): ${countItems(MENU_ITEMS)}\n`);

for (const item of MENU_ITEMS) {
  if (item.items?.length > 0) {
    console.log(`  ${item.title} → ${item.url}  [${item.items.length} children]`);
  } else {
    console.log(`  ${item.title} → ${item.url}`);
  }
}

if (!WRITE) {
  console.log(`\n(Pass --write to create the menu.)`);
  process.exit(0);
}

console.log('\nChecking for existing menu...');
const existingQuery = `
  query {
    menus(first: 50) {
      edges {
        node { id handle title }
      }
    }
  }
`;
const existingData = await gql(existingQuery);
const existing = existingData.menus.edges.find((edge) => edge.node.handle === MENU_HANDLE);

if (existing) {
  if (!REPLACE) {
    console.log(`\n⚠ Menu with handle "${MENU_HANDLE}" already exists (id: ${existing.node.id}).`);
    console.log('  Pass --replace to delete and recreate it, or update via Shopify admin.');
    process.exit(0);
  }
  console.log(`  Deleting existing menu ${existing.node.id}...`);
  const deleteMutation = `
    mutation($id: ID!) {
      menuDelete(id: $id) {
        deletedMenuId
        userErrors { field message }
      }
    }
  `;
  const delResult = await gql(deleteMutation, { id: existing.node.id });
  if (delResult.menuDelete.userErrors.length > 0) {
    throw new Error(`menuDelete errors: ${JSON.stringify(delResult.menuDelete.userErrors)}`);
  }
  console.log(`  Deleted.`);
}

console.log(`Creating menu...`);
const createMutation = `
  mutation($title: String!, $handle: String!, $items: [MenuItemCreateInput!]!) {
    menuCreate(title: $title, handle: $handle, items: $items) {
      menu { id handle title }
      userErrors { field message code }
    }
  }
`;
const result = await gql(createMutation, {
  title: MENU_TITLE,
  handle: MENU_HANDLE,
  items: MENU_ITEMS.map(toMenuItemInput),
});

if (result.menuCreate.userErrors.length > 0) {
  console.error('\n✗ menuCreate errors:');
  console.error(JSON.stringify(result.menuCreate.userErrors, null, 2));
  process.exit(1);
}

console.log(`\n✓ Created menu: ${result.menuCreate.menu.id}`);
console.log(`  Title: ${result.menuCreate.menu.title}`);
console.log(`  Handle: ${result.menuCreate.menu.handle}`);
console.log(`\nVisit your storefront — the navbar should now be populated.`);
