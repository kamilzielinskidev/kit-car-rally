// Texture pipeline (D84, skill create-game-assets): generated assets (true pixel art already) are
// checked and copied as they are. For every asset in toolbox/asset-manifest.json with a licensed source, fetch the original into assets/incoming/cc0/ if it is missing, downscale it
// tile-safely, apply its colour adjust, then remap every texture of a country to one shared palette
// (the union of each texture's own best `per_texture` colours, so a grey road keeps its greys next to
// a green field), and write public/textures/<file>. Also writes review sheets to
// assets/review/<palette>/: a contact sheet and a 3×3 repeat of every tiling texture.
// Run: npm run textures   (needs ImageMagick `magick`)
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'

const magick = (...args) => execFileSync('magick', args, { stdio: ['ignore', 'pipe', 'inherit'] }).toString()
const manifest = JSON.parse(fs.readFileSync('toolbox/asset-manifest.json', 'utf8'))
const CACHE = 'assets/incoming/cc0'

for (const a of manifest.assets.filter((a) => a.source.kind === 'generated')) {
  const [w, h] = a.technical.dimensions.split('x'), info = magick(a.source.file, '-format', '%w %h %A %k', 'info:').trim().split(' ')
  if (info[0] !== w || info[1] !== h) throw new Error(`${a.source.file}: ${info[0]}x${info[1]}, expected ${a.technical.dimensions}`)
  if (a.technical.alpha && info[2] === 'Undefined') throw new Error(`${a.source.file}: no alpha channel`)
  fs.copyFileSync(a.source.file, a.path)
  console.log(`${a.path}  ${a.technical.dimensions}  ${info[3]} colours  (${a.source.license})`)
}

for (const [palette, { per_texture: perTexture }] of Object.entries(manifest.palettes)) {
  const assets = manifest.assets.filter((a) => a.technical.palette === palette && a.source.kind === 'licensed')
  const tmp = fs.mkdtempSync('/tmp/textures-')
  for (const a of assets) {
    const src = `${CACHE}/${a.source.file}`
    if (!fs.existsSync(src)) {
      // Downloads go into their own folder and are only read by ImageMagick.
      const dir = `${CACHE}/${a.source.file.split('/')[0]}`
      fs.mkdirSync(dir, { recursive: true })
      execFileSync('curl', ['-sL', '-o', `${dir}/download.zip`, a.source.download])
      execFileSync('unzip', ['-qo', `${dir}/download.zip`, '-d', dir])
    }
    const [w, h] = a.technical.dimensions.split('x')
    magick(src, '-virtual-pixel', 'tile', '-filter', 'Box', '-resize', `${w}x${h}!`, ...(a.adjust ? a.adjust.split(' ') : []), '-alpha', 'off', `${tmp}/${a.id}.png`)
  }
  // One palette for the whole country, so photo sources and generated art match.
  for (const a of assets) magick(`${tmp}/${a.id}.png`, '-colors', String(perTexture), '-unique-colors', `${tmp}/${a.id}_pal.png`)
  magick(...assets.map((a) => `${tmp}/${a.id}_pal.png`), '+append', '-unique-colors', `${tmp}/palette.png`)
  const review = `assets/review/${palette}`
  fs.mkdirSync(review, { recursive: true })
  fs.copyFileSync(`${tmp}/palette.png`, `${review}/palette.png`)
  for (const a of assets) {
    magick(`${tmp}/${a.id}.png`, '-dither', 'None', '-remap', `${tmp}/palette.png`, `PNG8:${a.path}`)
    if (a.technical.tiling === 'both') magick(a.path, '-write', 'mpr:t', '+delete', '-size', '384x384', 'tile:mpr:t', '-filter', 'point', '-resize', '200%', `${review}/${a.id}_3x3.png`)
    const count = magick(a.path, '-format', '%k', 'info:').trim()
    console.log(`${a.path}  ${a.technical.dimensions}  ${count} colours  (${a.source.license}, ${a.source.url_or_tool})`)
  }
  magick('montage', ...assets.map((a) => a.path), '-filter', 'point', '-geometry', '256x256+6+6', '-background', '#777', `${review}/contact.png`)
  fs.rmSync(tmp, { recursive: true })
}
