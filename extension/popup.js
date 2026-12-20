import { SUPPORT, browserName, feedbackMail } from './feedback.js'

const $ = (id) => document.getElementById(id)

// *Send feedback*: the link opens the mail app. A page can't tell whether one took it, so offer the same text to copy.
const mail = feedbackMail({ version: chrome.runtime.getManifest().version, os: browserName(navigator.userAgent), language: navigator.language })
function offerCopy() {
  const copy = document.createElement('button')
  copy.textContent = 'Copy'
  copy.onclick = () =>
    navigator.clipboard.writeText(mail.text).then(
      () => ($('status').textContent = `Copied. Paste it into an email to ${SUPPORT}.`),
      () => ($('status').textContent = `Write to ${SUPPORT}.`),
    )
  $('status').replaceChildren('No email opened? Copy the address and details, then paste them into an email. ', copy)
}
$('feedback').href = mail.url
$('feedback').onclick = () => {
  chrome.storage.session.set({ feedback: Date.now() })
  offerCopy()
}
// The popup closes when a mail app or a "choose an app" dialog takes focus, so it offers again when reopened soon after.
chrome.storage.session.get('feedback').then(({ feedback }) => Date.now() - (feedback || 0) < 10 * 60e3 && offerCopy())

async function showList() {
  const { names, updated } = await chrome.storage.local.get(['names', 'updated'])
  $('list').textContent = names?.length
    ? `Hiding ${names.length.toLocaleString()} accounts from the blockedforaireply.levels.io list, updated ${new Date(updated).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}.`
    : "The list of AI reply accounts hasn't downloaded yet."
}
showList()
chrome.storage.onChanged.addListener(showList)
