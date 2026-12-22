-- Colour filter: which of twelve colours each fabric comes in.
-- color_groups maps a colour to the photo that shows it ("" = the main photo),
-- for example {"beige": "", "blue": "https://.../blue.webp"}.
-- null = not sorted yet. color_groups_edited = corrected by hand, so automatic
-- sorting leaves the fabric alone.
alter table public.fabrics
  add column if not exists color_groups jsonb,
  add column if not exists color_groups_edited boolean not null default false;

alter table public.fabrics drop constraint if exists fabrics_color_groups_check;
alter table public.fabrics add constraint fabrics_color_groups_check
  check (color_groups is null or jsonb_typeof(color_groups) = 'object');
