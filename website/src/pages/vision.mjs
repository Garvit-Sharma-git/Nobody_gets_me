import { finalCta, heroField, label } from '../components.mjs';

const PRINCIPLES = [
  [
    'Clarity before reaction.',
    'The first answer that arrives is rarely the clearest one. A little space comes first.',
  ],
  [
    'Facts deserve to be separated from assumptions.',
    'What you saw and what you think it means are both real, and both worth naming, separately.',
  ],
  [
    'Another perspective creates room to think.',
    'Not a better story to replace yours: a second one, so the first has company.',
  ],
  [
    'People remain in control of their choices.',
    'The next step is always yours, including the choice to do nothing yet.',
  ],
  [
    'Technology should support self-trust.',
    'Good tools leave you more confident in your own judgment, not more reliant on the tool.',
  ],
];

/** One centred chapter: its number, its title, and what follows. */
const chapter = (number, id, title, body) => `
<section class="chapter" aria-labelledby="${id}">
  <div class="wrap chapter-block">
    <p class="chapter__n" aria-hidden="true">${number}</p>
    <h2 class="h-section chapter__title" id="${id}">${title}</h2>
    ${body}
  </div>
</section>`;

export const vision = {
  path: '/vision',
  title: 'Vision',
  description:
    'Sometimes what changes everything is how you see it. Why Nobody Gets Me separates facts from assumptions, offers another perspective, and leaves every choice with you.',
  scripts: ['field', 'gsap', 'scroll'],
  body: () => `
<section class="page-hero" aria-labelledby="vision-title">
  <div class="wrap">
    ${label('Vision')}
    <h1 class="h-page" id="vision-title">Sometimes, what changes everything is how you see it.</h1>
    <p class="hero__body">We believe people deserve more space to understand what happened, what they feel, and what they want to do next.</p>
  </div>
  ${heroField({ calmAt: 6.2 })}
</section>

${chapter(
  '01',
  'v-difficult',
  'Why interpretation can be difficult.',
  `<p class="lead">A message arrives, or doesn’t. A plan changes. Someone’s tone feels different. The event itself is often small. What fills the space around it isn’t.</p>
    <p class="copy">When something matters to us, the mind moves quickly. It fills gaps with whatever feels most likely, and what feels most likely is usually shaped by what we’re already worried about. That isn’t a flaw. It’s how people make sense of incomplete information. But it means the story can run ahead of what actually happened, and we can find ourselves reacting to the story.</p>`,
)}

<section class="chapter" aria-labelledby="v-stories">
  <div class="wrap chapter-block">
    <p class="chapter__n" aria-hidden="true">02</p>
    <h2 class="h-section chapter__title" id="v-stories">One event can create several possible stories.</h2>
    <div class="stories" data-stories>
        <p class="stories__event">They cancelled an hour before.</p>
        <ul class="stories__list">
          <li>Something came up that they couldn’t avoid.</li>
          <li>They’re overwhelmed and dropping things.</li>
          <li>They didn’t realize how much it mattered to me.</li>
          <li>They don’t want to see me.</li>
        </ul>
      <p class="stories__note">Four stories. One of them, or none of them, may be true. Holding them all is uncomfortable, and more honest than picking one too early.</p>
    </div>
  </div>
</section>

<section class="chapter" aria-labelledby="v-facts">
  <div class="wrap chapter-block">
    <p class="chapter__n" aria-hidden="true">03</p>
    <h2 class="h-section chapter__title" id="v-facts">Facts and assumptions are not the same.</h2>
    <div class="contrast">
      <div class="contrast__slab contrast__slab--fact"><h3>What happened</h3><p>“They cancelled an hour before.”</p></div>
      <div class="contrast__slab contrast__slab--guess"><h3>What it might mean</h3><p>“They don’t want to see me.”</p></div>
    </div>
    <p class="chapter__lead contrast__note">Both lines feel true in the moment. Only one is something you saw. Naming the difference doesn’t make the worry wrong. It shows you which part you can check.</p>
  </div>
</section>

<section class="chapter" aria-labelledby="v-room">
  <div class="wrap chapter-block">
    <p class="chapter__n" aria-hidden="true">04</p>
    <h2 class="h-section chapter__title" id="v-room">Another perspective can create room to think.</h2>
    <p class="big-quote">Not talking yourself out of a feeling. <em>Noticing the first explanation isn’t the only one.</em></p>
    <p class="chapter__lead">Sometimes the other perspective is kinder than the one you started with. Sometimes it confirms that the concern is real, and worth raising. Either way, you’re deciding from a wider view, and that tends to make the next step feel more like your own.</p>
  </div>
</section>

${chapter(
  '05',
  'v-tech',
  'Technology should support human judgment.',
  `<p class="lead">An AI can ask a good question, notice an assumption, or offer a reading you hadn’t considered. It can’t know what another person thinks, and it shouldn’t pretend to.</p>
    <p class="copy">So Nobody Gets Me doesn’t give verdicts on people, doesn’t diagnose, and doesn’t choose for you. It isn’t therapy and isn’t built to be a companion you return to every day. It’s built to help you think something through, then get back to your life and the people in it.</p>`,
)}

<section class="chapter" aria-labelledby="v-principles">
  <div class="wrap chapter-block">
    <p class="chapter__n" aria-hidden="true">06</p>
    <h2 class="h-section chapter__title" id="v-principles">Our five principles.</h2>
    <ol class="principles">${PRINCIPLES.map(
      ([title, text], index) =>
        `<li data-reveal="${index}"><span class="principles__n">${String(index + 1).padStart(2, '0')}</span><h3>${title}</h3><p>${text}</p></li>`,
    ).join('')}</ol>
  </div>
</section>

${finalCta({
  headline: 'Before you react, see it from another perspective.',
  body: 'Start with what’s on your mind. Find a little more room to think.',
})}
`,
};
