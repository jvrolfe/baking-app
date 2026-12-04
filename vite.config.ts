import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Relative paths, so the built app works from any folder, e.g. jvrolfe.github.io/baking-app/
  base: './',
})
