/**
 * Pricing, FAQ, Privacy, Terms and Contact. Every product and privacy statement here was checked
 * against the app's code and the live web app; anything that couldn't be verified is left out, as
 * docs/website.md explains.
 */
import { faqGroup, label, pricing } from '../components.mjs';
import { FACTS } from '../facts.mjs';
import { startFree } from '../layout.mjs';

const HELP_LINES = `<ul class="help-lines">
  <li><strong>United States:</strong> call or text <a href="tel:988">988</a> (988 Lifeline), text HOME to <a href="sms:741741">741741</a> (Crisis Text Line), or call <a href="tel:911">911</a> in an emergency.</li>
  <li><strong>United Kingdom:</strong> call <a href="tel:116123">116 123</a> (Samaritans), text SHOUT to <a href="sms:85258">85258</a> (Shout), or call <a href="tel:999">999</a> in an emergency.</li>
  <li><strong>Anywhere else:</strong> <a href="https://findahelpline.com" rel="noopener">findahelpline.com</a> lists free, confidential lines near you.</li>
</ul>`;

export const pricingPage = {
  path: '/pricing',
  title: 'Pricing',
  description: `Start free with ${FACTS.freeSessions} Clarity Sessions a month and your saved Clarity Cards. Plus, at ${FACTS.monthly} a month or ${FACTS.yearly} a year, isn’t available to buy yet.`,
  body: () => `
<section class="page-hero" aria-labelledby="pricing-page-title">
  <div class="wrap">
    ${label('Pricing')}
    <h1 class="h-page" id="pricing-page-title">Make room for a little more clarity.</h1>
    <p class="hero__body">Start free. Add more when you need it.</p>
  </div>
</section>
<section class="chapter section--flush-top" aria-label="Plans" data-track-view="pricing_view">
  <div class="wrap">
    ${pricing({ headingLevel: 2 })}
    <div class="pricing-notes">
      <p>Free sessions come back every month.</p>
      <p>Saved cards and crisis help are never locked.</p>
      <p>US dollars. Plus can’t be bought yet.</p>
    </div>
  </div>
</section>`,
};

const FAQ = {
  product: [
    [
      'What is Nobody Gets Me?',
      '<p>A calm place to think through a confusing moment before you react. You describe what happened in your own words, and the guide helps you notice what you feel and need, separate what you know from what you might be assuming, consider other ways to see it, and choose a next step if you want one. Each session ends with a Clarity Card. It isn’t therapy.</p>',
    ],
    [
      'Who is it for?',
      '<p>Adults who want a clearer head about something on their mind: a message, a friendship, dating, family, work, or a decision they keep going back and forth on. You need to be 18 or older; the app asks for your birth month and year at sign-up and keeps only whether you’re 18 or older.</p>',
    ],
    [
      'What is a Clarity Session?',
      `<p>One conversation about one situation, from what happened to a Clarity Card. A session counts toward your ${FACTS.freeSessions} free sessions a month once its card is made, not when you start talking.</p>`,
    ],
    [
      'What is a Clarity Card?',
      '<p>A short summary you can read in under a minute: what happened, what you feel, what you know, what you might be assuming, another perspective, what matters to you, and your next step if you chose one. You can change anything on it, save it, share it as text, and come back to it later.</p>',
    ],
    [
      'How is it different from a general AI chatbot?',
      '<p>It’s built for one thing: helping you see a single situation more clearly, then ending at your card. The guide has no name or persona, asks at most one question at a time, never labels you or anyone else, never claims to know what someone else is thinking, and never makes the choice for you.</p>',
    ],
  ],
  experience: [
    [
      'What should I write?',
      '<p>Whatever happened, however it comes out: what was said or not said, what you were hoping for, what’s worrying you. A few lines is enough. Before anything is sent, the app hides the names, street addresses, email addresses, phone numbers, web links and social handles it can find.</p>',
    ],
    [
      'Does it tell me what someone else is thinking?',
      '<p>No. Nobody can know that from the outside. It helps you see what you know, what you might be guessing, and a few other ways the situation could be read, and it treats every one of those as a possibility.</p>',
    ],
    [
      'Can it help me decide what to say?',
      '<p>It can help you think through your options, and if you decide to say something, it can suggest wording that keeps your own voice, calmer, shorter, as a question, or as a clear boundary. You choose whether to use it. Nothing is ever sent on your behalf.</p>',
    ],
    [
      'Can I save my cards?',
      '<p>Yes. Saving keeps the card together with the conversation it came from, so you can look back at it. In the web app, saved cards stay in your browser’s storage on your device, not on our servers. Logging out removes them from that device.</p>',
    ],
  ],
  privacy: [
    [
      'What happens to my conversations?',
      '<p>A conversation you don’t save is kept only while the app is open. To write each reply, what you type is sent through our server to Anthropic, the company that makes the Claude AI models. Our server passes it on without storing it, after the app has hidden the names, street addresses, email addresses, phone numbers, web links and social handles it found.</p>',
    ],
    [
      'Who can access my information?',
      '<p>Your saved cards stay on your device. Our account system (Google Firebase) keeps your sign-in details, such as your email address, and that you confirmed you’re 18 or older; our server keeps counts linked to your account, such as how many free sessions you’ve used this month. What you write goes to Anthropic to create replies, and if you choose to talk instead of type, your phone turns your voice into text by itself, without sending the sound anywhere.</p>',
    ],
    [
      'Can I delete my information?',
      '<p>Yes. In Settings you can delete all saved chats, all calls, everything on your device, or your account. Deleting your account also removes your account record and your session counts from our server. The steps are on the <a href="/privacy#delete-your-account">Privacy page</a>.</p>',
    ],
    [
      'Can I get a copy of my information?',
      '<p>Yes. In Settings, choose Download my data. You get one file with your saved chats and cards, calls, account details and settings, to read or to take to another service. It’s made on your device.</p>',
    ],
    [
      'Is my information used to train AI models?',
      '<p>We can’t give you a complete answer yet. Our privacy policy, which will set out how each provider we use handles what you send, is still being prepared. Until it’s published, please only share what you’re comfortable sending to an AI service.</p>',
    ],
  ],
  pricing: [
    [
      'What is included in Free?',
      `<p>${FACTS.freeSessions} Clarity Sessions a month, your saved Clarity Cards, and access to crisis resources. Saved cards and help are never locked.</p>`,
    ],
    [
      'What does Plus include?',
      `<p>Plus will include everything in Free and more Clarity Sessions, for ${FACTS.monthly} a month or ${FACTS.yearly} a year. It isn’t available to buy yet.</p>`,
    ],
    [
      'How do subscriptions work?',
      '<p>There are no subscriptions yet: Plus can’t be bought, and nothing is charged anywhere in the app. Your free sessions come back at the start of each month.</p>',
    ],
  ],
  safety: [
    [
      'Is this therapy?',
      '<p>No. Nobody Gets Me doesn’t diagnose, treat or assess anyone, and it isn’t a replacement for professional support. It’s a tool for thinking a situation through.</p>',
    ],
    [
      'What happens if I need urgent help?',
      `<p>If you might be in danger, contact your local emergency number now. In the app, Settings → “Need help now?” shows free lines for your region at any time, and if you write something that suggests you might be in danger, the app stops and shows them straight away.</p>${HELP_LINES}`,
    ],
    [
      'Can it help during a crisis?',
      '<p>No. It isn’t built for emergencies and can’t respond to them. In a crisis, the app points you to people who can help, for free, any time.</p>',
    ],
  ],
};

