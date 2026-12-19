-- Brand importer: imported fabrics arrive as hidden drafts, and each one
-- remembers where it came from so a re-import updates instead of duplicating.

alter table public.fabrics
  add column if not exists published boolean not null default true,
  add column if not exists source_brand text,
  add column if not exists source_url text,
  add column if not exists external_ref text;

-- One fabric per brand page.
create unique index if not exists fabrics_source_url_key
  on public.fabrics (source_url)
  where source_url is not null;

create index if not exists fabrics_published_idx on public.fabrics (published);

-- Visitors see published fabrics only; admins also see drafts. Two policies,
-- because anon can't execute is_admin() (see 20261123_security_hardening).
drop policy if exists "Fabrics are publicly readable" on public.fabrics;
create policy "Fabrics are publicly readable"
on public.fabrics for select
to anon, authenticated
using (published);

drop policy if exists "Admins can read all fabrics" on public.fabrics;
create policy "Admins can read all fabrics"
on public.fabrics for select
to authenticated
using (public.is_admin());
