import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // GitHub Pages hosts this project at /VocabMounation/, not the domain root.
  base: '/VocabMounation/',
  plugins: [react()],
})
