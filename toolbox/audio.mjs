// Audio import (D92, D93): CC0 sound effects and music, every licence checked on its source page
// (2026-11-26). Downloads the originals into assets/incoming/audio/src/ (not in git), takes the Kenney
// files from assets/incoming/audio/kenney/, decodes, cuts and fades them in headless Chrome (it reads
// OGG, MP3 and WAV), and encodes AAC with macOS afconvert to .m4a (plays on every browser, iOS
// included) in public/audio/; writes public/audio/sounds.json, which the game reads.
// Sounds without a CC0 match stay synthesized in src/audio.ts (engine, tyres, moose, countdown).
// Run: npm run audio
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { chromium } from 'playwright-core'

const BSB = (id) => ({ url: `https://bigsoundbank.com/UPLOAD/ogg/${id}.ogg`, page: `https://bigsoundbank.com/sound-${id}.html`, creator: 'Joseph Sardin (BigSoundBank)' })
const OGA = (file, page, creator) => ({ url: `https://opengameart.org/sites/default/files/${file}`, page: `https://opengameart.org/content/${page}`, creator })
const KEN = (file, pack) => ({ local: `assets/incoming/audio/kenney/${file}`, page: `https://kenney.nl/assets/${pack}`, creator: 'Kenney' })
const ARC = (item, file) => ({ url: `https://archive.org/download/${item}/${encodeURIComponent(file)}`, page: `https://archive.org/details/${item}`, creator: 'Loyalty Freak Music' })

// key: game sound name (several files = variants); [source, start s, length s].
const SFX = {
  hit: [[KEN('impactMetal_medium_000.ogg', 'impact-sounds')], [KEN('impactMetal_medium_001.ogg', 'impact-sounds')], [KEN('impactMetal_medium_002.ogg', 'impact-sounds')]],
  crash: [[KEN('impactPlate_heavy_000.ogg', 'impact-sounds')], [KEN('impactPlate_heavy_001.ogg', 'impact-sounds')], [KEN('impactMetal_heavy_000.ogg', 'impact-sounds')], [KEN('impactMetal_heavy_001.ogg', 'impact-sounds')]],
  scrape: [[OGA('scrape-1.ogg', 'scrapes', 'Ogrebane')], [OGA('scrape-2.ogg', 'scrapes', 'Ogrebane')]],
  puncture: [[BSB('0551')]],
  splash: [[BSB('1519'), 0, 2.5]],
  part: [[BSB('1776'), 0, 1.6]],
  click: [[KEN('click_002.ogg', 'interface-sounds')]],
  perk: [[KEN('powerUp7.ogg', 'digital-audio')]],
  buy: [[BSB('2531'), 0, 1.2]],
  paper: [[BSB('3404'), 1, 2.5]],
  cheer: [[BSB('0237'), 0, 4]],
  'animal-poland': [[OGA('boar_0.ogg', 'boar-0', 'qubodup')]],
  'animal-mexico': [[BSB('0279')], [BSB('2353'), 0, 2]],
  'animal-france': [[BSB('0546'), 0, 3]],
  'animal-italy': [[BSB('0533')]],
  alarm: [[OGA('alarm_0.wav', 'alarm-2', 'Frenchyboy'), 0, 2]],
}
const MINTO = { url: 'https://opengameart.org/sites/default/files/mp3_racing_game_finish_jingle.zip', page: 'https://opengameart.org/content/racing-game-finish-jingle', creator: 'MintoDog' }
const MUSIC = {
  menu: [ARC('LoyaltyFreakMusicTOCHILLANDSTAYAWAKE20170923132621469', 'Loyalty_Freak_Music_-_03_-_Chillin_with_a_drink_at_the_club.mp3'), 0, 150],
  garage: [OGA('lofihiphop.ogg', 'lofi-hip-hop', 'Lost-Orchestra')],
  'drive-italy': [OGA('blossom_mountain_bpm140_0.ogg', 'blossom-mountainremake', 'MintoDog')],
  'drive-poland': [OGA('Of%20Far%20Different%20Nature%20-%20Bouncer%20%28CC0%29_1.mp3', 'bouncer-0', 'Of Far Different Nature')],
  'drive-mexico': [ARC('LoyaltyFreakMusicROBOTDANCE2017113032423755', 'Loyalty_Freak_Music_-_02_-_High_Technologic_Beat_Explosion.mp3'), 0, 150],
  'drive-france': [OGA('chase.mp3', 'chase-2', 'Adiutorium'), 0, 150],
  'drive-sweden': [OGA('2012_november_fakeAwake04%20back%20to%20A%20minor.mp3', 'hyperflight-racing', 'cynicmusic')],
  heroic: [OGA('AugustUltraAmbience.mp3', 'hyper-ultra-racing', 'cynicmusic')],
  win: [{ ...MINTO, zip: 'Race Finish Best' }],
  lose: [{ ...MINTO, zip: 'Race Finish Bad' }],
}

