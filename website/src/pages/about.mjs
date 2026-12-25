import { finalCta, label } from '../components.mjs';

/** One centred chapter of the story: a label, a title, one statement and a paragraph. */
const chapter = ({ id, kicker, title, statement, body }) => `
<section class="chapter" aria-labelledby="${id}">
  <div class="wrap chapter-block">
    ${label(kicker)}
    <h2 class="h-section chapter__title" id="${id}">${title}</h2>
    <p class="big-quote">${statement}</p>
    <p class="copy">${body}</p>
  </div>
</section>`;

export const about = {
  path: '/about',
  title: 'About',
  description:
    'Nobody Gets Me is built for the moments that stay with you: room to understand what happened before deciding what to do. Not therapy, and never a substitute for your own judgment.',
  scripts: ['field'],
  body: () => `
<section class="page-hero" aria-labelledby="about-title">
  <div class="wrap">
    ${label('About')}
    <h1 class="h-page" id="about-title">Built for the moments that stay with you.</h1>
    <p class="hero__body">Sometimes you don’t need someone to tell you what to do. You need room to understand what happened.</p>
  </div>
</section>

${chapter({
  id: 'a-problem',
  kicker: 'The problem',
  title: 'The moment is small. The weight of it isn’t.',
  statement: 'A short reply. A message left on read. <em>A plan that falls through.</em>',
  body: 'These moments rarely come with an explanation, so we write one ourselves, often late at night, often more than once. We reread messages, draft replies we don’t send, ask friends what they think, and still come back to the same loop. The hard part usually isn’t knowing what happened. It’s untangling it from everything we fear it might mean.',
})}

${chapter({
  id: 'a-why',
  kicker: 'Why we exist',
  title: 'A place to slow the moment down.',
  statement: 'A calm place to say what happened, <em>in your own words, before you react.</em>',
  body: 'It helps you notice what you’re feeling and what matters to you, separate what you know from what you might be assuming, consider other ways to read the situation, and choose a next step, if you want one. Each session ends with a Clarity Card you can keep: a short, honest picture of where you’ve landed.',
})}

${chapter({
  id: 'a-tech',
  kicker: 'On technology',
  title: 'Technology that steps back.',
  statement:
    'The best thing an AI can do here is help you think, <em>then get out of the way.</em>',
  body: 'It doesn’t have a name or a persona. It doesn’t try to keep you talking. It doesn’t claim to know what someone else meant, and it doesn’t label anyone. It asks one question at a time, offers possibilities rather than answers, and every session comes to a close with your card.',
})}

${chapter({
  id: 'a-agency',
  kicker: 'Your choices',
  title: 'Every choice stays with you.',
  statement:
    'Feelings, needs, facts and possible readings are suggestions. <em>You can change any of them.</em>',
  body: 'When it comes to what to do next, you might ask, wait, say how it affected you, set a boundary, let it go, or keep reflecting. Nobody Gets Me can help you find the words for the one you choose. It never chooses for you, and it never sends anything on your behalf.',
})}

${chapter({
  id: 'a-care',
  kicker: 'Building with care',
  title: 'Built carefully, because people use it when things feel hard.',
  statement: 'Nobody Gets Me is not therapy, <em>and it isn’t emergency help.</em>',
  body: 'If someone writes about being in danger or wanting to harm themselves, the app stops the session and shows free help lines instead. If someone describes being hurt, threatened or controlled, it says plainly that it isn’t okay, and doesn’t offer “other perspectives” on it. There are no streaks, no scores and nothing designed to make you come back for the sake of it. You can delete what you’ve saved, or your account, at any time.',
})}

${finalCta({
  headline: 'Before you react, see it from another perspective.',
  body: 'Start with what’s on your mind. Find a little more room to think.',
})}
`,
};
