-- SA Studio catalogue data fixes from the 24 Dec 2026 QA pass.
-- NOT RUN. Review, then run in the Supabase SQL editor once imports are done.
-- Counts in brackets were read on 24 Dec 2026 at about 10:50 UTC and may
-- have changed since. Run the select before each update to see the rows.
-- New imports don't need these: the importer now cleans the same things.

begin;

-- 1. Casamance designs saved with several collections in one name, such as
--    "ARTY, VOLTIGE" [9 rows]. Keep the first collection.
-- select id, name, collection from fabrics where source_brand = 'casamance' and collection like '%,%';
update fabrics
set collection = trim(split_part(collection, ',', 1))
where source_brand = 'casamance' and collection like '%,%';

-- 2. Roberto Cavalli collections saved as page titles [9 rows].
-- select id, name, collection from fabrics where collection ilike 'Roberto Cavalli Luxury Wallpaper%';
update fabrics
set collection = 'Collection N° ' || substring(collection from '(?i)n[°º.]?\s*(\d+)')
where collection ilike 'Roberto Cavalli Luxury Wallpaper%';

-- 3. Casamance colours that repeat the design's own colourway, such as
--    "Flax / Blanc 48640368" on ALEGRIA (ref 48640368) [51 rows].
--    The colour holds the large photo (1500 px) and the design only a small
--    one (258 px), so the first update makes the large photo the design's main
--    photo. Only then does the delete remove the colour rows. Run both, in
--    this order: the delete alone would leave the design with the small photo.
--    All photo files stay in storage.
-- select f.name, f.reference, c.color_name from fabric_colors c join fabrics f on f.id = c.fabric_id
--   where f.source_brand = 'casamance' and coalesce(f.reference, '') <> ''
--   and c.color_name ~ ('\s' || f.reference || '$');
update fabrics f
set image = c.image,
    images = coalesce((
      select jsonb_agg(case when e.value = to_jsonb(f.image) then to_jsonb(c.image) else e.value end order by e.ordinality)
      from jsonb_array_elements(f.images) with ordinality e
    ), jsonb_build_array(c.image))
from fabric_colors c
where f.id = c.fabric_id
  and f.source_brand = 'casamance'
  and coalesce(f.reference, '') <> ''
  and coalesce(c.image, '') <> ''
  and c.color_name ~ ('\s' || f.reference || '$')
  and (select count(*) from fabric_colors x where x.fabric_id = f.id) > 1;

-- f.image = c.image: only colours whose photo is now the main photo go.
delete from fabric_colors c
using fabrics f
where f.id = c.fabric_id
  and f.source_brand = 'casamance'
  and coalesce(f.reference, '') <> ''
  and c.color_name ~ ('\s' || f.reference || '$')
  and f.image = c.image
  and (select count(*) from fabric_colors x where x.fabric_id = f.id) > 1;

-- 4. Reference numbers glued to Casamance colour names:
--    "Blanc / Lin 48640280" -> "Blanc / Lin" [about 200 rows after step 3].
update fabric_colors c
set color_name = regexp_replace(c.color_name, '\s+A?\d{6,}[A-Z]?$', '')
from fabrics f
where f.id = c.fabric_id
  and f.source_brand = 'casamance'
  and c.color_name ~ '\S\s+A?\d{6,}[A-Z]?$';

-- 5. Jannelli & Volpi colours named after files, such as "FILE_9470" [11 rows].
--    One colour: the design's name. Several: the design's name and a number.
-- select f.name, c.color_name from fabric_colors c join fabrics f on f.id = c.fabric_id where c.color_name ~* '^file_\d+$';
update fabric_colors c
set color_name = case
  when (select count(*) from fabric_colors x where x.fabric_id = c.fabric_id) = 1 then f.name
  else f.name || ' ' || (coalesce(c.sort_order, 0) + 1)
end
from fabrics f
where f.id = c.fabric_id and c.color_name ~* '^file_\d+$';

-- 6. "Repeat: 0,00 cm - 0.00 in" on plain designs [47 rows]. The site now
--    hides zero values anyway; this removes them from the data too.
update fabrics
set specs = specs - 'Repeat'
where specs ->> 'Repeat' ~ '^0+([.,]0+)?\s*cm\s*-\s*0+([.,]0+)?\s*in$';

-- 7. Bruno's first colour is "010" while the rest read "Bruno 011" [1 row].
update fabric_colors c
set color_name = 'Bruno ' || c.color_name
from fabrics f
where f.id = c.fabric_id and f.name = 'Bruno' and c.color_name ~ '^\d+$';

commit;

-- Needs your input, not SQL:
-- * 33 published designs have no collection. List them with
--     select id, name, source_brand from fabrics where published and coalesce(trim(collection), '') = '' order by name;
--   and fill the collection in the admin (the admin now keeps designs with no
--   collection as drafts when you publish).
-- * J&V PROFILE is a metal trim, not a wallpaper (1 KB photo, width 0,01 m).
--   Unpublish it or give it its own category.
-- * ALEGRIA is a 300 cm linen voile tagged Upholstery only; Curtains may fit.
