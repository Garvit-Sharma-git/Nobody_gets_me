/**
 * The small part of Markdown the journal uses: front matter, ## and ### headings, paragraphs,
 * - and 1. lists, > quotes, **bold**, *italic* and [links](/path). Everything is escaped first, so
 * an article can never inject markup.
 */

const escape = (text) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function inline(text) {
  return escape(text)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href) => {
      const safe = /^(\/|https:\/\/|#)/.test(href) ? href : '#';
      return `<a href="${safe}">${label}</a>`;
    });
}

/** Splits `--- key: value ---` front matter from the body. Lists are `key: [a, b]`. */
export function frontMatter(source) {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) {
    throw new Error('An article needs front matter between --- lines.');
  }
  const data = {};
  for (const line of match[1].split(/\r?\n/)) {
    const pair = line.match(/^([a-zA-Z]+):\s*(.*)$/);
    if (!pair) {
      continue;
    }
    const [, key, raw] = pair;
    const value = raw.trim();
    data[key] = value.startsWith('[')
      ? value
          .slice(1, -1)
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean)
      : value.replace(/^"(.*)"$/, '$1');
  }
  return { data, body: match[2] };
}

/** The body as HTML, and its headings for a table of contents. */
export function render(body) {
  const blocks = body
    .replace(/\r\n/g, '\n')
    .trim()
    .split(/\n{2,}/);
  const html = [];
  const headings = [];
  for (const block of blocks) {
    const lines = block.split('\n');
    const heading = block.match(/^(#{2,3}) (.+)$/);
    if (heading && lines.length === 1) {
      const level = heading[1].length;
      const id = heading[2]
        .toLowerCase()
        .replace(/[’']/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      headings.push({ level, id, text: heading[2] });
      html.push(`<h${level} id="${id}">${inline(heading[2])}</h${level}>`);
    } else if (lines.every((line) => /^- /.test(line))) {
      html.push(`<ul>${lines.map((line) => `<li>${inline(line.slice(2))}</li>`).join('')}</ul>`);
    } else if (lines.every((line) => /^\d+\. /.test(line))) {
      html.push(
        `<ol>${lines.map((line) => `<li>${inline(line.replace(/^\d+\. /, ''))}</li>`).join('')}</ol>`,
      );
    } else if (lines.every((line) => /^> ?/.test(line))) {
      html.push(
        `<blockquote><p>${inline(lines.map((line) => line.replace(/^> ?/, '')).join(' '))}</p></blockquote>`,
      );
    } else {
      html.push(`<p>${inline(lines.join(' '))}</p>`);
    }
  }
  const words = body
    .replace(/[#>*\-[\]()]/g, ' ')
    .split(/\s+/)
    .filter(Boolean).length;
  return { html: html.join('\n'), headings, words };
}

export { escape };
