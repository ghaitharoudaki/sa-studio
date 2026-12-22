# Colour Filter Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let visitors filter the catalogue by colour, with colours read from photos on import.

**Architecture:** Pure colour rules in `lib/colourGroups.js`, canvas reading in `lib/readColours.js`, one JSON map per fabric in the database. The filter reads that map from data the site already loads.

**Tech Stack:** React 19, Vite, Supabase, `node --test`.

**Spec:** docs/superpowers/specs/2026-12-22-colour-filter-design.md

## Global Constraints
- No new dependencies. Run commands from `client/`.
- The site must work before the migration is applied.
- The migration is shown to the owner before it is applied.
- Every visible word exists in English and Arabic.

## Review Focus
- Trim on a white background: sorted by the trim, not as white (Task 1).
- Plain white fabric: white, not "nothing left after trimming" (Task 1).
- Corrected product: automatic sorting leaves it alone (Task 2).
- Unknown colour in the address bar: no crash, no matches (Task 4).
- More than 1,000 products, same created_at: none skipped or doubled (Task 2).

### Task 1: Colour rules
**Files:** Create `src/lib/colourGroups.js`, `src/lib/colourGroups.test.js`, `src/lib/readColours.js`; modify `src/lib/photoSwatch.js` (optional `minShare` argument), `package.json` test script.
**Produces:** `COLOUR_ORDER`, `COLOUR_DOTS`, `colourLabel(group, language)`, `colourGroupOf(r,g,b)`, `groupsFromPixels(data,w,h) -> [{group, share}]` (one or two, largest first), `buildColourMap(main, colours) -> {group: url}`, `normalizeColourMap(value)`, `getFabricColours(fabric)`, `cardPhoto(fabric, selected)`; `readPhotoColours(srcOrBlob)`, `detectColourMap({image, colours}) -> {map, failed}`.
- [ ] Tests: named RGBs per group; red trim on white gives red; plain white gives white; two-colour photo gives both; main photo wins with ""; unknown keys dropped.
- [ ] Run, see them fail; implement; tune against the 64-photo sheet; pass; commit.

### Task 2: Data
**Files:** Create `supabase/migrations/20261222_add_fabric_color_groups.sql`, `src/lib/pagedRows.js`, `src/lib/pagedRows.test.js`; modify `src/data/fabrics.js`, `scripts/vite-plugin-seo-pages.js`.
**Produces:** fabric fields `color_groups`, `color_groups_edited`; `saveColourGroups(id, map)` (skips corrected rows); `fetchColourPhotos(ids)`; `fetchAllRows(getPage) -> {data, error}` where `getPage(from, to)` resolves `{data, count, error}`.
- [ ] Test `fetchAllRows` with 0, 1000 and 2350 rows and a failing later page; implement; order by created_at then id; commit.

### Task 3: Saving colours
**Files:** Modify `src/lib/brandImport.js`, `src/components/FabricForm.jsx`, `src/pages/AdminDashboard.jsx`, `src/context/SiteContext.jsx`; create `src/components/ColourSorter.jsx`.
- [ ] Importer passes `color_groups`; form shows ticks and "Read from photos again"; admin sort with progress and Stop; commit.

### Task 4: Filter
**Files:** Modify `src/lib/fabricFacets.js`, `src/pages/Collections.jsx`, `Collections.css`, `src/lib/collectionsCopy.js`, `src/pages/FabricDetail.jsx`; create `src/lib/fabricFacets.test.js`.
- [ ] Test facet counts, matching, unknown value; implement; check in the browser in both languages and sizes; commit.