export const faqPage = {
  path: '/faq',
  title: 'FAQ',
  description:
    'Questions about Nobody Gets Me: what a Clarity Session and Clarity Card are, what happens to your conversations, pricing, and what to do if you need urgent help.',
  body: () => `
<section class="page-hero" aria-labelledby="faq-title">
  <div class="wrap">
    ${label('FAQ')}
    <h1 class="h-page" id="faq-title">Questions, answered plainly.</h1>
    <p class="hero__body">What the app does, what it doesn’t, and what happens to what you write.</p>
  </div>
</section>
<section class="chapter section--flush-top">
  <div class="wrap faq-page">
    ${faqGroup('Product', FAQ.product, 'faq-product')}
    ${faqGroup('Experience', FAQ.experience, 'faq-experience')}
    ${faqGroup('Privacy', FAQ.privacy, 'faq-privacy')}
    ${faqGroup('Pricing', FAQ.pricing, 'faq-pricing')}
    ${faqGroup('Safety', FAQ.safety, 'faq-safety')}
  </div>
</section>`,
  faq: FAQ,
};

/** Where to write about privacy, or that there's nowhere yet. */
const privacyContact = () =>
  FACTS.contactEmail
    ? `<h3>Questions and requests</h3>
    <p>For anything about your privacy, or if you can’t get into your account, write to <a href="mailto:${FACTS.contactEmail}">${FACTS.contactEmail}</a> from the email you signed up with. We answer within one month.</p>`
    : `<h3>Questions and requests</h3>
    <p>There’s no address for privacy questions yet. Until there is, you can download or delete everything yourself in Settings.</p>`;

