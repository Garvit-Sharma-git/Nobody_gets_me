import { PRIVACY_CONTACT_EMAIL } from '@/domain/privacy/contact';

/**
 * The in-app privacy notice, the short form of the privacy policy published at
 * nobodygetsmee.com/privacy (effective December 27, 2026); keep the two saying the same thing.
 * It describes the product as built, for the US and the UK, and should still be reviewed by a
 * lawyer (US state privacy and consumer health data laws, UK GDPR).
 *
 * Bump PRIVACY_NOTICE_VERSION whenever the meaning changes: it's the version people agree to from
 * then on. Someone who already agreed isn't asked again for that alone (the owner's decision);
 * only moving CONSENT_STILL_VALID_FROM up, for a real update to the policy or the terms, asks
 * everyone who agreed to an older one to agree again, once, after they log in.
 */
export const PRIVACY_NOTICE_VERSION = '2026-12-29.1';

/** The oldest notice whose agreement still counts: the first published policy. */
export const CONSENT_STILL_VALID_FROM = '2026-12-28.1';

const VERSION = /^(\d{4}-\d{2}-\d{2})\.(\d+)(-draft)?$/;

/**
 * Whether `version` is `minimum` or a later notice. Versions are a date, a number for that day,
 * and "-draft" for one that was never published, which comes before the published one.
 */
export function noticeAtLeast(version: string, minimum: string): boolean {
  const a = VERSION.exec(version);
  const b = VERSION.exec(minimum);
  if (!a || !b) {
    // Not a version the app writes: it counts only as exactly that notice.
    return version === minimum;
  }
  if (a[1] !== b[1]) {
    return a[1] > b[1];
  }
  if (a[2] !== b[2]) {
    return Number(a[2]) > Number(b[2]);
  }
  return !a[3] || Boolean(b[3]);
}

export type NoticeSection = { title: string; paragraphs: string[] };

