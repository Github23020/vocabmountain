import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// After a build, writes sw.js with the list of every file, so browsers can save the app for offline use.
function offline() {
  let folder
  return {
    name: 'offline',
    apply: 'build',
    configResolved(config) {
      folder = resolve(config.root, config.build.outDir)
    },
    closeBundle() {
      const files = readdirSync(folder, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile() && entry.name !== 'sw.js')
        .map((entry) => join(entry.parentPath, entry.name))
        .sort()
      const worker = readFileSync(new URL('./offline/sw.js', import.meta.url), 'utf8')
      const hash = createHash('sha256').update(worker)
      for (const file of files) hash.update(file.slice(folder.length)).update(readFileSync(file))
      const names = files.map((file) => file.slice(folder.length + 1).replaceAll('\\', '/'))
      writeFileSync(join(folder, 'sw.js'), worker
        .replace('__VERSION__', hash.digest('hex').slice(0, 12))
        .replace('"__FILES__"', names.map((name) => JSON.stringify(name)).join(', ')))
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  // Relative URLs work both in a local production preview and on GitHub Pages,
  // where the site is served from a repository subfolder.
  base: './',
  plugins: [react(), offline()],
})
