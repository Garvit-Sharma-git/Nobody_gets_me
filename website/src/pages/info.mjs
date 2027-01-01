/**
 * Pricing, FAQ, Privacy, Terms and Contact. Every product and privacy statement here was checked
 * against the app's code and the live web app; anything that couldn't be verified is left out, as
 * docs/website.md explains.
 */
import { faqGroup, label, pricing } from '../components.mjs';
import { FACTS } from '../facts.mjs';

const EMAIL = `<a href="mailto:${FACTS.contactEmail}">${FACTS.contactEmail}</a>`;

/** The effective date, under each legal page's headline. */
const effective = (date) => `<p class="hero__body">Effective ${date}.</p>`;

/** One section of a legal page: a heading, an optional line, and a short list. */
const section = (title, items, lead = '') => `<section class="legal__section">
      <h2>${title}</h2>${lead ? `\n      <p>${lead}</p>` : ''}
      <ul>${items.map((item) => `\n        <li>${item}</li>`).join('')}
      </ul>
    </section>`;

const HELP_LINES = `<ul class="help-lines">
  <li><strong>United States:</strong> call or text <a href="tel:988">988</a> (988 Lifeline), text HOME to <a href="sms:741741">741741</a> (Crisis Text Line), or call <a href="tel:911">911</a> in an emergency.</li>
  <li><strong>United Kingdom:</strong> call <a href="tel:116123">116 123</a> (Samaritans), text SHOUT to <a href="sms:85258">85258</a> (Shout), or call <a href="tel:999">999</a> in an emergency.</li>
  <li><strong>Anywhere else:</strong> <a href="https://findahelpline.com" rel="noopener">findahelpline.com</a> lists free, confidential lines near you.</li>
</ul>`;

