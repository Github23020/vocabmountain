// Makes the files people download from GitHub: release/WordPeak.apk and release/WordPeak.html.
// Usage: npm run build, then node apps/build.mjs <folder with wordpeak.jks and password.txt>
// Every new Android version must be signed with that same key, or phones refuse the update.
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'

const root = join(import.meta.dirname, '..')
const dist = join(root, 'dist')
const release = join(root, 'release')
const work = join(release, 'work')
const keys = process.argv[2]
if (!keys || !existsSync(join(keys, 'wordpeak.jks'))) throw new Error('Give the folder that holds wordpeak.jks')
if (!existsSync(join(dist, 'index.html'))) throw new Error('Run npm run build first')

const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const [major, minor, patch] = version.split('.').map(Number)

rmSync(release, { recursive: true, force: true })
mkdirSync(join(work, 'classes'), { recursive: true })

function buildAndroid() {
  const sdk = process.env.ANDROID_HOME ?? join(homedir(), 'AppData/Local/Android/Sdk')
  const tools = join(sdk, 'build-tools/36.0.0')
  const platform = join(sdk, 'platforms/android-36/android.jar')
  const source = join(root, 'apps/android')
  const at = (name) => join(work, name)
  const run = (command, ...args) => execFileSync(command, args, { stdio: ['ignore', 'ignore', 'inherit'] })

  // The offline worker and web install files are only for the website.
  cpSync(dist, at('assets'), { recursive: true, filter: (path) => !/(sw\.js|\.webmanifest|icon-[\w-]+\.png|icons\.svg)$/.test(path) })
  run(join(tools, 'aapt2'), 'compile', '--dir', join(source, 'res'), '-o', at('res.zip'))
  run(join(tools, 'aapt2'), 'link', '-o', at('app.apk'), '-I', platform, '--manifest', join(source, 'AndroidManifest.xml'),
    '--java', at('java'), '--min-sdk-version', '26', '--target-sdk-version', '36',
    '--version-code', String(major * 10000 + minor * 100 + patch), '--version-name', version, at('res.zip'))
  const id = 'io/github/github23020/wordpeak'
  run('javac', '--release', '17', '-cp', platform, '-d', at('classes'), join(source, 'java', id, 'MainActivity.java'), join(at('java'), id, 'R.java'))
  const classes = readdirSync(join(at('classes'), id)).map((name) => join(at('classes'), id, name))
  run('java', '-cp', join(tools, 'lib/d8.jar'), 'com.android.tools.r8.D8', '--release', '--lib', platform, '--min-api', '26', '--output', work, ...classes)
  // aapt2 can add the web files too, but on Windows it names them with backslashes and phones cannot find them.
  run('jar', '-uf', at('app.apk'), '-C', work, 'classes.dex', '-C', work, 'assets')
  run(join(tools, 'zipalign'), '-f', '-p', '4', at('app.apk'), at('aligned.apk'))
  run('java', '-jar', join(tools, 'lib/apksigner.jar'), 'sign', '--ks', join(keys, 'wordpeak.jks'), '--ks-pass', `file:${join(keys, 'password.txt')}`,
    '--v4-signing-enabled', 'false', '--out', join(release, 'WordPeak.apk'), at('aligned.apk'))
}

// Packs the page, styles, lettering and icon into one file that opens in any browser.
function buildSingleFile() {
  const read = (path) => readFileSync(join(dist, path), 'utf8')
  const inline = (path, type) => `data:${type};base64,${readFileSync(join(dist, path)).toString('base64')}`
  const html = read('index.html')
    .replace(/\s*<link rel="(manifest|apple-touch-icon)"[^>]*>/g, '')
    .replace(/<script type="module"[^>]*src="([^"]+)"><\/script>/, (_, path) => `<script type="module">${read(path).replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--')}</script>`)
    .replace(/<link rel="stylesheet"[^>]*href="([^"]+)">/, (_, path) => `<style>${read(path).replace(/url\(([^)]+\.woff2)\)/g, (_, font) => `url(${inline(join('assets', font), 'font/woff2')})`)}</style>`)
    .replace('./favicon.svg', () => inline('favicon.svg', 'image/svg+xml'))
  writeFileSync(join(release, 'WordPeak.html'), html)
}

buildAndroid()
buildSingleFile()
rmSync(work, { recursive: true })
console.log(`Made version ${version} in ${release}`)
