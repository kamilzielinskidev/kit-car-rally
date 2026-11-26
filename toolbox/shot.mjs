// Browser check runner (D96: step 8 is checked in desktop Chrome with mobile emulation): opens the
// dev server in Google Chrome, runs steps, saves screenshots and prints console errors.
// Run: node toolbox/shot.mjs <path?query> <phone|desktop> '<steps json>'
// BASE=http://localhost:4173 checks the production build served by `npm run preview` instead.
// Steps: {"wait":ms} {"key":"Enter"} {"hold":"ArrowUp","ms":2000} {"click":"css"} {"shot":"file.png"}
//        {"eval":"js expression"} {"cpu":4} (CPU slowdown factor, like a mid-range phone)
import { chromium } from 'playwright-core'

const [path = '/', device = 'desktop', stepsJson = '[]'] = process.argv.slice(2)
const phone = device === 'phone'
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
const context = await browser.newContext(
  phone ? { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 720 } },
)
const page = await context.newPage()
const errors = []
page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && errors.push(`${m.type()}: ${m.text()}`))
page.on('pageerror', (e) => errors.push(`pageerror: ${e.stack ?? e.message}`))
page.on('requestfailed', (r) => errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`))
page.on('response', (r) => r.status() >= 400 && errors.push(`http ${r.status()}: ${r.url()}`))
await page.goto(`${process.env.BASE ?? "http://localhost:5173"}${path}`)
await page.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 30000 }).catch(() => errors.push('still loading after 30 s'))
for (const s of JSON.parse(stepsJson)) {
  if (s.wait) await page.waitForTimeout(s.wait)
  if (s.key) await page.keyboard.press(s.key)
  if (s.hold) {
    await page.keyboard.down(s.hold)
    await page.waitForTimeout(s.ms ?? 1000)
    await page.keyboard.up(s.hold)
  }
  if (s.click) await page.click(s.click).catch((e) => errors.push(`click ${s.click}: ${e.message.split('\n')[0]}`))
  if (s.eval) console.log('eval:', JSON.stringify(await page.evaluate(s.eval)))
  if (s.cpu) await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: s.cpu })
  if (s.shot) await page.screenshot({ path: s.shot })
}
console.log(errors.length ? errors.slice(0, 20).join('\n') : 'no console errors')
await browser.close()
