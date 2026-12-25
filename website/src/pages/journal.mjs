import { articleCard, cover, label } from '../components.mjs';
import { FACTS } from '../facts.mjs';
import { startFree } from '../layout.mjs';
import { escape } from '../markdown.mjs';

export const CATEGORIES = [
  { slug: 'overthinking', name: 'Overthinking' },
  { slug: 'friendships', name: 'Friendships' },
  { slug: 'dating-relationships', name: 'Dating & Relationships' },
  { slug: 'communication', name: 'Communication' },
  { slug: 'self-reflection', name: 'Self-reflection' },
];

const dateLabel = (iso) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });

export function journalPage(articles) {
  const [featured, ...rest] = articles;
  return {
    path: '/journal',
    title: 'Journal',
    description:
      'Perspectives on communication, relationships, overthinking, and the moments that leave us thinking.',
    ogImage: '/assets/og/journal.jpg',
    body: () => `
<section class="page-hero journal-hero" aria-labelledby="journal-title">
  <div class="wrap">
    ${label('Journal')}
    <h1 class="h-page" id="journal-title">Thoughts worth taking a moment with.</h1>
    <p class="hero__body">Perspectives on communication, relationships, overthinking, and the moments that leave us thinking.</p>
    <div class="journal__featured">
      <h2 class="label">Featured</h2>
      ${articleCard(featured, { featured: true })}
    </div>
  </div>
</section>
<section class="chapter journal" aria-label="Articles" data-journal>
  <div class="wrap">
    <div class="journal__tools">
      <div class="journal__filters" role="group" aria-label="Filter by category">
        <button type="button" class="filter" aria-pressed="true" data-filter="all">All</button>
        ${CATEGORIES.map(
          (category) =>
            `<button type="button" class="filter" aria-pressed="false" data-filter="${category.slug}">${category.name}</button>`,
        ).join('')}
      </div>
      <label class="journal__search">
        <span class="visually-hidden">Search the journal</span>
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4 4" /></svg>
        <input type="search" placeholder="Search articles" data-search-input autocomplete="off" />
      </label>
    </div>
    <h2 class="h-sub journal__latest">Latest articles</h2>
    <div class="journal__list" data-list>${[featured, ...rest]
      .map((article) => articleCard(article))
      .join('')}</div>
    <p class="visually-hidden" data-count-status aria-live="polite"></p>
    <p class="journal__empty" data-empty hidden>No articles match that yet. Try another word, or show all categories.</p>
  </div>
</section>
<section class="chapter journal-cta" aria-labelledby="journal-cta-title">
  <div class="wrap journal-cta__inner">
    <h2 class="h-section chapter__title" id="journal-cta-title">Something on your mind right now?</h2>
    <p class="chapter__lead">Talk it through, separate what you know from what you’re guessing, and leave with a Clarity Card.</p>
    ${startFree('btn btn--primary btn--lg')}
  </div>
</section>`,
  };
}

export function articlePage(article, bySlug) {
  const related = article.related.map((slug) => bySlug.get(slug)).filter(Boolean);
  return {
    path: `/journal/${article.slug}`,
    title: article.title,
    description: article.description,
    ogImage: `/assets/og/journal-${article.slug}.jpg`,
    ogType: 'article',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: article.title,
        description: article.description,
        datePublished: article.date,
        dateModified: article.date,
        articleSection: article.category,
        wordCount: article.words,
        image: `${FACTS.site}/assets/og/journal-${article.slug}.jpg`,
        mainEntityOfPage: `${FACTS.site}/journal/${article.slug}`,
        author: { '@type': 'Organization', name: FACTS.name, url: FACTS.site },
        publisher: {
          '@type': 'Organization',
          name: FACTS.name,
          logo: { '@type': 'ImageObject', url: `${FACTS.site}/assets/brand/icon-512.png` },
        },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Journal', item: `${FACTS.site}/journal` },
          {
            '@type': 'ListItem',
            position: 2,
            name: article.title,
            item: `${FACTS.site}/journal/${article.slug}`,
          },
        ],
      },
    ],
    body: () => `
<article class="article">
  <header class="page-hero article__hero">
    <div class="wrap article__head">
      <nav class="crumbs" aria-label="Breadcrumb"><a href="/journal">Journal</a><span aria-hidden="true">/</span><a href="/journal#${article.categorySlug}">${escape(article.category)}</a></nav>
      <h1 class="h-page">${escape(article.title)}</h1>
      <p class="article__meta"><span>${escape(article.category)}</span><span aria-hidden="true">·</span><time datetime="${article.date}">${dateLabel(article.date)}</time><span aria-hidden="true">·</span><span>${article.readingTime} min read</span><span aria-hidden="true">·</span><span>By ${FACTS.name}</span></p>
      <div class="article__cover">${cover(article.categorySlug, { sizes: '(min-width: 1100px) 1100px, 100vw', eager: true })}</div>
    </div>
  </header>
  <div class="chapter article__section">
    <div class="wrap article__layout">
      <div class="article__body prose">${article.html}</div>
      <aside class="article__aside" aria-label="Try it">
        <div class="article__cta">
          <p class="label">Try it on your own situation</p>
          <p>Separate what you know from what you’re guessing, and leave with a Clarity Card.</p>
          ${startFree('btn btn--primary btn--block', 'signup_start')}
          <a class="text-link" href="${article.cta}">${article.ctaLabel}</a>
        </div>
      </aside>
    </div>
  </div>
</article>
${
  related.length
    ? `<section class="chapter section--flush-top" aria-labelledby="related-title">
  <div class="wrap">
    <h2 class="h-sub journal__latest" id="related-title">Related articles</h2>
    <div class="journal__list journal__list--related">${related.map((item) => articleCard(item)).join('')}</div>
  </div>
</section>`
    : ''
}`,
  };
}