export const PRIVACY_NOTICE: NoticeSection[] = [
  {
    title: 'The short version',
    paragraphs: [
      'What you write is used only to help you think it through. Cards you save stay on this phone, encrypted. If you turn on your history on every device, they’re also kept with your account, encrypted so only you can read them. You can delete them, or everything, at any time.',
    ],
  },
  {
    title: 'Your account',
    paragraphs: [
      'To use the app you create an account with your email and a password, or with Google. Accounts are run by Google Firebase, our backend provider, which stores your email, a scrambled form of your password that can’t be read back, and when you confirmed you’re 18 or older.',
      'If you sign in with Google, Google shares your email address with us, along with your name and profile picture, which we don’t use.',
      'We ask for your birth month and year once, at sign-up, to check that the app fits your age, and for the day only when the month and year can’t settle it. Only the outcome is kept, never the date itself. If you’re under 18 and already have an account, that outcome is kept with it, so the app stays closed, until you delete the account.',
      'Your account also keeps how you set up the app, so you don’t have to do it again after logging out or on another phone: which version of this notice you agreed to and when, whether and when you finished setting up, the kinds of situations you picked, how you said you like to be helped, a few settings (the call voice, soft sounds, the pause animal, and whether to offer revisit reminders), and, if you asked for Plus on our website, when you asked, so we know who would like it. You can change the settings in Settings, and Delete everything removes all of these. This record never holds anything you write in a session.',
      'Your saved chats and calls stay only on this phone, unless you turn on your history on every device in Settings. Then they’re encrypted on your phone, with a key only you hold, before they’re stored with your account in Google Firebase. We can’t read them, and neither can Google. To open them on another device you enter your recovery key; if you lose it, nobody can recover them, so you can start over without them. Turning it off, or Delete everything, removes them from your account.',
      'Logging out deletes your saved chats and calls from this phone. You can delete your account at any time in Settings. That deletes your sign-in, your account’s record, your history on every device and your session counts, and clears this phone. The app says it’s deleted only once all of that is done.',
    ],
  },
  {
    title: 'What we collect',
    paragraphs: [
      'What you write in a session: the situation, your answers, and any message you ask for help with.',
      'What you say on a call, as a written transcript.',
      'If you add a photo, such as a screenshot of messages, the words your phone reads in it. The photo itself isn’t collected.',
      'The cards you choose to save, with the chat each came from, and any feedback you send about a response.',
      'Basic technical information such as your device type and app version. This never includes what you write.',
    ],
  },
  {
    title: 'Which AI reads your words',
    paragraphs: [
      'To create your session, what you write is sent through our server to Anthropic, the company that makes the Claude AI models. Anthropic processes it under its commercial terms, which don’t allow it to train its models on your words. It normally deletes them within 30 days, but can keep them for up to two years if its safety checks flag them.',
      'Our server runs on Cloudflare. It passes your words to Anthropic without keeping them. It keeps only counts for your account: how many of your free sessions and replies you’ve used, and how many requests you’ve made.',
      'Before anything is sent, the app hides the names, street addresses, email addresses, phone and account numbers, web links and social handles it can find, yours and other people’s. The AI sees “Person 1” in place of a name, and your phone puts the name back in the answer. It can’t find everything, such as a rare name, a workplace or a town, so leave out anything you’d rather not share.',
    ],
  },
  {
    title: 'Where it’s kept',
    paragraphs: [
      'Sessions you don’t save are kept only in memory and disappear when you close them.',
      'Calls are different: each call’s transcript is saved to History, encrypted on this phone.',
      'Cards you save, and the chats they came from, are encrypted and stored on this phone. You can add an app lock in Settings.',
      'In the web app, saved cards, chats and calls are encrypted in your browser’s storage on this device, under a key made there that can’t be taken out of it. Logging out removes them.',
      'With your history on every device turned on, your saved chats and calls are also stored with your account, encrypted end to end: only your devices, with your recovery key, can open them.',
      'We never sell your information or use it for advertising.',
    ],
  },
  {
    title: 'Talking instead of typing',
    paragraphs: [
      'If you choose to talk instead of type, with the mic in a chat or on a call, your phone turns the sound from your microphone into text by itself. The sound isn’t sent to us or to anyone else.',
      'Where your phone or browser can’t do that by itself, you type instead. On a call, the guide’s lines are spoken by a voice on your device, or shown on screen if it has none.',
      'Your voice is never recorded or saved, by the app or by our server. Words you say with the mic go into the message box, for you to check before you send them. Each call’s transcript is kept so you can look back, and you can delete any call, or all of them, in Settings.',
    ],
  },
  {
    title: 'Photos',
    paragraphs: [
      'If you add a photo, such as a screenshot of messages, your phone reads the words in it, on the phone itself. Nothing in the photo is sent anywhere to do this.',
      'The words go into the message box, where you can check and change them before you send them, and then they’re handled like anything else you write. The photo itself is never uploaded or kept: the app’s copy is deleted as soon as its words are read.',
    ],
  },
  {
    title: 'How long it’s kept',
    paragraphs: [
      'What you save on this phone stays until you delete it or log out.',
      'Your account and its record stay until you delete your account.',
      'Our server deletes your free-session count once its month is over, the list of sessions it counted after 30 days, and its counts of recent requests within about a day.',
      'When something is deleted from our server, a backup our provider Cloudflare makes can hold it for up to 7 more days. Google can take up to 180 days to remove a deleted sign-in from its backups.',
    ],
  },
  {
    title: 'Where in the world',
    paragraphs: [
      'The companies that run our accounts, our server and the AI work in the United States and other countries. If you’re in the UK, your account details and what you write in a session leave the UK.',
    ],
  },
  {
    title: 'Your choices',
    paragraphs: [
      'You can edit or delete any card or call, delete everything, or delete your account, in Settings.',
      'You can download a copy of everything kept about you: Settings, Your data, Download my data. The file is made on your phone and isn’t encrypted, so keep it somewhere only you can open.',
      'You can withdraw your consent at any time. The app can’t start new sessions without it, and you can delete your saved cards instead.',
      'Depending on where you live, you may have more rights, such as asking what we hold about you. In the UK, you can also complain to the Information Commissioner’s Office.',
    ],
  },
  {
    title: 'Questions and requests',
    paragraphs: [
      PRIVACY_CONTACT_EMAIL
        ? `For anything about your privacy, including a copy or deletion of your information, write to ${PRIVACY_CONTACT_EMAIL} from the email you signed up with. We answer within one month. The full privacy policy is at nobodygetsmee.com/privacy.`
        : 'There’s no address for privacy questions yet. Until there is, you can download or delete everything yourself in Settings.',
    ],
  },
  {
    title: 'Not emergency help',
    paragraphs: [
      'Nobody Gets Me can’t respond to emergencies. If you might be in danger, contact your local emergency number or a crisis line. “Need help now?” in Settings shows free lines for your region, any time.',
    ],
  },
  {
    title: 'Age',
    paragraphs: ['Nobody Gets Me is only for people aged 18 and over.'],
  },
];
