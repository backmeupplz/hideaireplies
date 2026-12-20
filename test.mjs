// node test.mjs: runs background.js against a fake chrome API and fake fetch responses.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const code = readFileSync(new URL('extension/background.js', import.meta.url), 'utf8')

async function run(response, stored = {}) {
  let refresh
  const on = { addListener: (f) => (refresh = f) }
  const chrome = {
    runtime: { onInstalled: on, onStartup: on },
    alarms: { get: async () => null, create() {}, onAlarm: on },
    storage: { local: { set: async (v) => Object.assign(stored, v) } },
  }
  const fetch = async () => {
    if (response instanceof Error) throw response
    return { ok: response.ok ?? true, headers: new Headers({ 'content-type': response.type ?? 'text/plain' }), text: async () => response.body }
  }
  vm.runInNewContext(code, { chrome, fetch, Date, Headers })
  await refresh()
  return stored
}

let s = await run({ body: 'Foo_Bar\r\nbaz\n\n<html>\nnot a handle!\nwaytoolonghandle123\n' })
assert.deepEqual([...s.names], ['foo_bar', 'baz'])

const old = { names: ['keep'] }
assert.deepEqual([...(await run({ body: '' }, old)).names], ['keep'])
assert.deepEqual([...(await run({ body: 'x', ok: false }, old)).names], ['keep'])
assert.deepEqual([...(await run({ body: 'x', type: 'text/html' }, old)).names], ['keep'])
assert.deepEqual([...(await run(new Error('offline'), old)).names], ['keep'])
console.log('ok')

// The feedback email (extension/feedback.js): the same shape as Plaintext's, with nothing about the person in it.
const { browserName, feedbackMail } = await import('./extension/feedback.js')
const f = feedbackMail({ version: '1.0.3', os: 'Chrome 131 on macOS', language: 'en-US' })
assert.equal(f.subject, 'Hide AI Replies feedback (Extension 1.0.3)')
assert.equal(f.body, '\n\n--\nApp: Hide AI Replies Extension 1.0.3\nSystem: Chrome 131 on macOS\nLanguage: en-US\n')
assert.equal(
  f.url,
  'mailto:support@borodutch.com?subject=Hide%20AI%20Replies%20feedback%20%28Extension%201.0.3%29&body=%0D%0A%0D%0A--%0D%0AApp%3A%20Hide%20AI%20Replies%20Extension%201.0.3%0D%0ASystem%3A%20Chrome%20131%20on%20macOS%0D%0ALanguage%3A%20en-US%0D%0A',
)
assert.equal(f.text, 'To: support@borodutch.com\nSubject: Hide AI Replies feedback (Extension 1.0.3)\n\nApp: Hide AI Replies Extension 1.0.3\nSystem: Chrome 131 on macOS\nLanguage: en-US\n')
assert.equal(browserName('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'), 'Chrome 131 on macOS')
assert.equal(browserName('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0'), 'Edge 131 on Windows')
assert.equal(browserName('Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0'), 'Firefox 133 on Linux')
console.log('ok')
