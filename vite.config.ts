import { defineConfig } from 'vite'
import './scripts/sector-assets.mjs'

export default defineConfig({
  publicDir: false,
  server: { fs: { deny: ['.env', '.env.*', '*.{crt,pem,zip}', '**/.git/**', '**/datos/**', '**/docs/**', '**/.venv/**'] } },
  build: { outDir: 'dist' }
})
