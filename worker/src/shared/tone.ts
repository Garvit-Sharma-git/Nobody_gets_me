/**
 * A last check on what the AI wrote. The prompt asks for the right tone; this makes sure labels
 * and verdicts never reach the screen.
 */

const LABELS =
  /\b(toxic|narciss\w*|gas-?light\w*|red flags?|avoidant|codependen\w*|attachment (style|issue)\w*|(anxious|secure|disorganized|insecure)(ly)? attach\w*|manipulat(or|ive)|abusers?|psycho\w*|sociopath\w*|bipolar|borderline|disorder|diagnos\w*|control freak|clingy|needy|crazy)\b/gi;
const VERDICTS =
  /\b(over-?react\w*|(too |so |overly |over-?)sensitive|(being|so|too) (dramatic|irrational|paranoid)|you (should(n['’]t)?|must|need to|have to|ought to)|as an ai)\b/i;

/**
 * Whether an answer breaks the tone rules. `ours` is the app speaking. `echoed` repeats the
 * person, so "She called me toxic" may stay a fact, but only when they wrote the word.
 */
export function breaksTone(ours: string[], echoed: string[], words: string): boolean {
  const said = words.toLowerCase();
  const labels = (line: string) => [...line.matchAll(LABELS)].map((match) => match[0]);
  return (
    ours.some((line) => labels(line).length > 0 || VERDICTS.test(line)) ||
    echoed.some((line) => labels(line).some((label) => !said.includes(label.toLowerCase())))
  );
}
