// The InterNyay mobile apps shown on the landing page.
// Paste links here: playStore / appStore once published, apk for a direct Android download until then.
// An empty link shows "coming soon" instead of a button.
export const MOBILE_APPS = [
  {
    id: 'calendar', name: 'InterNyay Calendar', icon: 'calendar',
    text: 'Your hearing calendar in your pocket, signed in to the same InterNyay account.',
    points: [
      'Month view with cause list item numbers and judges on leave',
      'Last loaded hearings open without internet',
      'Private typed or handwritten notes, linked to a case',
    ],
    links: { playStore: '', appStore: '', apk: 'https://drive.google.com/file/d/1TdX63sYFErmrmjPPeuQ5U38CGMYxx5_9/view?usp=sharing' },
  },
  {
    id: 'scan', name: 'InterNyay Scan', icon: 'file',
    text: 'Scan legal papers with your phone camera and save them to InterNyay.',
    points: [
      'Scan, crop, clean up and mark pages, then save as PDF',
      'Read English and Hindi text on your phone (OCR)',
      'Upload straight to your InterNyay documents',
    ],
    links: { playStore: '', appStore: '', apk: 'https://drive.google.com/file/d/1mIfRubWkK9u2a7aO9DarP8zOzzQU0eUb/view?usp=sharing' },
  },
]
