-- 3D preview: a flat square swatch per fabric (and optionally per colour),
-- plus the real-world width that swatch covers.
alter table public.fabrics
  add column if not exists swatch_image text not null default '',
  add column if not exists pattern_repeat_cm numeric(6,2),
  add column if not exists swatch_source text not null default '',
  add column if not exists swatch_crop jsonb;

alter table public.fabrics drop constraint if exists fabrics_pattern_repeat_cm_check;
alter table public.fabrics add constraint fabrics_pattern_repeat_cm_check
  check (pattern_repeat_cm is null or (pattern_repeat_cm >= 1 and pattern_repeat_cm <= 500));

alter table public.fabrics drop constraint if exists fabrics_swatch_source_check;
alter table public.fabrics add constraint fabrics_swatch_source_check
  check (swatch_source in ('', 'crop', 'upload', 'import'));

alter table public.fabric_colors
  add column if not exists swatch_image text not null default '';
