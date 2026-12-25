/*
 * The homepage: connected chapters on one continuous Obsidian background, with one persistent
 * Thought Field behind them all (field.js), told by one scroll story (story.js). In the order
 * they're written, each with its stretch of the story:
 *
 *   hero, call           0–15%   one text, a hundred theories; or say it out loud
 *   meanings            15–30%   one moment, many possible meanings
 *   facts               30–45%   what you know, and what you might be assuming
 *   process             45–65%   the four stages of a Clarity Session
 *   card                65–85%   the Clarity Card, held on screen while it assembles
 *   pause, philosophy   85–92%   a moment's pause; an AI that helps you think
 *   final call          92–100%  the final call to action, where the story ends
 *   pricing                      after the story
 *
 * data-story-at marks each chapter's landmark (its progress when its top reaches the middle of
 * the screen); data-anchor what the thoughts gather around; data-story-* what else it measures.
 */
import {
  CALL_AFTER,
  clarityCard,
  clarityProcess,
  factDemo,
  fieldLayer,
  label,
  momentChip,
  pause,
  perspectiveSelector,
  pricing,
  voiceCall,
} from '../components.mjs';
import { startFree } from '../layout.mjs';

const STATEMENTS = [
  ['Not therapy.', 'It doesn’t diagnose, treat or assess anyone.'],
  [
    'Not a replacement for professional support.',
    'If things feel heavy, a trained person can help in ways an app can’t.',
  ],
  [
    'It doesn’t know what someone else intends.',
    'It helps you see what you know, and what you might be guessing.',
  ],
  ['It doesn’t decide for you.', 'Every next step is yours to choose, or to leave for later.'],
  [
    'It supports clearer reflection.',
    'The goal is that you trust your own judgment more, not that you need the app more.',
  ],
];

