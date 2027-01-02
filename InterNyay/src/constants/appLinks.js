import appLogo from '../assets/apps/internyay.png'
import calendarLogo from '../assets/apps/calendar.png'
import scanLogo from '../assets/apps/scan.png'

export const MOBILE_APPS = [
  {
    id: 'internyay', name: 'InterNyay', icon: 'court', logo: appLogo,
    text: 'The full practice app: your cases, clients and chamber work on your phone, with the same InterNyay account.',
    points: [
      'Cases, hearings, clients, fees and documents',
      'Cause list numbers, judges on leave and court notifications',
      'Ask the AI assistant about your own records, on plans that include it',
    ],
  },
  {
    id: 'calendar', name: 'InterNyay Calendar', icon: 'calendar', logo: calendarLogo,
    text: 'Your hearing calendar in your pocket, signed in to the same InterNyay account.',
    points: [
      'Month view with cause list item numbers and judges on leave',
      'Last loaded hearings open without internet',
      'Private typed or handwritten notes, linked to a case',
    ],
  },
  {
    id: 'scan', name: 'InterNyay Doc', icon: 'file', logo: scanLogo,
    text: 'Scan legal papers with your phone camera and save them to InterNyay.',
    points: [
      'Scan, crop, clean up and mark pages, then save as PDF',
      'Read English and Hindi text on your phone (OCR)',
      'Upload straight to your InterNyay documents',
    ],
  },
]

export const LINK_FIELDS = [
  { key: 'playStore', label: 'Google Play link' },
  { key: 'appStore', label: 'App Store link' },
  { key: 'apk', label: 'Android APK link' },
]

export function withLinks(apps, saved) {
  return apps.map(app => {
    const found = Array.isArray(saved) && saved.find(item => item.appId === app.id)
    if (!found) return app
    return { ...app, links: Object.fromEntries(LINK_FIELDS.map(({ key }) => [key, found[key] || ''])) }
  })
}

export function linkError(value) {
  const text = value.trim()
  if (!text) return ''
  try {
    if (/^https:\/\/\S+$/i.test(text) && new URL(text).hostname) return ''
  } catch {
    return 'This is not a valid address'
  }
  return 'Enter a full address starting with https://'
}

export function appDownloads({ links }) {
  if (!links) return { links: [], waiting: [] }
  const { playStore, appStore, apk } = links
  return {
    links: [
      playStore && { href: playStore, label: 'Get it on Google Play' },
      !playStore && apk && { href: apk, label: 'Download for Android (APK)' },
      appStore && { href: appStore, label: 'Download on the App Store' },
    ].filter(Boolean),
    waiting: [!playStore && !apk && 'Android', !appStore && 'iPhone'].filter(Boolean),
  }
}
