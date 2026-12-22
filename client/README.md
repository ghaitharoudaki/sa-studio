# SA Studio

Public-facing catalog for SA Studio, built with React and Vite.

## Supabase setup

The repository includes the database migration at `supabase/schema.sql`.

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor**, paste in `supabase/schema.sql`, and run it.
   This creates the table and seeds the initial catalog. If the site currently shows no fabrics, rerun this script against the same project shown in `VITE_SUPABASE_URL`.
3. Open **Project Settings > API** and copy the project URL and anon key into `.env.local` using `.env.example` as the template.
4. In **Authentication > Users**, create the administrator account.
5. In SQL Editor, uncomment the final `update auth.users` statement in the schema and replace the email with the administrator email.
6. Sign out of `/admin` and sign back in so the session JWT includes `app_metadata.role = admin`. If fabric edits still save 0 rows, re-run `supabase/schema.sql` so `public.is_admin()` is installed.
7. Re-run `supabase/schema.sql` after pulling category changes so the database accepts only Upholstery, Curtains, or Wallpaper.

Before launch, also set Supabase Auth Site URL and redirect URLs to the final HTTPS domain, enable a strong password policy, confirm email settings, configure database backups, and set a storage file-size limit of 10 MB for the `fabric-images` bucket. The publishable anon key may be exposed in the browser; the service-role key must never be placed in this app.

The public site reads fabrics anonymously. The `/admin` page is intentionally absent from public navigation and requires a signed-in Supabase user whose `app_metadata.role` is `admin`. Do not put a Supabase service-role key in this Vite app or in deployment environment variables.

### Vercel deployment

Set the Vercel project root directory to `client`, then add these environment variables for **Production**, **Preview**, and **Development** before redeploying:

```text
VITE_SUPABASE_URL=https://jthchzbfhtkqcruhxfcg.supabase.co
VITE_SUPABASE_ANON_KEY=<the publishable anon key from Supabase Project Settings > API>
```

Vite embeds `VITE_*` variables during the build, so changing them in Vercel requires a new deployment. The app includes the public project configuration as a fallback for this project, but setting the variables explicitly is recommended when changing Supabase projects.

## Brand importer

Admin > **Import from brand site** reads a brand's collection from its official
site and saves each product as a hidden draft, with its pictures copied into
Supabase Storage as WebP. Check the drafts in the Fabrics list (**Drafts**
filter), fix anything that's off, then **Publish**.

- Brand settings live in `server/brandImport/brands.js`. A new brand is a new
  entry there: its hosts, collection page addresses and link patterns.
- The reading runs in the Vercel function `api/brand-import.js`, so it works
  from any device. Only signed-in admins can call it, it only fetches the hosts
  listed for each brand, and it obeys each site's robots.txt.
- Before first use, run `supabase/migrations/20261219_fabric_import_drafts.sql`
  in the Supabase SQL editor. It adds the draft flag and the source fields, and
  limits visitors to published fabrics.
- `npm test` checks the reading logic against sample pages.

## Design your room

`/design-your-room` lets visitors build a simple 3D version of their room and try
the catalogue in it: upholstery on couches, chairs and beds, upholstery or curtain
fabrics on pillows, curtain fabrics at the windows and wallpapers on the walls,
each in any of its colours.

- The rules (size limits, what can be placed, staying inside the walls) are in
  `src/lib/roomPlan.js`. To add a piece, add it to `PIECES` there, draw it in
  `src/components/roomDesigner/pieceShapes.jsx` (or `WallPiece.jsx` if it hangs on
  a wall), list it in `RoomPanels.jsx` (floor pieces only), and give it a name in
  `src/lib/roomCopy.js` and an icon in `src/components/roomDesigner/icons.jsx`.
- A saved room remembers a colour by its name. If the colour is renamed or
  deleted in the admin, the room shows the fabric's main colour.
- A fabric appears if it has the right category and a photo or 3D swatch. A
  proper swatch with its pattern repeat gives a true-to-scale result.
- The room is kept only in the visitor's browser; nothing is stored in Supabase.

## SEO

- Page titles and descriptions live in `src/seo/siteMeta.js`. The `<SEO>` component and the build step both read from it.
- `npm run build` runs `scripts/vite-plugin-seo-pages.js`, which writes one HTML file per public route and per fabric (so link previews and crawlers see the right tags without JavaScript) and generates `dist/sitemap.xml`. Fabrics are read from Supabase with the public key; if that fails, the build still finishes with the fixed pages only.
- The site's main address is `https://www.sastudio-sy.com` (the bare domain redirects there). Keep canonical URLs, the sitemap and `robots.txt` on the www host.
- Arabic pages live under `/ar` (for example `/ar/about`). The app reads the language from the address and routes under an `/ar` basename, so in-app links stay in the same language and the language button loads the same page in the other language. Arabic titles and descriptions are in `ROUTE_META_AR`; each page lists its English and Arabic versions with hreflang links, in the HTML and in the sitemap. The privacy page is English only, so it has no Arabic entry.
- The business details search engines read (name, showrooms, phone, hours, Instagram) are in the JSON-LD block in `index.html`. Update it if a showroom, phone number or opening hours change.

## Development

```bash
npm install
npm run dev
```

For a production build:

```bash
npm run build
```

Deploy the `dist` directory with the client-side route fallback enabled so `/collections/...` and `/admin` resolve to `index.html`.

The app includes `public/robots.txt` and a Netlify-compatible `public/_headers` file. For another host, configure equivalent headers: HTTPS, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` disabling camera/microphone/geolocation, and a Content-Security-Policy that allows the deployed Supabase project, Google Fonts, WhatsApp, Instagram, and Google Maps origins actually used by the site.

Recommended release checks:

```bash
npm run lint
npm run build
npm audit --omit=dev
```

After deployment, verify `/`, `/collections`, a collection detail URL, and `/admin` after a hard refresh. Confirm anonymous users can read fabrics but cannot insert, update, delete, or upload through Supabase RLS.
# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
