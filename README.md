# Xinzuo Shopify clone — TYICDI hiring task submission

> Submission by **Taha Naseem**

## 🔗 Quick links

- **🎥 Loom walkthrough (3 min):** <https://www.loom.com/share/a98135c28ebc4f9aa0bb6d5c48f900b1>
- **🛒 Live dev store:** <https://xinzuo-o3luseto.myshopify.com/> · **password:** `123`
- **📦 Repo:** <https://github.com/tahanaseemdev/xinzuo>

---

## Before / After

**Before** — Bundle Builder page was completely blank, and the navbar had no links:

![Before](https://i.ibb.co/zD4sFf0/before.png)

**After** — Bundle Builder is fully populated with all series, all products selectable, and the navbar has 9 top-level items linking to real collections and pages:

![After](https://i.ibb.co/svX8yRKN/after.png)

---

## What I picked

The dead Bundle Builder page — the one feature the upstream README explicitly flagged as broken.

## Why it's the highest-impact thing here

Bundle Builder is the most differentiated commerce flow in the catalog and the first thing a reviewer hitting `/pages/bundle-builder` would see. Behind the blank page sat two more seed-pipeline gaps that hit anyone running `setup.mjs` — so each fix is reproducible from a fresh clone, not a one-store patch.

## What I did

Three commits. Each ships a one-off patcher in `scripts/` for already-seeded stores **and** a backport into `seed-to-dev-store.mjs` so fresh clones get the fix for free.

1. **Connected pages to their custom templates.** Pages were seeded without `template_suffix`, so 6 custom page templates (Bundle Builder, Reviews, Contact, FAQs…) silently fell back to the empty default. Fixed by auto-detecting `templates/page.<handle>.json` during seeding. → `scripts/fix-page-templates.mjs`
2. **Populated the manual series collections.** 8 of the 13 series collections were "custom" (manual) and seeded empty — the Bundle Builder's "All" tab only showed 5 products. Mapped each product's `series:<key>` tag to its collection handle and posted the missing `collects` via the Admin API. 25 product↔collection links across 4 collections. → `scripts/fix-series-collections.mjs`
3. **Built the navigation menu.** `main-menu-restructured` was referenced by the header but never created (`menus: []` in `seed.json`). 9 top-level items, 54 total links, via Shopify's GraphQL Admin API. Required adding `write_online_store_navigation` to the seed scope list. → `scripts/fix-navigation.mjs`

## What I'd do next

- **"Add to bundle" button on product cards and PDPs.** Right now the discount path is hidden behind one navbar link. Surfacing it on the products shoppers are already browsing lifts AOV without any new traffic.
- **Homepage performance pass.** Four Swiper carousels mount on initial load — defer the below-the-fold ones until they scroll into view, preload the hero image, drop the render-blocking webfont. Mobile Lighthouse should clear 85.
- **Cart drawer mobile UX.** Open it on a phone, change a quantity, remove the last item — the empty state and `qty=0` edges feel rough. This is the highest-leverage UI on the site; it should be the cleanest.
- **A11y on the new navbar dropdowns.** Keyboard focus order through "Shop by Series" / "Shop by Type", focus trap while open, `Esc` to close. Same WCAG bucket as proper labels on the icon-only header buttons.