export const home = {
  path: '/',
  title: 'Nobody Gets Me',
  description:
    'One text. A hundred theories. Nobody Gets Me helps you separate what happened from what you think it means, see another perspective, and choose your next step. Clarity before you react.',
  scripts: ['field', 'gl', 'gsap', 'story'],
  bodyClass: 'page-home',
  story: true,
  body: () => `
${fieldLayer()}

<section class="chapter chapter--hero" aria-labelledby="hero-title">
  <div class="wrap hero">
    <h1 class="h-hero hero__title" id="hero-title" data-avoid>One text.<br /><span class="hero__accent">A hundred theories.</span></h1>
    <div class="hero__moment" data-anchor="moment">${momentChip({ className: 'moment--static' })}</div>
    <p class="hero__sub" data-avoid>Clarity before you react.</p>
    <p class="hero__body" data-avoid>Sometimes the hardest part isn’t what happened. It’s everything your mind starts making of it. Nobody Gets Me helps you untangle the facts, explore another perspective, and figure out what feels right to do next.</p>
    <div class="hero__ctas" data-avoid="boxes">
      ${startFree('btn btn--primary btn--lg', 'hero_cta_click')}
      <a class="btn btn--ghost btn--lg" href="/how-it-works" data-track="hero_cta_click">See How It Works</a>
    </div>
    <p class="visually-hidden">Around the message, the thoughts it sets off: did I say something wrong, maybe they’re busy, should I follow up, maybe I’m overthinking, and many more.</p>
  </div>
</section>

<section class="chapter chapter--call" aria-labelledby="call-title">
  <div class="wrap">
    <header class="chapter__head">
      ${label('Talk it out loud')}
      <h2 class="h-section chapter__title" id="call-title">Some things are easier to say than to type.</h2>
      <p class="chapter__lead">When it keeps going round in your head, saying it out loud can slow it down. Start a call and talk it through: the same calm conversation as the chat, one question at a time.</p>
    </header>
    <div class="chapter__stage">${voiceCall()}</div>
    <ol class="call-after">${CALL_AFTER.map(([title, text]) => `<li><h3>${title}</h3><p>${text}</p></li>`).join('')}</ol>
    <div class="call-start">
      ${startFree('btn btn--primary btn--lg')}
      <p class="call-start__note">Calls are part of the free plan. Pick a calm, warm or clear voice.</p>
    </div>
  </div>
</section>

<section class="chapter" aria-labelledby="meanings-title" data-story-at="0.15">
  <div class="wrap">
    <header class="chapter__head">
      ${label('Your mind fills in the gaps')}
      <h2 class="h-section chapter__title" id="meanings-title">One moment. So many possible meanings.</h2>
      <p class="chapter__lead">Pick a situation. Then pick a reading to look at it on its own.</p>
    </header>
    <div class="chapter__stage">${perspectiveSelector({ anchors: true })}</div>
  </div>
</section>

<section class="chapter" aria-labelledby="facts-title" data-story-at="0.3">
  <div class="wrap">
    <header class="chapter__head">
      ${label('What do you actually know?')}
      <h2 class="h-section chapter__title" id="facts-title">What happened isn’t always what you think happened.</h2>
      <p class="chapter__lead">Sort five thoughts about one moment. What you know settles. What you’re assuming stays a possibility. There’s no score, and nothing you choose is saved.</p>
    </header>
    <div class="chapter__stage">${factDemo('home-facts', { anchors: true })}</div>
  </div>
</section>

<section class="chapter" aria-labelledby="process-title" data-story-at="0.45">
  <div class="wrap">
    ${label('Finding a different perspective')}
    ${clarityProcess({ title: 'Less going in circles. More room to think.', anchors: true })}
  </div>
</section>

<section class="chapter" aria-labelledby="card-title" data-story-at="0.65">
  <div class="wrap">
    <header class="chapter__head">
      ${label('The Clarity Card')}
      <h2 class="h-section chapter__title" id="card-title">Leave with a clearer picture.</h2>
      <p class="chapter__lead">Every session ends with a Clarity Card: what happened, what you feel, what you know, what you might be assuming, and the step you choose. It’s yours to save and come back to.</p>
    </header>
    <div class="chapter__stage">${clarityCard({ anchor: true, story: true })}</div>
  </div>
</section>

<section class="chapter chapter--pause" aria-labelledby="pause-title">
  <div class="wrap">
    <div class="pause">
      <h2 class="h-sub pause__title" id="pause-title">You don’t have to react right now.</h2>
      <p class="chapter__lead">You don’t have to respond immediately. You don’t have to solve everything in one conversation. Sometimes a little space is the most useful thing you can give yourself.</p>
      ${pause()}
    </div>
  </div>
</section>

<section class="chapter chapter--philosophy" aria-labelledby="philosophy-title">
  <div class="wrap">
    <div class="philosophy">
      <h2 class="h-statement philosophy__title" id="philosophy-title"><span>An AI that helps you think.</span> <span class="h-statement__accent">Not one that thinks for you.</span></h2>
      <ol class="statements">${STATEMENTS.map(
        ([title, text], index) =>
          `<li data-reveal="${index}" data-story-mark="statement-${index}" data-story-line="0.92"><span class="statements__n">${String(index + 1).padStart(2, '0')}</span><div><strong>${title}</strong><p>${text}</p></div></li>`,
      ).join('')}</ol>
    </div>
  </div>
</section>

<section class="chapter chapter--close" aria-labelledby="final-title" data-story-at="0.92">
  <div class="wrap">
    <div class="resolve" data-anchor="resolve" data-story-end>
      <div class="resolve__moment" data-anchor="resolve-moment" aria-hidden="true"></div>
      <header class="chapter__head resolve__copy">
        <p class="resolve__line">One moment. Fewer theories. A step you chose.</p>
        <h2 class="h-page chapter__title" id="final-title">Before you react, see it from another perspective.</h2>
        <p class="chapter__lead">Start with what’s on your mind. Find a little more room to think.</p>
        <div class="chapter__actions">${startFree('btn btn--primary btn--xl')}</div>
      </header>
    </div>
  </div>
</section>

<section class="chapter chapter--pricing" aria-labelledby="pricing-title">
  <div class="wrap">
    <div class="pricing-preview" data-track-view="pricing_view">
      ${label('Start with a little clarity')}
      <h2 class="h-section pricing-preview__title" id="pricing-title">Start with what you need.</h2>
      ${pricing({ headingLevel: 3 })}
      <p class="pricing__more"><a class="text-link" href="/pricing">See pricing details</a></p>
    </div>
  </div>
</section>
`,
};
