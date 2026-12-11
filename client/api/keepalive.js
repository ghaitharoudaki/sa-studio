// Daily read from the SA Studio Supabase project so the free plan
// doesn't pause it for inactivity. Called by the Vercel cron in vercel.json.
// It only reads one fabric id with the public (publishable) key, the same
// read any visitor's browser makes, so it needs no secret key.

const SUPABASE_URL =
  process.env.VITE_SUPABASE_URL || 'https://jthchzbfhtkqcruhxfcg.supabase.co'
const SUPABASE_KEY =
  process.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_nILWIHwnTg0Wu7uaCu6NmA_ol-11awB'

export default async function handler(req, res) {
  // If CRON_SECRET is set in Vercel, only Vercel's cron can call this.
  const secret = process.env.CRON_SECRET
  if (secret && req.headers.authorization !== `Bearer ${secret}`) {
    return res.status(401).json({ ok: false })
  }

  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/fabrics?select=id&limit=1`, {
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
    })
    return res.status(r.ok ? 200 : 502).json({ ok: r.ok, status: r.status, at: new Date().toISOString() })
  } catch (err) {
    return res.status(502).json({ ok: false, error: String(err) })
  }
}
