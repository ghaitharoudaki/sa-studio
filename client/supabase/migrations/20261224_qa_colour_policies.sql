-- QA fixes for fabric_colors row level security (24 Dec 2026).
--
-- 1. Visitors could read the colours of every fabric, drafts included, through
--    the public API. Now they see colours of published fabrics only; admins
--    still see all of them.
-- 2. The admin policies called auth.jwt() once per row. Wrapping it in a
--    select lets Postgres run it once per query (Supabase lint 0003).
--
-- is_admin() stays callable by signed-in users on purpose: the fabrics
-- policies call it as the signed-in user, so revoking EXECUTE would lock the
-- admin out.

drop policy if exists "Public can read fabric colors" on public.fabric_colors;
create policy "Public can read fabric colors"
on public.fabric_colors for select
to anon, authenticated
using (
  exists (
    select 1 from public.fabrics f
    where f.id = fabric_colors.fabric_id and f.published
  )
);

drop policy if exists "Admins can read all fabric colors" on public.fabric_colors;
create policy "Admins can read all fabric colors"
on public.fabric_colors for select
to authenticated
using ((select public.is_admin()));

drop policy if exists "Admins can insert fabric colors" on public.fabric_colors;
create policy "Admins can insert fabric colors"
on public.fabric_colors for insert
to authenticated
with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Admins can update fabric colors" on public.fabric_colors;
create policy "Admins can update fabric colors"
on public.fabric_colors for update
to authenticated
using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin')
with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Admins can delete fabric colors" on public.fabric_colors;
create policy "Admins can delete fabric colors"
on public.fabric_colors for delete
to authenticated
using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
