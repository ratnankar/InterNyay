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
    links: { playStore: '', appStore: '', apk: 'https://drive.google.com/file/d/1tdqaDGrEEJWtrvcqqclhJUBdCkE5v_6C/view?usp=sharing' },
  },
  {
    id: 'calendar', name: 'InterNyay Calendar', icon: 'calendar', logo: calendarLogo,
    text: 'Your hearing calendar in your pocket, signed in to the same InterNyay account.',
    points: [
      'Month view with cause list item numbers and judges on leave',
      'Last loaded hearings open without internet',
      'Private typed or handwritten notes, linked to a case',
    ],
    links: { playStore: '', appStore: '', apk: 'https://drive.google.com/file/d/14bHRTDF2vel1QmxqotKtX-PnCj90TTLP/view?usp=sharing' },
  },
  {
    id: 'scan', name: 'InterNyay Doc', icon: 'file', logo: scanLogo,
    text: 'Scan legal papers with your phone camera and save them to InterNyay.',
    points: [
      'Scan, crop, clean up and mark pages, then save as PDF',
      'Read English and Hindi text on your phone (OCR)',
      'Upload straight to your InterNyay documents',
    ],
    links: { playStore: '', appStore: '', apk: 'https://drive.google.com/file/d/1WsqEH9ESldqyxnnvFNDpCzX8mTGDnfdg/view?usp=sharing' },
  },
]

export function appDownloads({ links: { playStore, appStore, apk } }) {
  return {
    links: [
      playStore && { href: playStore, label: 'Get it on Google Play' },
      !playStore && apk && { href: apk, label: 'Download for Android (APK)' },
      appStore && { href: appStore, label: 'Download on the App Store' },
    ].filter(Boolean),
    waiting: [!playStore && !apk && 'Android', !appStore && 'iPhone'].filter(Boolean),
  }
}
