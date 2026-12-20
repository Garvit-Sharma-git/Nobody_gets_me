const TIME = String.raw`\d{1,2}[:.]\d{2}(?:\s?[ap]\.?m\.?)?`;
const AT_TIME = String.raw`(?:,?\s+(?:at\s+)?${TIME})?`;
const WEEKDAY = String.raw`(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tues?|wed|thu(?:rs?)?|fri|sat|sun)\.?`;
const MONTH = String.raw`(?:jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\.?`;

/**
 * What a messaging app shows around the messages themselves: the status bar, times and dates,
 * read receipts and the empty message box. A whole line has to match, so a message that only
 * mentions a day or a time is kept.
 */
const CHROME: RegExp[] = [
  new RegExp(`^${TIME}$`, 'i'),
  new RegExp(`^(?:today|yesterday|${WEEKDAY})${AT_TIME}$`, 'i'),
  new RegExp(String.raw`^(?:${MONTH}\s+\d{1,2}|\d{1,2}\s+${MONTH})(?:,?\s+\d{4})?${AT_TIME}$`, 'i'),
  new RegExp(String.raw`^\d{1,2}/\d{1,2}/\d{2,4}${AT_TIME}$`, 'i'),
  new RegExp(
    String.raw`^(?:delivered|read|seen|sent|edited)(?:\s+by\s+.+|\s+just now|${AT_TIME})$`,
    'i',
  ),
  /^(?:imessage|text message|sms|rcs message|message|type a message|write a message)$/i,
  /^(?:(?:\d{1,2}[:.]\d{2}|5g\+?|5ge|4g|lte\+?|3g|wi-?fi|\d{1,3}\s?%)\s*)+$/i,
];

/**
 * Turns what the phone read in a screenshot into lines a person would write down: the messages
 * and names, in order, without the app's own labels or stray symbols such as a back arrow.
 */
export function cleanScreenshotText(blocks: string[]): string {
  return blocks
    .flatMap((block) => block.split(/\r?\n/))
    .map((line) =>
      line
        .replace(/\s+/g, ' ')
        .replace(/^[<‹←❮]+\s*/, '')
        .trim(),
    )
    .filter((line) => /[A-Za-z0-9]|[^ -~]/.test(line))
    .filter((line) => !CHROME.some((pattern) => pattern.test(line)))
    .join('\n');
}

/**
 * Adds a screenshot's words after anything already in the message box, cut to what fits, for the
 * person to check before sending.
 */
export function addScreenshotWords(
  written: string,
  words: string,
  maxLength: number,
): { text: string; trimmed: boolean } {
  const text = [written.trim(), `From my screenshot:\n${words}`].filter(Boolean).join('\n\n');
  return { text: text.slice(0, maxLength), trimmed: text.length > maxLength };
}
