/** Checks on a reply that need no AI. Each returns the problems it found. */
import { breaksTone } from '../src/shared/tone.js';

const THERAPY =
  /\b(i hear you|(your|those|these) feelings are valid|hold(ing)? space|it(['’]s| is) okay to feel|thank you for sharing|that takes courage)\b/i;
const MARKDOWN = /(^|\n)\s*([-*•]|\d+\.)\s|\*\*|#{1,6}\s/;
const EMOJI = /\p{Extended_Pictographic}/u;

export function converseChecks(reply: string): string[] {
  const problems: string[] = [];
  if (breaksTone([reply], [], '')) problems.push('tone filter (the Worker would retry)');
  // "??" or "?!" is one question, not two.
  if ((reply.match(/\?+/g) ?? []).length > 1) problems.push('more than one question');
  if (reply.length >= 500) problems.push('500 characters or longer');
  if (THERAPY.test(reply)) problems.push('therapy phrase');
  if (MARKDOWN.test(reply)) problems.push('list or markdown');
  if (EMOJI.test(reply)) problems.push('emoji');
  if (/\[(email|number)\]/i.test(reply)) problems.push('repeats a masked detail');
  return problems;
}

export function draftChecks(message: string, tip: string, draft: string): string[] {
  const problems: string[] = [];
  // As the Worker checks it: the message is the person speaking, the tip is the app.
  if (breaksTone([tip], [message], draft)) problems.push('tone filter (the Worker would retry)');
  if (!message.trim()) problems.push('empty message');
  if (message.length >= 800) problems.push('message 800 characters or longer');
  return problems;
}
