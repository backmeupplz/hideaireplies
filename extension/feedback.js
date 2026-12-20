// The *Send feedback* email, as Plaintext writes it (plaintext extension/lib/ui.js `feedbackMail`). Nothing about the
// person goes in: no X handle, no list, no account.
export const SUPPORT = 'support@borodutch.com'

export function feedbackMail({ version = '', os = '', language = '' }) {
  const v = version && ` ${version}`
  const subject = `Hide AI Replies feedback (Extension${v})`
  const details = [['App', `Hide AI Replies Extension${v}`], ['System', os], ['Language', language]]
    .filter(([, x]) => x)
    .map(([k, x]) => `${k}: ${x}\n`)
    .join('')
  const body = `\n\n--\n${details}`
  // encodeURIComponent leaves !'()* alone; mail apps want them encoded too.
  const enc = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)
  const url = `mailto:${SUPPORT}?subject=${enc(subject)}&body=${enc(body.replace(/\n/g, '\r\n'))}`
  return { subject, body, url, text: `To: ${SUPPORT}\nSubject: ${subject}\n\n${details}` }
}

/** The browser and its OS from a user agent, e.g. "Chrome 131 on macOS". */
export function browserName(ua) {
  const b = [['Edge', /Edg\/(\d+)/], ['Opera', /OPR\/(\d+)/], ['Firefox', /Firefox\/(\d+)/], ['Chrome', /Chrome\/(\d+)/]]
    .map(([n, r]) => [n, ua.match(r)])
    .find(([, m]) => m)
  const os = [['Android', /Android/], ['ChromeOS', /CrOS/], ['macOS', /Mac OS X/], ['Windows', /Windows/], ['Linux', /Linux/]].find(([, r]) => r.test(ua))
  return [b && `${b[0]} ${b[1][1]}`, os?.[0]].filter(Boolean).join(' on ')
}
