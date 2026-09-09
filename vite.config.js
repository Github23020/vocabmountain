import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Relative URLs work both in a local production preview and on GitHub Pages,
  // where the site is served from a repository subfolder.
  base: './',
  plugins: [react()],
})