export const pricingPage = {
  path: '/pricing',
  title: 'Pricing',
  description: `Try it free: ${FACTS.freeSessions} Clarity Sessions, by chat or call, and your saved Clarity Cards. Plus, at ${FACTS.monthly} a month or ${FACTS.yearly} a year, isn’t available to buy yet.`,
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
      `<p>One conversation about one situation, from what happened to a Clarity Card. By chat or on a call. A session counts toward your ${FACTS.freeSessions} free sessions as soon as the guide first replies in it.</p>`,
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
      '<p>Yes. Saving keeps the card together with the conversation it came from, so you can look back at it. In the web app, saved cards stay in your browser’s storage on your device. If you turn on your history on every device, they’re also kept with your account, encrypted on your device first so only you can open them. Logging out removes them from that device.</p>',
    ],
  ],
  privacy: [
    [
      'What happens to my conversations?',
      '<p>A conversation you don’t save is kept only while the app is open. To write each reply, what you type is sent through our server to Anthropic, the company that makes the Claude AI models. Our server passes it on without storing it, after the app has hidden the names, street addresses, email addresses, phone numbers, web links and social handles it found.</p>',
    ],
    [
      'Who can access my information?',
      '<p>Your saved cards stay on your device, unless you turn on your history on every device, which stores them with your account, encrypted so only you can read them. Our account system (Google Firebase) keeps your sign-in details, such as your email address, and that you confirmed you’re 18 or older; our server keeps counts linked to your account, such as how many of your free sessions you’ve used. What you write goes to Anthropic to create replies, with the names and addresses the app can find hidden first. If you choose to talk instead of type, your phone turns your voice into text by itself, without sending the sound anywhere.</p>',
    ],
    [
      'Can I delete my information?',
      '<p>Yes. In Settings you can delete all saved chats, all calls, everything on your device, or your account. Deleting your account also removes your account record, any history kept with your account, and your session counts from our server. The steps are on the <a href="/privacy#delete-your-account">Privacy page</a>.</p>',
    ],
    [
      'Can I get a copy of my information?',
      '<p>Yes. In Settings, choose Download my data. You get one file with your saved chats and cards, calls, account details and settings, to read or to take to another service. It’s made on your device.</p>',
    ],
    [
      'Is my information used to train AI models?',
      '<p>Anthropic processes what you write under its commercial terms, which don’t allow it to train its models on your words. Your voice stays on your device. Our <a href="/privacy">privacy policy</a> sets out who handles what.</p>',
    ],
  ],
  pricing: [
    [
      'What is included in Free?',
      `<p>${FACTS.freeSessions} Clarity Sessions, once, by chat or call. A free chat goes up to ${FACTS.freeReplies} replies before its Clarity Card, and a free call lasts up to ${FACTS.freeCallMinutes} minutes. Your saved Clarity Cards and crisis resources are never locked.</p>`,
    ],
    [
      'What does Plus include?',
      `<p>Plus will include everything in Free and more Clarity Sessions, for ${FACTS.monthly} a month or ${FACTS.yearly} a year. It isn’t available to buy yet.</p>`,
    ],
    [
      'How do subscriptions work?',
      '<p>There are no subscriptions yet: Plus can’t be bought, and nothing is charged anywhere in the app. Your free sessions are a one-time start and don’t renew. Once they’re used, your saved cards and help lines stay open.</p>',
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

const PRIVACY = [
  section('The short version', [
    'What you write is used only to help you think it through. Our server passes it on to the AI without keeping it.',
    'We don’t sell or rent your information, and there are no ads. The app has no analytics or tracking tools. This website counts visits with Google Analytics, only if you allow it.',
    'Your saved chats and calls stay on your device, encrypted, unless you turn on your history on every device. Then they’re encrypted on your device before they’re stored with your account.',
    'You can delete any of it, or your whole account, in Settings.',
  ]),
  section(
    'Who we are',
    [
      `To ask about this policy or your information, email ${EMAIL}.`,
      'In the app, you can read our shorter privacy notice when you sign up and at any time in Settings.',
    ],
    'Nobody Gets Me (“we”, “us”) runs this website and the Nobody Gets Me web app. This policy covers both.',
  ),
  section('What we collect, and why', [
    '<strong>Your account.</strong> Your email address and a scrambled form of your password that can’t be read back. If you sign in with Google, Google shares your email address with us, along with your name and profile picture, which we don’t use. We use these to create your account and sign you in.',
    '<strong>Your age, as an outcome.</strong> We ask for your birth month and year once, at sign-up (and the day only if you’d turn 18 that month), and keep only whether you’re 18 or older and when you confirmed it. If you already have an account and are under 18, that outcome is kept with it, so the app stays closed, until the account is deleted.',
    '<strong>How you set up the app.</strong> Which version of the privacy notice you agreed to and when, when you saw that the app isn’t emergency help, whether you finished setting up, the kinds of situations you picked, how you like to be helped, and a few settings (the call voice, sounds, the pause animal, revisit reminders). They’re kept with your account so you don’t set up again on another device. This record never holds anything you write.',
    '<strong>A request for Plus, only if you make one.</strong> If you tap Request for Plus on the pricing page, your account keeps when you asked, so we know who would like Plus when it’s ready. Nothing is charged, and Delete everything removes it.',
    '<strong>What you write or say in a session.</strong> The situation, your answers, and any message you ask for help with, or, on a call, what you say, as text. We use it only to create the guide’s replies and your Clarity Card. Before anything is sent, the app hides the names, street addresses, email addresses, phone and account numbers, web links and social handles it can find, yours and other people’s; the AI sees “Person 1” in place of a name, and your device puts the name back. It can’t find everything, such as a rare name, a workplace or a town.',
    '<strong>Your voice.</strong> If you talk instead of type, your device turns the sound from your microphone into text by itself, and a voice on your device speaks the guide’s lines. The sound isn’t sent to us or to anyone else. Where your device can’t do this by itself, as in the web app for now, you type instead.',
    '<strong>Saved chats and calls.</strong> Cards you save, with the conversation each came from, call transcripts, and any feedback you leave on a response. These stay on your device, encrypted: on a phone in its secure storage, and in the web app in your browser, under a key made there that can’t be taken out of it. Logging out removes them from that device.',
    '<strong>History on every device, only if you turn it on.</strong> Your saved chats and calls, encrypted on your device, stored with your account so your other devices can open them.',
    '<strong>Usage counts.</strong> Linked to your account ID: how many free sessions you’ve used, how many replies each free session has had, a random ID for each session, and how many requests you’ve made recently and in all. We use these to run the free trial and keep the service from being misused. They never include what you write.',
    '<strong id="analytics">Visits to this website, only if you allow it.</strong> The website asks before it counts your visit. If you choose Allow, Google Analytics sets cookies in your browser and tells us which pages were opened, which buttons and examples were used, roughly where visitors are (country and city, from an IP address Google doesn’t keep), and the kind of browser and device. It never includes anything you type, and the app isn’t counted at all. If you choose No thanks, nothing is loaded from Google. Your answer is kept only in your browser, and “Analytics choices” at the foot of every page changes it at any time.',
    '<strong>Technical details.</strong> Like any online service, our providers handle details such as your IP address and browser or device type to deliver and protect the service. When something goes wrong, our server logs only the kind of problem, never what you wrote.',
  ]),
  section('What we don’t collect', [
    'No analytics or tracking tools in the app, and no advertising anywhere. This website counts visits only if you allow it.',
    'No birth date, only whether you’re 18 or older.',
    'No recordings. Your voice is never recorded or kept, by the app or by our server.',
    'Nothing you write is kept on our server. It’s passed to the AI and let go.',
    'We don’t sell or rent your information, or use it for advertising.',
  ]),
  section(
    'Who handles it for us',
    [
      '<strong>Google Firebase</strong> runs accounts and sign-in, keeps your account’s record, and stores your encrypted history if you turn it on.',
      '<strong>Cloudflare</strong> runs our server, which checks your sign-in, keeps the usage counts, and passes your words on to the AI.',
      '<strong>Anthropic</strong>, the company that makes the Claude AI models, writes the guide’s replies and your Clarity Card. It processes what you write under its commercial terms, which don’t allow it to train its models on your words. It normally deletes them within 30 days, but can keep them for up to two years if its safety checks flag them.',
      '<strong>Google Analytics</strong> counts visits to this website, only for visitors who allow it. Its advertising features are switched off.',
      'We’ve also set up Cartesia, a speech company, for calls and voice typing, but it’s switched off: nothing you say is sent to it. If we turn it on, we’ll update this policy and the app will ask you to agree again.',
    ],
    'Each handles what it receives under its own terms. These companies are based in the United States, and your information is processed there and wherever they run their services.',
  ),
  section('Our lawful bases (UK)', [
    '<strong>Contract:</strong> to give you the account and the service you asked for.',
    '<strong>Explicit consent:</strong> for anything you share about your feelings or wellbeing. You give it when you agree to the privacy notice, and you can withdraw it at any time in Settings. The app can’t start new sessions without it.',
    '<strong>Consent:</strong> for counting your visit to this website with Google Analytics. You give it with Allow, and withdraw it with “Analytics choices” at the foot of any page.',
    '<strong>Legitimate interests:</strong> to keep the service secure and working, such as request limits and the free trial’s counts.',
  ]),
  section('How long we keep it', [
    'A chat you don’t save is kept only in memory while the app is open. “New chat” and Done clear it.',
    'Saved chats and calls stay on your device until you delete them, log out, or delete your account.',
    'History on every device is kept until you turn it off, choose Delete everything, or delete your account. When you delete one entry, only an unreadable name is left, so your other devices know it’s gone.',
    'Your account and its record are kept until you delete your account. Delete everything clears your setup, settings and any request for Plus from it, and keeps only whether you’re 18 or older.',
    'The free trial’s counts are kept until you delete your account, because the trial is once per account. The reply count for each trial session goes after 30 days, the list of other counted sessions after 30 days, and counts of recent requests within about a day.',
    'If you allow analytics on this website, Google Analytics keeps what it counted about your visits for 2 months, and its cookies last up to two years unless you choose No thanks or clear them.',
    'Backups our providers make can hold what was deleted a little longer: up to 7 days for our server’s counts, and up to 180 days for sign-in details.',
  ]),
  section('Your choices and rights', [
    'In Settings you can change your setup and settings, edit or delete any card or call, delete all saved chats or calls, delete everything, withdraw consent, download a copy of your data (Download my data: one file, made on your device), or delete your account.',
    'Deleting your account removes your history kept with your account, your usage counts, your account’s record and then the account itself, and clears that device.',
    `You can also email ${EMAIL} to ask for a copy of what we hold about you, to correct it, or to delete it. We may need to check it’s you first.`,
    'In the UK, you also have the right to restrict or object to how we use your information, and to complain to the Information Commissioner’s Office (<a href="https://ico.org.uk" rel="noopener">ico.org.uk</a>).',
    'In the US, depending on your state, you may have the right to know what we hold, and to access, correct or delete it. We don’t sell your information or share it for targeted advertising, so there’s nothing to opt out of. Using your rights never changes how the app treats you.',
  ]),
  section('Only for adults', [
    'Nobody Gets Me is only for people aged 18 and over.',
    'Sign-up asks for your birth month and year before any email address. Anyone under 18 can’t go on, and a Google account that sign-in has just made for them is deleted and signed out.',
    `If you think someone under 18 is using Nobody Gets Me, email ${EMAIL}.`,
  ]),
  section('Safety', [
    'What you write is checked on your device before anything is sent. If it suggests you might be in danger, the app stops and shows free help lines instead. Our server checks again.',
    'If you describe being hurt, threatened or controlled, the guide says so plainly and points to help.',
    'Help lines are always free to reach, in Settings under “Need help now?”.',
    'Nobody Gets Me can’t respond to emergencies. If you might be in danger, contact your local emergency number.',
  ]),
  section('Security', [
    'Everything between the app, our server and our providers travels over encrypted connections (HTTPS).',
    'Our server checks your sign-in on every request, answers only accounts whose email is confirmed and whose record says 18 or older, and opens listening only with a single-use ticket.',
    'History on every device is end to end encrypted: it’s sealed on your device with a key that only your devices and your recovery key can open. We can’t read it, and neither can Google. If you lose your recovery key, nobody can recover your history.',
    'Saved chats and calls are encrypted on your device, in the web app too. Anyone who can use your device while you’re logged in can still open the app, so on a shared computer, log out when you’re done. On a phone, you can add an app lock in Settings.',
    'No service can promise perfect security. If you find a problem, please tell us.',
  ]),
  `<section class="legal__section" aria-labelledby="delete-your-account">
    <h2 id="delete-your-account">Delete your account</h2>
    <ol>
      <li><a href="${FACTS.appUrl}${FACTS.logInPath}">Log in</a> to the app. If you logged in more than a few minutes ago, log out and back in first.</li>
      <li>Open Settings, and find Account at the top.</li>
      <li>Tap Delete my account, then tap it again to confirm.</li>
    </ol>
    <p>That deletes your history kept with your account, your sign-in, your account’s record, your counts on our server, and everything saved on the device you’re using. The app says your account is deleted only once all of it is done. Another device you’re logged in on keeps what was saved there until you log out on it.</p>
    <p>To keep your account and delete only some of it, Settings also has Delete all saved chats, Delete all calls and Delete everything.</p>
  </section>`,
  section('Changes to this policy', [
    'If we change this policy, we’ll update it here and change the date at the top.',
    'If a change matters to how your information is handled, the app will ask you to agree again.',
  ]),
  section('Contact', [
    `Email ${EMAIL} with any question or request about your information, from the email you signed up with if it’s about your account. We answer within one month.`,
  ]),
];

export const privacyPage = {
  path: '/privacy',
  title: 'Privacy',
  description:
    'The Nobody Gets Me privacy policy: what we collect and why, who handles it (Firebase, Cloudflare, Anthropic), how long it’s kept, and your rights.',
  body: () => `
<section class="page-hero" aria-labelledby="privacy-title">
  <div class="wrap">
    ${label('Privacy policy')}
    <h1 class="h-page" id="privacy-title">Your thoughts deserve to be handled with care.</h1>
    ${effective(FACTS.privacyEffective)}
  </div>
</section>
<section class="chapter section--flush-top">
  <div class="wrap legal">
    ${PRIVACY.join('\n    ')}
  </div>
</section>`,
};

const TERMS = [
  section('Agreeing to these terms', [
    'These terms are between you and Nobody Gets Me (“we”, “us”), and cover this website and the Nobody Gets Me web app.',
    'By creating an account or using Nobody Gets Me, you agree to them and to our <a href="/privacy">privacy policy</a>. If you don’t agree, please don’t use it.',
  ]),
  section('Only for adults', [
    'You must be 18 or older to use Nobody Gets Me. By using it, you confirm you are.',
    'We may close an account that we learn belongs to someone under 18.',
  ]),
  section('What Nobody Gets Me is', [
    'A tool for thinking a situation through. It helps you notice what you feel and need, separate what you know from what you might be assuming, consider other ways to see it, and choose your own next step. Each session ends at a Clarity Card.',
  ]),
  section('What it isn’t', [
    'It isn’t therapy or counseling, and it isn’t medical, mental health, legal, financial or other professional advice. It doesn’t diagnose, treat or assess anyone.',
    'It isn’t for emergencies. It can’t respond to one or contact anyone for you. If you might be in danger, call 911 in the US or 999 in the UK, or a crisis line such as <a href="tel:988">988</a> in the US or Samaritans on <a href="tel:116123">116 123</a> in the UK. Settings → “Need help now?” shows free lines for your region at any time.',
    'It isn’t a friend or a companion, or a stand-in for the people in your life.',
  ]),
  section('The AI can be wrong', [
    'The guide’s replies, perspectives and Clarity Cards are written by AI. They can be wrong, incomplete, or not fit your situation.',
    'They’re possibilities to consider, never facts about you or anyone else.',
    'You make every decision, and what you choose to do or say is up to you. Nothing is ever sent to anyone on your behalf.',
  ]),
  section('The free trial and Plus', [
    `Every account gets ${FACTS.freeSessions} free Clarity Sessions, once, by chat or call. They don’t renew. A session counts as soon as the guide first replies in it.`,
    `A free chat goes up to ${FACTS.freeReplies} replies before its Clarity Card. A free call lasts up to ${FACTS.freeCallMinutes} minutes.`,
    'Our server keeps the count, and limits how many requests any account can make, so the service keeps working for everyone.',
    `Plus (${FACTS.monthly} a month or ${FACTS.yearly} a year) isn’t available to buy yet, and nothing is charged. We’ll update these terms with its billing, renewal and cancellation before it goes on sale.`,
    'Saved Clarity Cards and help lines are never locked.',
  ]),
  section(
    'Using it fairly',
    [
      'use it for anything unlawful;',
      'use it to harass, threaten, stalk, deceive or harm anyone, or to plan to;',
      'try to get around the free trial, request limits or safety checks, including by making extra accounts;',
      'scrape, copy, overload, probe or disrupt the service or our server, or reach it in ways we don’t offer;',
      'try to make the AI produce harmful content;',
      'use someone else’s account, or let someone under 18 use yours.',
    ],
    'Please don’t:',
  ),
  section('Your content', [
    'What you write and say, and your Clarity Cards, are yours.',
    'You let us, and the providers named in our privacy policy, process it only to provide the service to you: to write replies, make your card, turn speech into text, and keep your history if you turn that on.',
    'Please share only what you need about other people. The app removes email addresses and phone numbers it can find.',
  ]),
  section('Our part', [
    'The website, the app, their design and the guide’s wording belong to Nobody Gets Me. You may use them for your own personal use, under these terms.',
  ]),
  section('Your account, and ending it', [
    'Keep your sign-in details to yourself. You’re responsible for what’s done with your account.',
    'You can stop using Nobody Gets Me at any time, and delete your account in Settings.',
    'We may suspend or close an account that breaks these terms, abuses the service, or puts others at risk. Where we reasonably can, we’ll tell you why.',
  ]),
  section('Changes and availability', [
    'Nobody Gets Me is new and still changing. Features may be added, changed or removed, and the service may sometimes be unavailable, or may stop.',
    'In the web app, saved chats and calls live in your browser. Clearing your browser’s data, or logging out, removes them from that device.',
  ]),
  section('Disclaimers', [
    'Nobody Gets Me is provided “as is” and “as available”. To the extent the law allows, we make no warranties of any kind, express or implied, including that it’s fit for a particular purpose.',
    'We don’t promise that it will always be available or free of errors, or that its replies will be accurate, complete or right for you.',
  ]),
  section('Limitation of liability', [
    'To the extent the law allows, we aren’t liable for indirect, incidental, special or consequential losses, for lost data, or for decisions you make or actions you take based on the service.',
    'To the extent the law allows, our total liability for any claim is limited to the greater of what you paid us in the 12 months before it and US$50.',
    'Nothing in these terms limits anything the law doesn’t allow to be limited, such as liability for death or personal injury caused by negligence, or for fraud, or your statutory rights as a consumer.',
  ]),
  section('Changes to these terms', [
    'If we change these terms, we’ll update them here and change the date at the top. If a change is significant, we’ll let you know in the app or by email before it takes effect.',
    'If you keep using Nobody Gets Me after a change takes effect, the new terms apply.',
  ]),
  section('Contact', [`Email ${EMAIL}.`]),
];

export const termsPage = {
  path: '/terms',
  title: 'Terms',
  description:
    'The Nobody Gets Me terms of service: who it’s for, what it is and isn’t, the free trial, fair use, your content, and our responsibilities.',
  body: () => `
<section class="page-hero" aria-labelledby="terms-title">
  <div class="wrap">
    ${label('Terms')}
    <h1 class="h-page" id="terms-title">Terms of service.</h1>
    ${effective(FACTS.termsEffective)}
  </div>
</section>
<section class="chapter section--flush-top">
  <div class="wrap legal">
    ${TERMS.join('\n    ')}
  </div>
</section>`,
};

export const contactPage = {
  path: '/contact',
  title: 'Contact',
  description:
    'How to reach Nobody Gets Me: email us with feedback, privacy requests, safety concerns, or anything that isn’t working.',
  body: () => `
<section class="page-hero" aria-labelledby="contact-title">
  <div class="wrap">
    ${label('Contact')}
    <h1 class="h-page" id="contact-title">Let’s talk.</h1>
    <p class="hero__body">Feedback, privacy requests, safety concerns, or something that isn’t working.</p>
  </div>
</section>
<section class="chapter section--flush-top">
  <div class="wrap legal">
    <p class="legal__cta"><a class="btn btn--primary btn--lg contact__email" href="mailto:${FACTS.contactEmail}">${FACTS.contactEmail}</a></p>
    <h2>If you need help now</h2>
    <p>Nobody Gets Me can’t respond to emergencies. If you might be in danger, contact your local emergency number.</p>
    ${HELP_LINES}
  </div>
</section>`,
};
