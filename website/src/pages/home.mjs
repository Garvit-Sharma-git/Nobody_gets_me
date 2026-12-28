/*
 * The homepage: connected chapters on one continuous sheet of warm paper, with one persistent
 * Thought Field behind them all (field.js), told by one scroll story (story.js). In the order
 * they're written, each with its stretch of the story:
 *
 *   hero, call           0–12%   say it out loud, see it clearly: a call in the phone; then a whole call
 *   session             12–40%   a session, in the phone: six moments of the app, held on screen
 *   meanings            40–52%   one moment, many possible meanings
 *   facts               52–64%   what you know, and what you might be assuming
 *   card                64–85%   the Clarity Card, held on screen while it assembles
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
  factDemo,
  fieldLayer,
  heroCall,
  label,
  pause,
  perspectiveSelector,
  pricing,
  session,
  voiceCall,
} from '../components.mjs';
import { FACTS } from '../facts.mjs';
import { appLink, startFree } from '../layout.mjs';

export const STATEMENTS = [
  'Not therapy.',
  'Not a friend, a coach or a judge.',
  'It doesn’t know what someone else intends.',
  'It doesn’t decide for you.',
  'It ends. No streaks, no check-ins, nothing pulling you back.',
  'It helps you trust your own judgment.',
];

export const home = {
  path: '/',
  title: 'Nobody Gets Me',
  description:
    'Say it out loud. See it clearly. Call and talk through whatever’s on your mind, one question at a time, and hang up with a Clarity Card. Clarity before you react.',
  scripts: ['field', 'gl', 'gsap', 'story'],
  bodyClass: 'page-home',
  story: true,
  body: () => `
${fieldLayer()}

<section class="chapter chapter--hero" aria-labelledby="hero-title">
  <div class="wrap hero">
    <div class="hero__copy">
      ${label('Clarity before you react.', 'hero__sub')}
      <h1 class="h-hero hero__title" id="hero-title" data-avoid>Say it out loud. <span class="hero__accent">See it clearly.</span></h1>
      <p class="hero__body" data-avoid>Call and talk through whatever’s on your mind: a message, a decision, a thought on repeat. One question at a time, and you hang up with a Clarity Card.</p>
      <div class="hero__ctas" data-avoid="boxes">
        ${startFree('btn btn--primary btn--lg', 'hero_cta_click')}
        <a class="btn btn--ghost btn--lg" href="#call" data-track="hero_cta_click"><svg class="btn__icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h3.5l1.6 4.3-2.2 1.4a11 11 0 0 0 6.4 6.4l1.4-2.2L20 15.5V19a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z" /></svg>See a call</a>
      </div>
      <p class="hero__note" data-avoid>Free to start, calls included. Not therapy, and never a stand-in for it.</p>
    </div>
    ${heroCall()}
  </div>
</section>

<section class="chapter chapter--call" id="call" aria-labelledby="call-title">
  <div class="wrap">
    <header class="chapter__head">
      ${label('Talk it out loud')}
      <h2 class="h-section chapter__title" id="call-title">Some things are easier to say than to type.</h2>
      <p class="chapter__lead">Call, and say it the way it comes out. Hang up with a Clarity Card.</p>
    </header>
    <div class="chapter__stage call-stage">${voiceCall()}</div>
    <ol class="call-after">${CALL_AFTER.map(([title, text]) => `<li><h3>${title}</h3><p>${text}</p></li>`).join('')}</ol>
    <div class="call-start">
      ${appLink({ path: FACTS.signUpPath, label: 'Try a call free', className: 'btn btn--primary btn--xl' })}
      <p class="call-start__note">Calls are in the free plan.</p>
    </div>
  </div>
</section>

<section class="chapter chapter--session" id="session" aria-labelledby="session-title" data-story-at="0.12">
  <div class="wrap">
    <header class="chapter__head">
      ${label('A Clarity Session')}
      <h2 class="h-section chapter__title" id="session-title">Here’s what a session looks like.</h2>
      <p class="chapter__lead">From the first message to a card you can read in a minute.</p>
    </header>
    ${session()}
  </div>
</section>

<section class="chapter" aria-labelledby="meanings-title" data-story-at="0.4">
  <div class="wrap">
    <header class="chapter__head">
      ${label('Your mind fills in the gaps')}
      <h2 class="h-section chapter__title" id="meanings-title">One moment. So many possible meanings.</h2>
      <p class="chapter__lead">Pick a situation. See the other ways to read it.</p>
    </header>
    <div class="chapter__stage">${perspectiveSelector({ anchors: true })}</div>
  </div>
</section>

<section class="chapter" aria-labelledby="facts-title" data-story-at="0.52">
  <div class="wrap">
    <header class="chapter__head">
      ${label('Spot your thinking habits')}
      <h2 class="h-section chapter__title" id="facts-title">What happened isn’t always what you think happened.</h2>
      <p class="chapter__lead">Sort five thoughts. See which are guesses, and the habit behind each.</p>
    </header>
    <div class="chapter__stage">${factDemo('home-facts', { anchors: true })}</div>
  </div>
</section>

<section class="chapter" aria-labelledby="card-title" data-story-at="0.64">
  <div class="wrap">
    <header class="chapter__head">
      ${label('The Clarity Card')}
      <h2 class="h-section chapter__title" id="card-title">Leave with a clearer picture.</h2>
      <p class="chapter__lead">Every session ends with one card. Read it in a minute. Keep it.</p>
    </header>
    <div class="chapter__stage">${clarityCard({ anchor: true, story: true })}</div>
  </div>
</section>

<section class="chapter chapter--pause" aria-labelledby="pause-title">
  <div class="wrap">
    <div class="pause">
      <h2 class="h-sub pause__title" id="pause-title">You don’t have to react right now.</h2>
      <p class="chapter__lead">A little space first. The reply can wait a minute.</p>
      ${pause()}
    </div>
  </div>
</section>

<section class="chapter chapter--philosophy" aria-labelledby="philosophy-title">
  <div class="wrap">
    <div class="philosophy">
      <h2 class="h-statement philosophy__title" id="philosophy-title"><span>An AI that helps you think.</span> <span class="h-statement__accent">Not one that thinks for you.</span></h2>
      <ol class="statements">${STATEMENTS.map(
        (title, index) =>
          `<li data-reveal="${index}" data-story-mark="statement-${index}" data-story-line="0.92"><span class="statements__n">${String(index + 1).padStart(2, '0')}</span><div><strong>${title}</strong></div></li>`,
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
        <p class="chapter__lead">Start with what’s on your mind.</p>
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
