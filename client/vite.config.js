import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import seoPages from './scripts/vite-plugin-seo-pages.js'
import { DEFAULT_SUPABASE_URL, DEFAULT_SUPABASE_ANON_KEY } from './src/lib/supabaseDefaults.js'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, fileURLToPath(new URL('.', import.meta.url)), 'VITE_')
  return {
    plugins: [
      react(),
      seoPages({
        supabaseUrl: env.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL,
        supabaseKey: env.VITE_SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON_KEY,
      }),
    ],
  }
})
