# Colour filter: design

Approved by the owner on 2026-12-22.

**Why:** visitors choose by colour, and most supplier colour names are codes
("TILLES 02"), so colour has to be read from the photos.

**What it does**
- A "Colour" group in the catalogue filter (rail and phone sheet, English and
  Arabic) with a dot and a count per colour. Several can be picked.
- Twelve colours: white, beige, brown, grey, black, red, pink, orange, yellow,
  green, blue, purple. One photo can count for two.
- "Blue" shows every design that comes in blue, and its card shows the blue
  photo. The product page opened from that card starts on the same photo.
- The importer and the Add/Edit form sort products as they are saved.
- The form shows the colours found. Ticking by hand marks them as corrected,
  and automatic sorting never overwrites a corrected product.
- "Sort by colour" in the admin sorts existing products. It can be stopped and
  resumed, since it reads about 4,100 photos (1.3 GB) the first time.
- The catalogue and sitemap load past the database's 1,000-row limit.

**Approaches**
- Read the photo in the browser when saving (chosen): free, and uses the canvas
  helpers the 3D preview already has. Busy patterns are approximate.
- Use supplier colour names: most are codes, so most products would be missing.
- Ask an AI model per photo: better on patterns, but costs money per photo.

**Data:** two columns on `fabrics`. `color_groups` maps a colour to the photo
that shows it, or to "" for the main photo; null means not sorted yet.
`color_groups_edited` marks a hand correction. The site keeps working before
the migration is applied; the filter just doesn't appear.

**Not included:** sorting by exact shade, colour words in the search box,
correcting single colourways.
