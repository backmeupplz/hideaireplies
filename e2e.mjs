// Loads the real extension into Chromium, lets it download the live list, and checks the hiding on a fake x.com page.
// npm i --no-save playwright@1.65.1 && npx playwright install chromium && node e2e.mjs
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const ext = new URL('extension', import.meta.url).pathname
const ctx = await chromium.launchPersistentContext('', { channel: 'chromium', locale: 'en-US', args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`] })
try {
  const worker = ctx.serviceWorkers()[0] || (await ctx.waitForEvent('serviceworker'))
  let names = []
  for (let i = 0; i < 30 && names.length < 1000; i++) {
    names = (await worker.evaluate(() => chrome.storage.local.get('names'))).names || []
    await new Promise((r) => setTimeout(r, 500))
  }
  assert.ok(names.length > 1000, `list downloaded (${names.length})`)
  assert.ok(names.includes('eliadele') && !names.includes('levelsio'))

  // eliadele and another listed account are on the list (the list changes, so take one from it); levelsio and
  // dannypostma are not.
  const other = names.find((n) => n !== 'eliadele')
  const av = (h) => `<div data-testid="UserAvatar-Container-${h}"></div>`
  const tweet = (h, inner = '') => `<article data-testid="tweet">${av(h)}${inner}</article>`
  const cells = {
    human: tweet('levelsio'),
    bot: tweet('EliaDeLe'),
    quotesBot: tweet('levelsio', tweet('eliadele')),
    botRepost: `<article data-testid="tweet"><a href="/${other.toUpperCase()}"><span data-testid="socialContext">reposted</span></a>${av('levelsio')}</article>`,
    userRow: `<div data-testid="UserCell">${av('eliadele')}</div>`,
    allBotsLiked: `<article data-testid="notification">${av('eliadele')}${av(other)}</article>`,
    mixedLiked: `<article data-testid="notification">${av('eliadele')}${av('dannypostma')}</article>`,
    notAPost: `<div>${av('eliadele')}</div>`,
  }
  const html = Object.entries(cells).map(([id, c]) => `<div data-testid="cellInnerDiv" id="${id}">${c}</div>`).join('')
  await ctx.route('https://x.com/**', (r) => r.fulfill({ contentType: 'text/html', body: `<!doctype html><body>${html}</body>` }))
  const page = await ctx.newPage()
  await page.goto('https://x.com/home')
  await page.waitForTimeout(500)
  const hidden = () => page.$$eval('[data-testid="cellInnerDiv"]', (cs) => cs.filter((c) => c.style.display === 'none').map((c) => c.id))
  assert.deepEqual(await hidden(), ['bot', 'botRepost', 'userRow', 'allBotsLiked'])

  // X reuses cells for other posts: a hidden cell that now shows a human post comes back.
  await page.evaluate(() => (document.getElementById('bot').innerHTML = '<article data-testid="tweet"><div data-testid="UserAvatar-Container-dannypostma"></div></article>'))
  await page.waitForTimeout(300)
  assert.deepEqual(await hidden(), ['botRepost', 'userRow', 'allBotsLiked'])

  // A listed account's own profile still shows their posts.
  await page.goto('https://x.com/eliadele')
  await page.waitForTimeout(500)
  assert.deepEqual(await hidden(), ['botRepost'])

  // The popup: the list's size and an always-visible Send feedback link. Headless Chromium has no mail handler, so
  // the click leaves the popup where it is and the Copy offer copies the address and details.
  const popup = await ctx.newPage()
  await popup.goto(new URL('popup.html', worker.url()).href)
  await popup.getByText(/^Hiding [\d,.\s]+ accounts/).waitFor()
  const href = await popup.getAttribute('#feedback', 'href')
  const mail = new URL(href)
  assert.equal(mail.pathname, 'support@borodutch.com')
  const { version } = await worker.evaluate(() => chrome.runtime.getManifest())
  assert.equal(mail.searchParams.get('subject'), `Hide AI Replies feedback (Extension ${version})`)
  assert.match(mail.searchParams.get('body'), new RegExp(`^\r\n\r\n--\r\nApp: Hide AI Replies Extension ${version}\r\nSystem: Chrome \\d+ on \\w+\r\nLanguage: [\\w-]+\r\n$`))
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'])
  if (process.env.SHOTS) await popup.locator('body').screenshot({ path: `${process.env.SHOTS}/popup-open.png` })
  await popup.click('#feedback')
  await popup.getByRole('button', { name: 'Copy' }).click()
  await popup.getByText('Copied. Paste it into an email to support@borodutch.com.').waitFor()
  const copied = await popup.evaluate(() => navigator.clipboard.readText())
  assert.match(copied, new RegExp(`^To: support@borodutch.com\nSubject: Hide AI Replies feedback \\(Extension ${version}\\)\n\nApp: `))
  // Reopened after the mail app took focus and closed it, the popup offers Copy again.
  await popup.reload()
  await popup.getByRole('button', { name: 'Copy' }).waitFor()
  if (process.env.SHOTS) await popup.locator('body').screenshot({ path: `${process.env.SHOTS}/popup.png` })
  console.log('ok')
} finally {
  await ctx.close()
}
