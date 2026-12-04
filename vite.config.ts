import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Relative paths, so the built app works from any folder, e.g. jvrolfe.github.io/baking-app/
  base: './',
  // Tests get their own cache folder. Sharing one with the dev server let a half-finished
  // dev-server cache rebuild break test start-up ("Cannot read properties of undefined (reading 'config')").
  cacheDir: process.env.VITEST ? 'node_modules/.vite-test' : 'node_modules/.vite',
})