const SRC = 'assets/incoming/audio/src'
fs.mkdirSync(SRC, { recursive: true })
fs.mkdirSync('public/audio/music', { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const page = await browser.newPage()
// Decode, cut [start, start + len], fade the end, mix to `channels`, return 16-bit PCM as base64.
async function convert(input, output, { start = 0, len, channels, kbps, fadeIn = 0, fadeOut = 0 }) {
  const b64 = fs.readFileSync(input).toString('base64')
  const pcm = await page.evaluate(
    async ({ b64, start, len, channels, fadeIn, fadeOut }) => {
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
      const buf = await new OfflineAudioContext(2, 44100, 44100).decodeAudioData(bytes.buffer)
      const rate = buf.sampleRate, from = Math.floor(start * rate), to = Math.min(buf.length, len ? from + Math.floor(len * rate) : buf.length)
      const n = to - from, out = new Int16Array(n * channels)
      const src = [buf.getChannelData(0), buf.getChannelData(Math.min(1, buf.numberOfChannels - 1))]
      for (let i = 0; i < n; i++) {
        const t = i / rate, g = Math.min(1, fadeIn ? t / fadeIn : 1, fadeOut ? (n / rate - t) / fadeOut : 1)
        for (let c = 0; c < channels; c++) {
          const v = channels === 1 ? (src[0][from + i] + src[1][from + i]) / 2 : src[c][from + i]
          out[i * channels + c] = Math.max(-32768, Math.min(32767, v * g * 32767))
        }
      }
      let s = ''
      const u8 = new Uint8Array(out.buffer)
      for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000))
      return { data: btoa(s), rate }
    },
    { b64, start, len, channels, fadeIn, fadeOut },
  )
  const data = Buffer.from(pcm.data, 'base64'), h = Buffer.alloc(44)
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(channels, 22)
  h.writeUInt32LE(pcm.rate, 24); h.writeUInt32LE(pcm.rate * channels * 2, 28); h.writeUInt16LE(channels * 2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(data.length, 40)
  const wav = `${SRC}/tmp.wav`
  fs.writeFileSync(wav, Buffer.concat([h, data]))
  execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', String(kbps * 1000), wav, output])
}

function fetchSource(s) {
  if (s.local) return s.local
  const name = decodeURIComponent(s.url.split('/').pop())
  const file = `${SRC}/${name}`
  if (!fs.existsSync(file)) execFileSync('curl', ['-sfL', '-o', file, s.url])
  if (!s.zip) return file
  // Jingle pack: pick the file whose name starts with the wanted title.
  const dir = `${SRC}/${name}.d`
  if (!fs.existsSync(dir)) execFileSync('unzip', ['-q', '-o', file, '-d', dir])
  const find = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? find(`${d}/${e.name}`) : [`${d}/${e.name}`]))
  return find(dir).find((f) => f.split('/').pop().startsWith(s.zip) && /\.(mp3|ogg|wav)$/i.test(f))
}

const out = { sfx: {}, music: {} }, credits = []
for (const [key, variants] of Object.entries(SFX)) {
  out.sfx[key] = []
  for (const [k, [src, start = 0, len]] of variants.entries()) {
    const name = `${key}${variants.length > 1 ? `-${k}` : ''}.m4a`
    await convert(fetchSource(src), `public/audio/${name}`, { start, len, channels: 1, kbps: 64, fadeOut: len ? 0.15 : 0 })
    credits.push({ file: `public/audio/${name}`, ...src })
    out.sfx[key].push(name)
  }
}
for (const [key, [src, start = 0, len]] of Object.entries(MUSIC)) {
  const name = `${key}.m4a`
  await convert(fetchSource(src), `public/audio/music/${name}`, { start, len, channels: 2, kbps: 96, fadeIn: len ? 0.5 : 0, fadeOut: len ? 3 : 0 })
  credits.push({ file: `public/audio/music/${name}`, ...src })
  out.music[key] = name
}
await browser.close()
fs.rmSync(`${SRC}/tmp.wav`, { force: true })
fs.writeFileSync('public/audio/sounds.json', JSON.stringify(out, null, 1))
fs.writeFileSync('public/audio/CREDITS.md', `# Audio credits\n\nAll files are CC0 1.0 (public domain); credit is not required but given. Licences checked on each source page, 2026-11-26.\n\n${credits.map((c) => `- \`${c.file.replace('public/', '')}\`: ${c.creator}, ${c.page}`).join('\n')}\n`)
const size = (d) => fs.readdirSync(d).reduce((a, f) => a + (fs.statSync(`${d}/${f}`).isFile() ? fs.statSync(`${d}/${f}`).size : 0), 0)
console.log(`${credits.length} files; sfx ${(size('public/audio') / 1e6).toFixed(1)} MB, music ${(size('public/audio/music') / 1e6).toFixed(1)} MB`)
