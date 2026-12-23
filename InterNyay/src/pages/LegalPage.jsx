import { Link, useLocation } from 'react-router-dom'

const UPDATED = '23 December 2026'

const TERMS = {
  title: 'Terms of Service',
  sections: [
    ['Using InterNyay', ['InterNyay is practice management software for advocates, their associates and organisations. By creating an account or using the service you agree to these terms.']],
    ['Not an official service', ['InterNyay is not affiliated with, or endorsed by, any court, eCourts or government body. It does not give legal advice.']],
    ['Accuracy of information', ['Hearing dates, case status, cause list numbers, judge leave, directory details and court fees can be delayed, incomplete or wrong. Verify them with official sources before relying on them. You remain responsible for your appearances, filings and deadlines.']],
    ['AI assistant', ['Answers from the assistant can be wrong. Check them against your records and official sources.']],
    ['Your account', ['Keep your password and PIN private. You are responsible for activity under your account and for the access you give to associates.']],
    ['Your data and your clients', ['The records and documents you add remain yours. You confirm that you are entitled to add them, and that each client whose WhatsApp number you save has agreed to receive reminders.']],
    ['Acceptable use', ['Do not use the service unlawfully, try to reach data that is not yours, or disrupt the service.']],
    ['Plans and payments', ['Plan features and prices are shown in the app. Payment and refund terms for a paid plan are agreed with you before it is activated.']],
    ['Availability and liability', ['The service is provided as available, and it may be interrupted. To the extent the law allows, InterNyay is not liable for indirect loss, or for loss caused by relying on information you did not verify.']],
    ['Changes and closure', ['We may update these terms or suspend an account that breaks them. You may stop using the service at any time.']],
    ['Law', ['These terms are governed by the laws of India.']],
  ],
}

const PRIVACY = {
  title: 'Privacy Policy',
  sections: [
    ['What we collect', ['Account details such as your name, email address and phone number.', 'Records you add: cases, clients and their contact details, hearings, documents, fees, expenses, attendance and tasks.', 'Messages you send to us or to the AI assistant.']],
    ['Why we use it', ['To run your account, show your records, fetch case information, send the reminders and emails you ask for, keep the service secure and answer your requests.']],
    ['Services we rely on', ['Google for sign-in and email delivery, WhatsApp (Meta) for reminders, an AI model provider to answer assistant questions, and hosting and file storage providers. Case numbers are sent to court portals to fetch case information.', 'When you use the assistant, your question and the records needed to answer it are sent to the AI model provider.']],
    ['Sharing', ['We do not sell your data. We share it only with the services above, with people you give access to, or when the law requires it.']],
    ['Retention and deletion', ['We keep your data while your account is active. Ask us to delete your account and data through Contact Us. Some records may be kept where the law requires.']],
    ['Your rights', ['You may ask to see, correct or erase your personal data, or withdraw consent. Clients of an advocate should contact that advocate first.']],
    ['Security', ['We use access controls to protect your data. No online service can promise complete security.']],
    ['Storage in your browser', ['We keep sign-in details and your screen preferences in your browser so the app works.']],
    ['Contact and complaints', ['Send privacy questions and complaints through Contact Us, in the app or on our home page.']],
  ],
}

export default function LegalPage() {
  const { pathname } = useLocation()
  const page = pathname.endsWith('/privacy') ? PRIVACY : TERMS

  return (
    <main className="legal">
      <article className="legal__card">
        <Link to="/">← InterNyay home</Link>
        <h1>{page.title}</h1>
        <p className="data-note">Last updated: {UPDATED}</p>
        {page.sections.map(([heading, paragraphs]) => (
          <section key={heading}>
            <h2>{heading}</h2>
            {paragraphs.map(text => <p key={text}>{text}</p>)}
          </section>
        ))}
        <p><Link to="/terms">Terms of Service</Link> · <Link to="/privacy">Privacy Policy</Link></p>
      </article>
    </main>
  )
}
