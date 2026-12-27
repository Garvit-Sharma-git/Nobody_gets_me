import { finalCta, heroField, label } from '../components.mjs';
import { FACTS } from '../facts.mjs';

const PRINCIPLES = [
  'Clarity before reaction.',
  'Facts deserve to be separated from assumptions.',
  'Another perspective creates room to think.',
  'People remain in control of their choices.',
  'Technology should support self-trust.',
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
    'Know your own mind, then trust it. Why Nobody Gets Me separates facts from guesses, names the thinking habits behind them, and leaves every choice with you.',
  scripts: ['field', 'gsap', 'scroll'],
  body: () => `
<section class="page-hero" aria-labelledby="vision-title">
  <div class="wrap">
    ${label('Vision')}
    <h1 class="h-page" id="vision-title">Sometimes, what changes everything is how you see it.</h1>
    <p class="hero__body">Know your own mind. Then trust it.</p>
  </div>
  ${heroField({ calmAt: 6.2 })}
</section>

${chapter(
  '01',
  'v-difficult',
  'Why interpretation can be difficult.',
  `<p class="lead">A small moment. A fast mind. A story that runs ahead of what happened.</p>`,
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
      <p class="stories__note">Four stories. Maybe one is true. Maybe none.</p>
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
    <p class="chapter__lead contrast__note">Both feel true. Only one is something you saw.</p>
  </div>
</section>

<section class="chapter" aria-labelledby="v-habits">
  <div class="wrap chapter-block">
    <p class="chapter__n" aria-hidden="true">04</p>
    <h2 class="h-section chapter__title" id="v-habits">Thoughts have habits. Notice them.</h2>
    <p class="chapter__lead">The app names the habit in a guess, never the person.</p>
    <ul class="habits">${FACTS.habits
      .map(
        ([name, meaning], index) =>
          `<li data-reveal="${index % 4}"><strong>${name}</strong><span>${meaning}</span></li>`,
      )
      .join('')}</ul>
  </div>
</section>

<section class="chapter" aria-labelledby="v-room">
  <div class="wrap chapter-block">
    <p class="chapter__n" aria-hidden="true">05</p>
    <h2 class="h-section chapter__title" id="v-room">Another perspective can create room to think.</h2>
    <p class="big-quote">Not talking yourself out of a feeling. <em>Noticing the first explanation isn’t the only one.</em></p>
  </div>
</section>

${chapter(
  '06',
  'v-tech',
  'Technology should support human judgment.',
  `<p class="lead">It asks good questions. It never decides for you.</p>`,
)}

<section class="chapter" aria-labelledby="v-principles">
  <div class="wrap chapter-block">
    <p class="chapter__n" aria-hidden="true">07</p>
    <h2 class="h-section chapter__title" id="v-principles">Our five principles.</h2>
    <ol class="principles">${PRINCIPLES.map(
      (title, index) =>
        `<li data-reveal="${index}"><span class="principles__n">${String(index + 1).padStart(2, '0')}</span><h3>${title}</h3></li>`,
    ).join('')}</ol>
  </div>
</section>

${finalCta({
  headline: 'Before you react, see it from another perspective.',
  body: 'Start with what’s on your mind.',
})}
`,
};
