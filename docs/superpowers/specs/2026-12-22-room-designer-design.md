# Design your room: a virtual room for visitors

Status: approved in conversation, 22 December 2026.

## Intent

A visitor builds a simple 3D version of their own room, Sims-style, to see how
it will come out: four walls they can change, a one-seat and a two-seat couch,
plants and a few other pieces. For the studio, it helps people picture its real
fabrics and wallpapers at home and then ask for a quote.

## Goals

- **Room:** the visitor enters width, length and height in metres. The walls
  nearest the viewer hide, so the inside is always in view.
- **Walls:** tapping a wall lets them paint it or hang a wallpaper from the
  catalogue. Each of the four walls is separate.
- **Furniture:** one-seat couch, two-seat couch, plants, tables, a rug and a
  lamp, at real size. Drag to move; tap to rotate, duplicate or delete. Pieces
  stay inside the room.
- **Fabrics:** couches take any upholstery fabric in the catalogue, saved
  favourites first.
- **Finish:** the room is kept on the device. The visitor can download a
  picture, or send a WhatsApp quote request that lists the fabrics used.
- English and Arabic, light and dark theme, phone and computer.

## Non-goals (first version)

Phone-camera AR, doors, windows, curtains, rooms that aren't rectangular,
accounts, and sharing a room by link. Fabrics show in their main colour only.

## Anti-goals

- Slowing the rest of the site: three.js stays out of the main bundle.
- Showing a broken page on a phone that can't draw 3D.
- Losing work: deleting or starting over can be undone.

## Approaches

1. **Virtual room on the site's existing 3D parts (chosen).** Works on most
   phones and computers, all four walls can change, and it reuses the fabric
   textures, models and lighting already on the site.
2. **Phone-camera AR.** Furniture in the real room. Safari on iPhone doesn't
   support the web standard for it, so the full version would be Android only,
   and re-covering real walls is unreliable. The site also blocks the camera.
3. **A ready-made room planner service, embedded.** Quick, but it can't show
   the studio's own fabrics from its catalogue, and the site's security policy
   blocks embeds.

## Calls made by the builder

- The page is `/design-your-room` (Arabic under `/ar`), linked from the menu.
- Room limits: 2 to 10 m wide and long, 2.2 to 4 m high; starts at 4 x 5 x 2.7.
- Both couches are built in code from the modern sofa, so sizes are exact and
  patterns print at true scale: 1.1 m (one seat) and 1.76 m (two seats).
- A first visit opens with a two-seat couch, a rug and a plant, so the page
  shows what it does. "Start over" empties the room and keeps its size.
- Pieces may overlap; only the walls stop them. A new piece goes to a free spot.
- At most 24 pieces, to keep phones smooth.
- An Undo button covers every change.
- Everything possible by dragging is also possible with buttons and the
  keyboard.
- On a device that fails the existing 3D check, the page says so and links to
  the collections instead.
