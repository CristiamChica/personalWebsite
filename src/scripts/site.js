// The only JavaScript on most pages. Pages are static HTML; this script adds:
// - the email address to [data-email] links (kept out of the HTML to slow down scrapers)
// - copy-to-clipboard on [data-copy-email]
// - analytics: consent banner, page views and one delegated click listener for [data-track]
// - the opt-out controls on /privacy
import { emailAddress } from '../utils/email.js'
import {
  initGA, trackCurrentPage, optOutOfAnalytics, optInToAnalytics,
  trackContactEmail, trackCvDownload, trackPaperClick, trackOutboundClick
} from '../utils/analytics.js'

function showToast(text) {
  const toast = document.createElement('div')
  toast.className = 'toast'
  toast.setAttribute('role', 'status')
  const mark = document.createElement('span')
  mark.className = 'toast-mark'
  toast.append(mark, text)
  document.body.appendChild(toast)
  setTimeout(() => toast.remove(), 2200)
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    const ta = document.createElement('textarea')
    ta.value = text
    document.body.appendChild(ta)
    ta.select()
    document.execCommand('copy')
    ta.remove()
  }
}

// ── Email links ──
for (const a of document.querySelectorAll('a[data-email]')) {
  a.href = `mailto:${emailAddress()}`
}

// ── Clicks: email, copy and tracked links ──
document.addEventListener('click', async (e) => {
  const target = e.target instanceof Element ? e.target : null
  if (!target) return

  const email = target.closest('a[data-email]')
  if (email) {
    trackContactEmail('mailto', email.dataset.location)
    if (!email.href.startsWith('mailto:')) {
      e.preventDefault()
      window.location.href = `mailto:${emailAddress()}`
    }
    return
  }

  const copy = target.closest('[data-copy-email]')
  if (copy) {
    await copyText(emailAddress())
    copy.querySelector('.copy-icon')?.setAttribute('hidden', '')
    copy.querySelector('.copy-icon-done')?.removeAttribute('hidden')
    setTimeout(() => {
      copy.querySelector('.copy-icon')?.removeAttribute('hidden')
      copy.querySelector('.copy-icon-done')?.setAttribute('hidden', '')
    }, 2200)
    showToast('Email address copied to clipboard')
    trackContactEmail('copy', copy.dataset.location)
    return
  }

  const tracked = target.closest('[data-track]')
  if (!tracked) return
  const { track, location } = tracked.dataset
  if (track === 'paper_click') trackPaperClick(tracked.dataset.paperTitle, location, tracked.href)
  else if (track === 'cv_download') trackCvDownload(location)
  else if (track === 'outbound_click') trackOutboundClick(tracked.dataset.destination, location)
})

// ── Consent banner ──
const doNotTrack = () => {
  try {
    return navigator.doNotTrack === '1' || navigator.doNotTrack === 'yes' ||
      navigator.msDoNotTrack === '1' || window.doNotTrack === '1'
  } catch {
    return false
  }
}

const banner = document.getElementById('cookie-consent')

function hideBanner() {
  banner.classList.remove('visible')
  document.removeEventListener('keydown', onBannerKey)
  setTimeout(() => { banner.hidden = true }, 300)
}

function onBannerKey(e) {
  if (e.key === 'Escape') decline()
}

function accept() {
  try {
    localStorage.setItem('cookie-consent', 'accepted')
    localStorage.removeItem('ga-opt-out')
  } catch { /* storage blocked: treat as session-only consent */ }
  hideBanner()
  initGA().then(trackCurrentPage)
}

function decline() {
  try {
    localStorage.setItem('cookie-consent', 'declined')
    localStorage.setItem('ga-opt-out', 'true')
  } catch { /* storage blocked */ }
  hideBanner()
}

if (banner) {
  let consent = null
  let optedOut = false
  try {
    consent = localStorage.getItem('cookie-consent')
    optedOut = localStorage.getItem('ga-opt-out') === 'true'
  } catch { /* storage blocked */ }

  if (!consent && !optedOut && !doNotTrack()) {
    banner.hidden = false
    requestAnimationFrame(() => banner.classList.add('visible'))
    banner.querySelector('[data-consent="accept"]').addEventListener('click', accept)
    banner.querySelector('[data-consent="decline"]').addEventListener('click', decline)
    document.addEventListener('keydown', onBannerKey)
  } else if (consent === 'accepted') {
    initGA().then(trackCurrentPage)
  }
}

// ── /privacy opt-out controls ──
const optControls = document.querySelector('[data-analytics-controls]')
if (optControls) {
  const render = () => {
    let optedOut = false
    try { optedOut = localStorage.getItem('ga-opt-out') === 'true' } catch { /* storage blocked */ }
    optControls.querySelector('[data-state="in"]').hidden = optedOut
    optControls.querySelector('[data-state="out"]').hidden = !optedOut
  }
  optControls.querySelector('[data-opt="out"]').addEventListener('click', () => {
    optOutOfAnalytics()
    render()
    showToast('Opted out of analytics tracking')
  })
  optControls.querySelector('[data-opt="in"]').addEventListener('click', () => {
    optInToAnalytics()
    render()
    showToast('Opted back in to analytics tracking')
  })
  render()
}
