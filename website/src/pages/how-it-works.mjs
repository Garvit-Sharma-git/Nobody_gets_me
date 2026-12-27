import {
  clarityCard,
  factDemo,
  finalCta,
  heroField,
  label,
  perspectiveSelector,
} from '../components.mjs';
import { mark } from '../layout.mjs';

export const howItWorks = {
  path: '/how-it-works',
  title: 'How It Works',
  description:
    'From a complicated moment to a clearer next step: tell the story, name feelings and needs, separate facts from assumptions, explore other perspectives, choose a next step, and keep a Clarity Card.',
  scripts: ['field', 'gsap'],
  body: () => `
<section class="page-hero" aria-labelledby="how-title">
  <div class="wrap">
    ${label('How it works')}
    <h1 class="h-page" id="how-title">From a complicated moment to a clearer next step.</h1>
    <p class="hero__body">From a tangle of thoughts to a step you choose.</p>
  </div>
  ${heroField({ calmAt: 6.8 })}
</section>

<section class="chapter" aria-labelledby="s1">
  <div class="wrap step">
    <div class="step__copy">
      <p class="step__n" aria-hidden="true">01</p>
      <h2 class="h-section chapter__title" id="s1">Tell the story.</h2>
      <p class="lead">Type it, or say it out loud. No forms, no categories.</p>
    </div>
    <div class="device" role="group" aria-label="Illustrative conversation" data-stage>
      <div class="device__bar">${mark()}<span>Clarity Session</span><span class="device__tag">Illustrative example</span></div>
      <div class="device__body">
        <p class="bubble bubble--guide" data-stage-item>What’s on your mind? Take your time, and write it however it comes out.</p>
        <p class="bubble bubble--you" data-stage-item>I texted my friend on Tuesday about the weekend. She read it and hasn’t said anything since.</p>
        <p class="bubble bubble--guide bubble--typing" data-stage-item data-stage-typing aria-hidden="true"><span></span><span></span><span></span></p>
        <p class="bubble bubble--guide" data-stage-item>It sounds like the waiting has been sitting with you. What part of it stays with you most?</p>
      </div>
    </div>
  </div>
</section>

<section class="chapter" aria-labelledby="s2">
  <div class="wrap step">
    <div class="step__copy">
      <p class="step__n" aria-hidden="true">02</p>
      <h2 class="h-section chapter__title" id="s2">Identify feelings and needs.</h2>
      <p class="lead">Suggestions, never a verdict. Change any of them.</p>
    </div>
    <div class="feelings" role="group" aria-label="Illustrative feelings and needs" data-stage>
      <p class="feelings__label" data-stage-item>It sounds like you might be feeling</p>
      <ul class="tag-list"><li data-stage-item>Uncertain</li><li data-stage-item>Left out</li></ul>
      <p class="feelings__label" data-stage-item>And what might matter to you</p>
      <ul class="tag-list tag-list--quiet"><li data-stage-item>Feeling included</li><li data-stage-item>Clarity</li></ul>
    </div>
  </div>
</section>

<section class="chapter" aria-labelledby="s3">
  <div class="wrap step">
    <div class="step__copy">
      <p class="step__n" aria-hidden="true">03</p>
      <h2 class="h-section chapter__title" id="s3">Separate facts from assumptions.</h2>
      <p class="lead">What you know, what you’re guessing, and the habit behind it.</p>
    </div>
    ${factDemo('how-facts')}
  </div>
</section>

<section class="chapter" aria-labelledby="s4">
  <div class="wrap step">
    <div class="step__copy">
      <p class="step__n" aria-hidden="true">04</p>
      <h2 class="h-section chapter__title" id="s4">Explore other perspectives.</h2>
      <p class="lead">Other ways to read the same moment. None is the answer.</p>
    </div>
    ${perspectiveSelector()}
  </div>
</section>

<section class="chapter" aria-labelledby="s5">
  <div class="wrap step">
    <div class="step__copy">
      <p class="step__n" aria-hidden="true">05</p>
      <h2 class="h-section chapter__title" id="s5">Consider a next step.</h2>
      <p class="lead">Six options. You pick, or pick nothing yet.</p>
    </div>
    <ul class="next-steps" aria-label="Possible next steps" data-stage>
      <li data-stage-item>Ask</li><li data-stage-item>Wait</li><li data-stage-item>Express how it felt</li><li data-stage-item>Set a boundary</li><li data-stage-item>Let it go</li><li data-stage-item>Reflect more</li>
    </ul>
  </div>
</section>

<section class="chapter" aria-labelledby="s6">
  <div class="wrap step">
    <div class="step__copy">
      <p class="step__n" aria-hidden="true">06</p>
      <h2 class="h-section chapter__title" id="s6">Create a Clarity Card.</h2>
      <p class="lead">The whole talk on one card. Read it in a minute.</p>
    </div>
    ${clarityCard()}
  </div>
</section>

${finalCta({
  headline: 'Before you react, see it from another perspective.',
  body: 'Start with what’s on your mind.',
})}
`,
};
