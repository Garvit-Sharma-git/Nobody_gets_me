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
    <p class="hero__body">A simple process for making sense of situations that feel harder than they should.</p>
  </div>
  ${heroField({ calmAt: 6.8 })}
</section>

<section class="chapter" aria-labelledby="s1">
  <div class="wrap step">
    <div class="step__copy">
      <p class="step__n" aria-hidden="true">01</p>
      <h2 class="h-section chapter__title" id="s1">Tell the story.</h2>
      <p class="lead">Start with whatever’s on your mind, however it comes out. There are no categories to pick and no form to fill in.</p>
      <p>The guide reads what you wrote and replies like a calm, thoughtful person would: one gentle question at a time, and only when a question helps. You can write a lot or a little, and you can talk instead of typing.</p>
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
      <p class="lead">The guide reflects what you might be feeling, tentatively, and what seems to matter to you here.</p>
      <p>These are suggestions, never a verdict. If “anxious” is really “frustrated”, say so, and it changes. Naming the feeling often makes the next part easier.</p>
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
      <p class="lead">What you know, and what you might be guessing, side by side. Try it with a made-up moment.</p>
    </div>
    ${factDemo('how-facts')}
  </div>
</section>

<section class="chapter" aria-labelledby="s4">
  <div class="wrap step">
    <div class="step__copy">
      <p class="step__n" aria-hidden="true">04</p>
      <h2 class="h-section chapter__title" id="s4">Explore other perspectives.</h2>
      <p class="lead">A few other ways to read the same moment. None of them is the answer, and your first worry may still be right.</p>
    </div>
    ${perspectiveSelector()}
  </div>
</section>

<section class="chapter" aria-labelledby="s5">
  <div class="wrap step">
    <div class="step__copy">
      <p class="step__n" aria-hidden="true">05</p>
      <h2 class="h-section chapter__title" id="s5">Consider a next step.</h2>
      <p class="lead">When you’re ready, you can choose what you might do, or decide not to do anything yet.</p>
      <p>The options are simple: ask, wait, say how it affected you, set a boundary, let it go, or reflect more. The guide never picks one for you. If your step involves saying something, it can help you find words that sound like you.</p>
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
      <p class="lead">The whole conversation, laid out on one card you can read in under a minute. Change anything that doesn’t fit, then save it.</p>
    </div>
    ${clarityCard()}
  </div>
</section>

${finalCta({
  headline: 'Before you react, see it from another perspective.',
  body: 'Start with what’s on your mind. Find a little more room to think.',
})}
`,
};
