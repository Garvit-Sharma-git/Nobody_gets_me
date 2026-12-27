import { finalCta, label } from '../components.mjs';

/** One centred chapter of the story: a label, a title and one statement. */
const chapter = ({ id, kicker, title, statement }) => `
<section class="chapter" aria-labelledby="${id}">
  <div class="wrap chapter-block">
    ${label(kicker)}
    <h2 class="h-section chapter__title" id="${id}">${title}</h2>
    <p class="big-quote">${statement}</p>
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
    <p class="hero__body">Not advice. Room to see your own thinking.</p>
  </div>
</section>

${chapter({
  id: 'a-problem',
  kicker: 'The problem',
  title: 'The moment is small. The weight of it isn’t.',
  statement: 'A short reply. A message left on read. <em>A plan that falls through.</em>',
})}

${chapter({
  id: 'a-why',
  kicker: 'Why we exist',
  title: 'A place to slow the moment down.',
  statement: 'Say what happened. <em>See what you know, what you’re guessing, and why.</em>',
})}

${chapter({
  id: 'a-tech',
  kicker: 'On technology',
  title: 'Technology that steps back.',
  statement:
    'The best thing an AI can do here is help you think, <em>then get out of the way.</em>',
})}

${chapter({
  id: 'a-agency',
  kicker: 'Your choices',
  title: 'Every choice stays with you.',
  statement:
    'Feelings, needs, facts and possible readings are suggestions. <em>You can change any of them.</em>',
})}

${chapter({
  id: 'a-care',
  kicker: 'Building with care',
  title: 'Built carefully, because people use it when things feel hard.',
  statement:
    'Not therapy, and not emergency help. <em>If things feel unsafe, it shows free help lines.</em>',
})}

${finalCta({
  headline: 'Before you react, see it from another perspective.',
  body: 'Start with what’s on your mind.',
})}
`,
};
