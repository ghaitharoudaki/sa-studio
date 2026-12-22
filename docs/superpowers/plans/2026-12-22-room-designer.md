# Room Designer Implementation Plan

> **For agentic workers:** executed natively in the session that wrote it.

**Goal:** A `/design-your-room` page where visitors build a 3D version of their room with the studio's fabrics and wallpapers.

**Architecture:** All room rules live in a pure module (`roomPlan.js`) tested with `node --test`. A React page owns the state and panels; a lazy chunk draws the room with the existing 3D stage, textures and models.

**Tech Stack:** React 19, react-three-fiber, three.js, Tailwind + `index.css`. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-22-room-designer-design.md`

## Global Constraints

- Sizes in metres: 2 to 10 wide and long, 2.2 to 4 high; start 4 x 5 x 2.7; at most 24 pieces.
- three.js must not be imported by the page itself, only by the lazy scene chunk.
- Every string in English and Arabic; the canvas is never mirrored.
- No new hosts, so the Content-Security-Policy is unchanged.

## Review Focus

- A saved room that is corrupt or from an older version: the page opens with a sane room.
- A room made smaller than its furniture's positions: pieces move back inside.
- A fabric later removed from the catalogue: the couch or wall shows plain and is left out of the quote.
- A fabric image that fails to load: that piece shows plain; the rest of the room stays.
- The catalogue fails to load: the room still works, with a "Try again" for fabrics.

### Task 1: Room rules
**Files:** create `client/src/lib/roomPlan.js`, `client/src/lib/roomPlan.test.js`; modify `client/package.json` (test script).
**Produces:** `createRoom()`, `sanitizeRoom(value)`, `setRoomSize(room, patch)`, `setWall(room, wallId | 'all', finish)`, `addItem(room, type)`, `moveItem(room, id, x, z)`, `rotateItem(room, id, degrees)`, `duplicateItem(room, id)`, `removeItem(room, id)`, `setItemFabric(room, id, fabricId)`, `clearRoom(room)`, `clampPosition(size, item, x, z)`, `PIECES`, `WALLS`, `SIZE_LIMITS`, `MAX_ITEMS`. Each returns a new room.
- [ ] Failing tests for limits, clamping (also when turned), free spot, cap, sanitising; implement; pass; commit.

### Task 2: Quote message
**Files:** create `client/src/lib/roomQuote.js`, `client/src/lib/roomQuote.test.js`; modify `client/src/lib/quote.js` (file extensions on imports, so Node can load it; export `describeFabric`).
**Produces:** `roomQuoteMessage(room, fabrics, language)`.
- [ ] Failing tests: groups uses of one fabric, wall sizes, skips unknown fabrics, Arabic; implement; pass; commit.

### Task 3: The 3D room
**Files:** create `client/src/components/roomDesigner/` `RoomScene.jsx`, `RoomShell.jsx`, `Furniture.jsx`, `fabricFinish.js`; modify `modernSofa.js` (`modernSofaPieces({ seats })`), `SceneStage.jsx` (`fog`, rig `setEnabled`, `faceTo`), `rooms/RoomParts.jsx` only if a part needs a new option.
**Produces:** `<RoomScene room fabricsById selection onSelect onMoveItem tier ... captureRef controlsRef />`.
- [ ] Walls single-sided so near ones hide; drag on a plane at the grab height; commit the position on release.

### Task 4: The page
**Files:** create `client/src/pages/DesignRoom.jsx`, `DesignRoom.css`, `client/src/hooks/useRoomPlan.js`, `client/src/components/roomDesigner/FabricPicker.jsx`, `RoomPanels.jsx`; modify `App.jsx`, `Navbar.jsx`, `Footer.jsx`, `SiteContext.jsx`, `siteMeta.js`.
- [ ] Panels, undo, save, picture, quote, unsupported-device message; lint and build pass.

### Task 5: Check in a real browser
- [ ] Playwright at desktop and phone sizes, English and Arabic, light and dark: add, drag, rotate, duplicate, delete, undo, wallpaper, fabric, reload, picture, quote link, each Review Focus line.