export const privacyPage = {
  path: '/privacy',
  title: 'Privacy',
  description:
    'How Nobody Gets Me handles what you write today, in plain words. The full privacy policy is being prepared.',
  body: () => `
<section class="page-hero" aria-labelledby="privacy-title">
  <div class="wrap">
    ${label('Privacy')}
    <h1 class="h-page" id="privacy-title">Your thoughts deserve to be handled with care.</h1>
  </div>
</section>
<section class="chapter section--flush-top">
  <div class="wrap legal">
    <div class="notice" role="note">
      <h2>Our privacy policy is being prepared</h2>
      <p>The full privacy policy is still being written and reviewed, and isn’t published yet. Until it is, this page sets out only what we’ve checked in how the app works today. It isn’t the complete policy, and we don’t claim any part of the service is perfectly secure.</p>
    </div>
    <h2>What we can tell you now</h2>
    <h3>Your account</h3>
    <p>Accounts run on Google Firebase. It keeps your sign-in details, such as your email address, and that you confirmed you’re 18 or older. You give your birth month and year once, at sign-up (and the day only if you’d turn 18 that month), and only the outcome is kept, never the date. If you already have an account and are under 18, that outcome is kept with it until the account is deleted.</p>
    <h3>What you write</h3>
    <p>A conversation you don’t save is kept only while the app is open. To create each reply, what you write is sent through our server to Anthropic, the company that makes the Claude AI models. Before anything is sent, the app hides the names, street addresses, email addresses, phone numbers, web links and social handles it can find, yours and other people’s. It can’t find everything, such as a rare name, a workplace or a town. Our server passes your words on without storing them. It keeps only counts linked to your account: the free sessions used this month, and recent requests, so the service can’t be misused.</p>
    <h3>Saved cards and calls</h3>
    <p>Cards you choose to save, with the conversations they came from, and the transcripts of calls are kept on your device, in the web app’s storage in your browser. They aren’t sent to our servers. Logging out removes them from that device.</p>
    <h3>Talking instead of typing</h3>
    <p>If you choose to talk, with the mic or on a call, your phone turns the sound from your microphone into text by itself, and a voice on your device speaks the guide’s replies. The sound isn’t recorded, or sent to us or anyone else. Where your phone or browser can’t do this by itself, as in the web app for now, you type instead.</p>
    <h3>What isn’t in the app</h3>
    <p>The app has no advertising or analytics tools built in.</p>
    <h3>How long it’s kept</h3>
    <p>What you save on your device stays until you delete it or log out. Your account stays until you delete it. Our server deletes your free-session count once its month is over, the list of sessions it counted after 30 days, and its counts of recent requests within about a day.</p>
    <h3>A copy of your data</h3>
    <p>In Settings, choose Download my data. You get one file with your saved chats and cards, calls, account details and settings, as plain text to read or as JSON to take to another service. It’s made on your device. Anyone who has the file can read it, so keep it somewhere private.</p>
    <h2 id="delete-your-account">Delete your account</h2>
    <ol>
      <li><a href="${FACTS.appUrl}${FACTS.logInPath}">Log in</a> to the app. If you logged in more than a few minutes ago, log out and back in first.</li>
      <li>Open Settings, and find Account at the top.</li>
      <li>Tap Delete my account, then tap it again to confirm.</li>
    </ol>
    <p>That deletes your sign-in, your account’s record, your session counts on our server, and everything saved on the device you’re using. The app says your account is deleted only once all of it is done. Another device you’re logged in on keeps what was saved there until you log out on it.</p>
    <p>Backups our providers make can hold what was deleted a little longer: up to 7 days for session counts, and up to 180 days for sign-in details.</p>
    <p>To keep your account and delete only some of it, Settings also has Delete all saved chats, Delete all calls and Delete everything.</p>
    ${privacyContact()}
    <h3>Not emergency help</h3>
    <p>Nobody Gets Me can’t respond to emergencies. If you might be in danger, contact your local emergency number or a crisis line.</p>
  </div>
</section>`,
};

export const termsPage = {
  path: '/terms',
  title: 'Terms',
  description:
    'The terms of service for Nobody Gets Me are being prepared and require legal review.',
  body: () => `
<section class="page-hero" aria-labelledby="terms-title">
  <div class="wrap">
    ${label('Terms')}
    <h1 class="h-page" id="terms-title">Terms of service.</h1>
  </div>
</section>
<section class="chapter section--flush-top">
  <div class="wrap legal">
    <div class="notice" role="note">
      <h2>Our terms are being prepared</h2>
      <p>The terms of service for Nobody Gets Me are still being written and require legal review before they’re published. Nothing on this page is a contract, and we haven’t published refund, cancellation or other commitments yet.</p>
    </div>
    <p>Until the terms are published: Nobody Gets Me is for people aged 18 and over, it isn’t therapy or emergency help, and Plus can’t be bought yet, so nothing is charged.</p>
  </div>
</section>`,
};

export const contactPage = {
  path: '/contact',
  title: 'Contact',
  description: FACTS.contactEmail
    ? 'How to reach Nobody Gets Me, including with questions about your privacy.'
    : 'How to reach Nobody Gets Me. A contact address isn’t available yet.',
  body: () => `
<section class="page-hero" aria-labelledby="contact-title">
  <div class="wrap">
    ${label('Contact')}
    <h1 class="h-page" id="contact-title">Let’s talk.</h1>
  </div>
</section>
<section class="chapter section--flush-top">
  <div class="wrap legal">
    ${
      FACTS.contactEmail
        ? privacyContact()
        : `<div class="notice" role="note">
      <h2>Contact details aren’t available yet</h2>
      <p>We don’t have a public contact address or form ready yet. We’ll add one here as soon as there’s someone ready to read and answer what you send.</p>
    </div>`
    }
    <h2>If you need help now</h2>
    <p>Nobody Gets Me can’t respond to emergencies. If you might be in danger, contact your local emergency number.</p>
    ${HELP_LINES}
    <p class="legal__cta">${startFree('btn btn--primary', 'signup_start')}</p>
  </div>
</section>`,
};
