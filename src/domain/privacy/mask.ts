import { NAMES, SURNAMES, WORD_NAMES } from '@/domain/privacy/names';

/**
 * Hides who and where people are before anything goes to the AI. Friends and partners in a chat
 * haven't agreed to share their names, numbers, addresses, emails, links or handles, and
 * untangling the situation doesn't need them. It finds what it can, not everything: a rare name
 * with nothing around it to give it away, or a name in another script, still gets through.
 */
export type Masker = {
  /** The text with personal details taken out and each person's name swapped for "[Person 1]". */
  mask: (text: string) => string;
  /** The same value with the names, and any detail there was only one of, put back. */
  restore: <Value>(value: Value) => Value;
};

const LETTER = 'A-Za-zÀ-ÖØ-öø-ÿĀ-ž';

// ---- Contact details -------------------------------------------------------------------------

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)*/gi;
// "riley dot k at gmail dot com", as people say it aloud or write it to get past a filter.
const SPOKEN_EMAIL =
  /\b[\w+-]{1,40}(?:(?:\.|\s+dot\s+|\s+underscore\s+)[\w+-]{1,40}){0,4}\s*(?:\(at\)|\[at\]|\bat\b)\s*(?:gmail|googlemail|yahoo|hotmail|outlook|icloud|proton(?:mail)?|aol|live|msn)\s*(?:\.|\(dot\)|\[dot\]|\bdot\b)\s*(?:com|net|org|me|co\.uk|co\.in|in)\b/gi;
// Web addresses, with or without "https://": a link to a profile, a shared document or a map says
// who or where someone is.
const LINK =
  /\b(?:https?:\/\/|www\.)[^\s<>"“”]*[^\s<>"“”.,;:!?)\]'’]|\b(?:[a-z0-9-]+\.)+(?:com|net|org|me|co|io|gg|app|uk|us|ly|be|tv|link)\/[^\s<>"“”]*[^\s<>"“”.,;:!?)\]'’]|\b(?:[a-z0-9-]+\.)+(?:com|net|org|co\.uk)\b/gi;

// "@riya_k", at the start or after a space or bracket.
const HANDLE = /(^|[\s("“'‘[:,])@[a-z_](?:[\w.]{0,28}\w)/gi;
// "riya_k99", "u/riya_k" and Discord's "riya#1234": nobody writes an ordinary word like that.
const BARE_HANDLE =
  /\bu\/[\w-]{3,20}|\b[a-z][\w.]{1,31}#\d{4}\b|\b(?=[\w.]{0,40}[a-z])[a-z0-9.]{1,40}_[\w.]{0,40}\w/gi;
const APP =
  'instagram|insta|ig|snapchat|snap|tiktok|tik tok|twitter|threads|telegram|discord|kik|venmo|cash ?app|reddit|facebook|fb|linkedin|bereal|hinge|tinder|bumble';
// "her insta is riya.k22": after an app's name, a word with a digit or a dot in it.
const APP_HANDLE = new RegExp(
  `\\b((?:${APP})(?:\\s+(?:handle|username|user|name|id|account|profile))?(?:\\s+(?:is|was)|['’]s|\\s*[:=-])?\\s+)(?=[\\w.]*[a-z])(?=[\\w.]*\\d|\\w+\\.\\w)\\w[\\w.]{1,28}\\w\\b`,
  'gi',
);
// "luna.moon on insta", the other way around.
const HANDLE_ON_APP = new RegExp(
  `\\b(?=[\\w.]{0,30}[a-z])(?:\\w{1,28}\\.\\w[\\w.]{0,28}|[a-z]{2,28}\\d\\w{0,28})(?=\\s+on\\s+(?:${APP})\\b)`,
  'gi',
);
// "my username is zorinluv": here any word is the handle, unless it's only describing it.
const NAMED_HANDLE =
  /\b((?:user\s?name|handle|gamertag|screen\s?name|(?:insta(?:gram)?|snap(?:chat)?|ig|tiktok|twitter|discord|telegram)\s*:)(?:\s+(?:is|was)|['’]s|\s*[:=])?\s+)(?!(?:really|pretty|still|just|literally|super|kind|weird|cute|funny|something|basically|also|private|different|same|like|very|always|never|that|this|what|they|them|with|from|gone|public|about)\b)[a-z][\w.]{2,28}\w\b/gi;

// A date on its own is kept, because when something happened matters. Then a US Social Security
// number, and anything else shaped like a phone, card or account number.
const DATE_OR_NUMBER =
  /\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}[.-]\d{1,2}[.-](?:\d{4}|\d{2})\b(?![ .-]?\d)|\b\d{3}-\d{2}-\d{4}\b|\+?\(?\d(?:[ \t\u00a0\u2009\u202f().\-\u2010-\u2015]*\d){6,}/g;
const DATE = /^(?:\d{4}-\d{2}-\d{2}|\d{1,2}[.-]\d{1,2}[.-](?:\d{4}|\d{2}))$/;
const SSN = /^\d{3}-\d{2}-\d{4}$/;
// A US number without its area code.
const LOCAL = /^[2-9]\d{2}[-.\u2010-\u2015]\d{4}$/;
const PHONE_BEFORE =
  /\b(?:number|phone|cell|mobile|whatsapp|landline|call|text|ring|dial|digits)\b[^.!?\n\d]{0,20}$/i;
const DIGIT = '(?:zero|oh|one|two|three|four|five|six|seven|eight|nine|double|triple)';
// "five five five, oh one three four", from voice typing.
const SPOKEN_NUMBER = new RegExp(`\\b${DIGIT}(?:[\\s,-]+${DIGIT}){6,}\\b`, 'gi');

/** Ten digits or more, or eight or more after a "+", is someone's number, not an amount. */
function isPersonal(found: string, before: string): boolean {
  if (DATE.test(found)) {
    return false;
  }
  const digits = found.replace(/\D/g, '').length;
  return (
    digits >= 10 ||
    (found.startsWith('+') && digits >= 8) ||
    SSN.test(found) ||
    LOCAL.test(found) ||
    PHONE_BEFORE.test(before)
  );
}

// ---- Addresses -------------------------------------------------------------------------------

const STREET =
  'street|avenue|ave|road|boulevard|blvd|lane|drive|court|terrace|crescent|parkway|pkwy|highway|hwy|circle|cul-de-sac|close|gardens|grove|mews|marg|nagar';
// Too short, or too common a word, to count unless it has a capital.
const SHORT_STREET = 'St|Rd|Ln|Dr|Ct|Pl|Ter|Cir|Way|Place|Square|Sq|Row|Hill|Walk|Trail|Trl';
const UPPER_STREET = STREET.replace(/(^|\|)([a-z])/g, (all) => all.toUpperCase());
const STATE =
  'A[KLRZ]|C[AOT]|D[CE]|FL|GA|HI|I[ADLN]|K[SY]|LA|M[ADEINOST]|N[CDEHJMVY]|O[HKR]|PA|RI|S[CD]|T[NX]|UT|V[AT]|W[AIVY]';
const POSTCODE = '[A-Z]{1,2}\\d[A-Z\\d]?\\s?\\d[A-Z]{2}';
const UNIT =
  '(?:[Aa]pt|APT|[Aa]partment|[Uu]nit|[Ss]uite|[Ss]te|[Ff]lat|[Ff]loor|[Ff]l|[Rr]oom)\\.?\\s*#?\\s*\\w{1,5}|#\\s?\\w{1,5}';
const CITY = "[A-Z][\\w.'’]+(?:\\s[A-Z][\\w.'’]+){0,2}";
// What can follow a street: a direction, a flat, then a town with its state, ZIP or postcode.
const REST = `(?:\\.(?=\\s*[,#]|\\s+[A-Z][\\w ]*,?\\s(?:${STATE})\\b))?(?:\\s(?:NE|NW|SE|SW|[NSEW])\\b\\.?)?(?:,?\\s*(?:${UNIT})\\b)?(?:,?\\s+(?:${CITY},?\\s+)?(?:(?:${STATE})\\b(?:\\s+\\d{5}(?:-\\d{4})?\\b)?|\\d{5}(?:-\\d{4})?\\b|${POSTCODE}\\b|\\d{3}\\s?\\d{3}\\b))?`;
const NUMBER_ON_STREET = '\\b\\d{1,5}[A-Za-z]?(?:-\\d{1,5})?,?\\s+';
const DIRECTION = '(?:(?:North|South|East|West|NE|NW|SE|SW|[NSEW])\\.?\\s+)?';
const ADDRESSES = [
  // "12 Oak Street, Apt 4, Austin, TX 78704" and "221b Baker St".
  new RegExp(
    `${NUMBER_ON_STREET}${DIRECTION}(?:(?:[A-Z][\\w'’]*|\\d{1,3}(?:st|nd|rd|th))\\.?\\s+){1,4}(?:${UPPER_STREET}|${STREET}|${SHORT_STREET})\\b${REST}`,
    'g',
  ),
  // "12 oak street", typed in a hurry. The words between can't make it "a 3 hour drive".
  /\b\d{1,5}[a-z]?\s+(?!(?:hours?|hrs?|minutes?|mins?|miles?|km|days?|weeks?|months?|years?|blocks?|ways?|lanes?|people|times|more|of|on|in|down|up|or|and|to|different|other|new|small|big|long|court|tennis|drive|road)\b)[a-z'’]+\s+(?:(?!(?:hours?|minutes?|miles?|down|up|on|in|the|a|of|to|from|at|and|or|my|his|her|their)\b)[a-z'’]+\s+)?(?:street|avenue|ave|road|rd|boulevard|blvd|lane|drive|terrace|crescent)\b(?:,?\s*(?:(?:apt|apartment|unit|flat)\.?\s*#?|#)\w{1,5}\b)?(?:,?(?:\s+[a-z]+){1,3},?\s+[a-z]{2}\s+\d{5}\b)?/gi,
  // "Flat 302, Sunrise Apartments, Andheri West 400053".
  new RegExp(
    `\\b(?:[Ff]lat|[Aa]pt|[Aa]partment|[Pp]lot|[Hh]ouse [Nn]o)\\.?\\s*#?\\d{1,5}[A-Za-z]?\\b(?:,\\s*(?:[A-Z][\\w'’]*|\\d{1,4}\\b)(?:\\s(?:[A-Z][\\w'’]*|\\d{1,4}\\b))*)*(?:[,\\s-]+\\d{3}\\s?\\d{3}\\b)?(?:,?\\s+${POSTCODE}\\b)?`,
    'g',
  ),
  /\bP\.?\s?O\.?\s+box\s+#?\d+/gi,
  // A street with no number: "she lives on Maple Street".
  new RegExp(
    `(?<=\\b(?:on|at|to|near|off|from|by|behind|around)\\s)(?:[A-Z][\\w'’]*\\s+){1,3}(?:Street|St|Avenue|Ave|Road|Rd|Lane|Boulevard|Blvd|Crescent)\\b${REST}`,
    'g',
  ),
  // A ZIP code with its state, or a UK postcode, on its own.
  new RegExp(`(?:\\b${CITY},\\s*)?\\b(?:${STATE})\\s+\\d{5}(?:-\\d{4})?\\b`, 'g'),
  new RegExp(`\\b${POSTCODE}\\b`, 'g'),
  /(?<=\b(?:zip(?:\s?code)?|post\s?code|pin\s?code)(?:\s+is|:)?\s+)(?:\d{5,6}|[a-z]{1,2}\d[a-z\d]?\s?\d[a-z]{2})\b/gi,
];

// ---- Names -----------------------------------------------------------------------------------

const words = (list: string): ReadonlySet<string> => new Set(list.trim().split(/\s+/));

// Never someone's name, even with a capital: who people already are to each other, days, months,
// apps, and the words sentences start with.
const NOT_NAMES = words(`
  i im ive id ill me my mine myself you your yours he him his she her hers they them their theirs
  we us our ours it its who whom whose someone somebody anyone anybody everyone everybody nobody
  none noone nothing something anything everything people person guy guys girl girls man men woman women boy boys kid kids child children
  baby babe family parents parent mom mum mommy mummy mama ma dad daddy papa pa mother father
  brother sister bro sis sibling siblings cousin uncle aunt auntie aunty nephew niece grandma
  grandpa granny nana nan grandmother grandfather son daughter husband wife partner boyfriend
  girlfriend bf gf fiance fiancee ex friend friends bestie roommate roommates flatmate housemate
  boss manager coworker coworkers colleague colleagues teacher professor coach doctor dr mr mrs ms
  miss mx sir madam therapist landlord neighbor neighbour classmate didi bhai bhaiya beta amma appa
  the a an this that these those there here then than when where why how what which while if so but
  and or nor yet for from to in on at by of off with without about after before because since until
  as also just even still again once twice always never maybe perhaps probably basically honestly
  actually literally suddenly later now today tomorrow yesterday tonight apparently anyway finally
  recently usually sometimes often another other others some any all both each every most many much
  more less few several no not yes yeah yep nope ok okay well oh ah hey hi hello hiya dear thanks
  thank please sorry love lol omg wtf idk tbh btw ugh wow hmm haha is are was were be been being am
  do does did done have has had can could will would shall should may might must let lets go going
  gonna wanna got get told said says asked texted called sent saw met one two three four five six
  seven eight nine ten first second last next new old good bad
  monday tuesday wednesday thursday friday saturday sunday mon tue tues wed thu thur thurs fri sat
  sun january february march april may june july august september october november december jan feb
  mar apr jun jul aug sep sept oct nov dec christmas xmas easter thanksgiving halloween diwali eid
  holi ramadan hanukkah valentine valentines birthday god jesus allah christ
  instagram insta ig snapchat snap whatsapp facebook fb messenger tiktok twitter reddit youtube
  linkedin hinge tinder bumble grindr telegram discord slack teams zoom facetime imessage gmail
  google apple amazon netflix spotify uber lyft venmo paypal starbucks mcdonalds walmart target
  costco disney iphone android chatgpt siri alexa claude microsoft xbox playstation
  hr ceo pto pm am tv uk us usa eu la nyc sf dc nhs dm dms gc rsvp id phd mba gcse asap fyi
  english spanish french german hindi indian american british chinese african asian european
  muslim christian hindu jewish catholic sikh buddhist black white gay straight
  america england london scotland wales ireland india pakistan china japan canada australia mexico
  france germany spain italy europe africa asia texas california florida york chicago boston
  seattle denver miami atlanta houston dallas vegas mumbai delhi bangalore manchester birmingham
  leeds liverpool bristol glasgow edinburgh paris berlin dubai
  work school college university uni class hospital management number email link handle address
`);
const MONTHS = words('jan april may june august');
// In the list of names, but in lowercase they read as something else, in English or in Hindi.
const NEEDS_CAPITAL = words(`
  ally alma destiny jade hazel holly heather sherry sue laurel homer trinity molly frank jack gus
  vera eve carter florence charlotte robin rex jimmy karna lena dena rana sana mera tera nila pita
  hari sona rona hina mila mira ella linda ana nina nino diya teri anand
  deja jena kala kaja gaye jaya pepe tre juli hana hani noor anni ina ila tia mei cara cruz elif eden
  mona emmi chandni chanda kiran prema priyam sameer karan sunita jordan jersey porsche mercedes
  liv lin lian dax
`);
// Places as often as people: "in Austin" is a place, "told Austin" is a person.
const PLACES = words(`
  austin jordan jackson lincoln madison charlotte savannah brooklyn chelsea sydney florence phoenix
  orlando georgia virginia carolina victoria dakota kent cleveland columbus memphis geneva santiago
  israel troy lexington aspen camden houston dallas paris milan verona sienna alexandria elizabeth
  windsor lancaster bristol kingston devon reading hampton salem eugene raleigh boston montgomery
`);
const PLACE_BEFORE =
  /(?:\b(?:in|near|visit|visiting|across|around|outside|leaving|left for|live[sd]?|downtown)|\b(?:go|goes|going|went|move[sd]?|moving|fly|flying|flew|drive|driving|drove|trip|travel(?:l?ing|l?ed|s)?|back|get(?:ting)?|flights?|came|come) (?:to|from|for)|\bfrom)\s+$/i;

const KIN =
  'friends?|bestie|best friend|bff|boyfriend|girlfriend|bf|gf|partner|husband|wife|fianc[eé]e?|ex|crush|date|situationship|roommate|flatmate|housemate|classmate|teammate|boss|manager|supervisor|coworker|co-worker|colleague|teacher|professor|tutor|coach|therapist|doctor|landlord|landlady|neighbou?r|brother|sister|bro|sis|cousin|mom|mum|dad|mother|father|son|daughter|kid|nephew|niece|uncle|aunt|auntie|grandma|grandpa|stepdad|stepmom|stepbrother|stepsister|buddy|mate|guy|girl|dude';
// "my friend Zorin", "her ex, Zorin": whatever comes next with a capital is a name.
const RELATION_BEFORE = new RegExp(
  `\\b(?:my|his|her|their|our|your|a|an|the|this|old|new|best|and)\\s+(?:\\w+\\s+)?(?:${KIN}),?\\s+$`,
  'i',
);
const TITLE_BEFORE =
  /\b(?:mr|mrs|ms|miss|mx|dr|prof|professor|doctor|coach|aunt|auntie|aunty|uncle|pastor|rev|sir)\.?\s+$/i;
const NAMED_BEFORE = new RegExp(
  `\\b(?:named|name\\s+is|name\\s+was|name['’]s|(?:${KIN}|someone|somebody|man|woman|boy|person)\\s+(?:is\\s+)?called)\\s+$`,
  'i',
);
const DONE_TO_BEFORE =
  /\b(?:told|tell|telling|texted|texting|messaged|messaging|emailed|asked|asking|dating|dated|married|marrying|ghosted|blocked|dumped|kissed|hugged|met|miss|missed|unfollowed|invited|introduced|forgave|upset|hurt|trust|trusted|confronted|(?:talk(?:ed|ing)?|speak|spoke|spoken|speaking|report|lied|apologi[sz]ed) to|(?:fight|fought|argument|argued|arguing|broke up|living|living together) with|(?:mad|angry|upset|annoyed) (?:at|with)|jealous of)\s+$/i;
const DID_AFTER =
  /^\s+(?:(?:just|then|also|never|always|really|finally|still|even|suddenly|literally|only|has|had|hasn['’]t|hadn['’]t|didn['’]t|doesn['’]t|won['’]t|keeps?|kept|started|stopped)\s+)?(?:spoken|spoke|talked|responded|answered|apologi[sz]e|talk to|speak to|answer|respond|said|says|saying|told|tells|telling|texted|texts|texting|replied|replies|reply|asked|asks|asking|thinks|thought|messaged|ghosted|ghosting|ignored|ignores|ignoring|laughed|cried|yelled|shouted|smiled|apologi[sz]ed|called me|calls me|left me|broke up|cheated|wants|wanted|likes me|loves me|hates me|hit me|slapped|blocked|unfollowed|cancell?ed|flaked|invited|promised|lied|admitted|snapped|posted|got (?:mad|angry|upset|jealous|annoyed))\b/i;
// After a name that's already come up: "Grace and I", "Mark is".
const STILL_THEM = /^(?:['’]s\b|,? and (?:I|me)\b|\s+(?:is|isn['’]t|was|wasn['’]t)\b)/;
const LISTED_WITH = /^(?:,|,? (?:and|or|&)) $/;
const SENTENCE_START = /(?:^|[.!?…:;\n"“”(>•*-])[\s"“”'‘(]*$/;
// Words that follow "my friend" as something the friend did, not as their name.
const DID_NOT_NAME = words(
  'will may hope chase grant drew mark bill bless trace storm star jet skip van guy river sky star kay art page lane ward major judge king dean faith joy justice young buck bud',
);

// A chat line's sender, with WhatsApp's optional timestamp in front:
// "[10/12/26, 9:41 PM] Riya: hey", "10/12/26, 9:41 pm - Riya: hey" or "Riya: hey".
const SENDER =
  /^([ \t]*(?:\[[^\]\n]{0,20}\d[:.]\d\d[^\]\n]{0,10}\]\s*|\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4},?\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s?[ap]\.?m\.?)?\s*-\s*)?)([^:\n[\]]{1,30}?):\s/gim;
// A word and a colon that start a thought, not a chat.
const HEADING = words(
  'update note context edit ps tldr background situation question summary story issue problem plan option pros cons',
);
const SELF = /^(you|me|myself|main)$/i;

const PLACEHOLDER = /\[(?:Person \d+|Them|email|link|handle|number|address)\]/g;
const WORD = new RegExp(
  `[${LETTER}]+(?:['’](?!(?:s|m|d|t|ll|re|ve)(?![${LETTER}]))[${LETTER}]+)?`,
  'g',
);

/** Lowercase and without accents, as the lists are. */
const plain = (word: string) => (/^[a-z]+$/i.test(word) ? word : unaccented(word)).toLowerCase();
const unaccented = (word: string) =>
  word
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’']/g, '');
const hasCapital = (word: string) => word[0] !== word[0].toLowerCase();
const isShouted = (word: string) => word.length > 1 && word === word.toUpperCase();

type Found = {
  start: number;
  end: number;
  name: string;
  shown: string;
  surnames: string[];
  certain: boolean;
};

/** Where people are named in a text whose contact details are already gone. */
function findNames(text: string, known: ReadonlySet<string>): Found[] {
  const taken = [...text.matchAll(PLACEHOLDER)].map((m) => [m.index, m.index + m[0].length]);
  const tokens = [...text.matchAll(WORD)]
    .map((m) => ({ word: m[0], start: m.index, end: m.index + m[0].length }))
    .filter(({ start }) => !taken.some(([from, to]) => start >= from && start < to));

  /** Whether this word is a name here, and if the words around it are what say so. */
  const judge = (index: number, beside: boolean): false | 'listed' | 'certain' => {
    const { word, start, end } = tokens[index];
    const key = plain(word);
    const capital = hasCapital(word);
    const inLists = known.has(key) || NAMES.has(key) || WORD_NAMES.has(key) || MONTHS.has(key);
    // Most words stop here, before anything around them is read.
    const titled =
      SURNAMES.has(key) && TITLE_BEFORE.test(text.slice(Math.max(0, start - 12), start));
    if (titled) {
      return 'certain';
    }
    if (!inLists && (NOT_NAMES.has(key) || (!capital && tokens[index - 1]?.word !== 'named'))) {
      return false;
    }
    const before = text.slice(Math.max(0, start - 60), start);
    const after = text.slice(end, end + 60);
    if (key.length < 2 || /^['’]t\b/i.test(after)) {
      return false;
    }
    if (known.has(key) && capital && !WORD_NAMES.has(key)) {
      return 'certain';
    }
    if (key === 'eve' && /(?:christmas|years?|year['’]s)\s+$/i.test(before)) {
      return false;
    }
    if (PLACES.has(key) && PLACE_BEFORE.test(before)) {
      return false;
    }
    const pointedAt =
      RELATION_BEFORE.test(before) || TITLE_BEFORE.test(before) || NAMED_BEFORE.test(before);
    const starts = SENTENCE_START.test(before);
    if (MONTHS.has(key)) {
      const person = pointedAt || DONE_TO_BEFORE.test(before) || DID_AFTER.test(after);
      return capital && person ? 'listed' : false;
    }
    if (NAMES.has(key)) {
      return capital || !NEEDS_CAPITAL.has(key) || pointedAt ? 'listed' : false;
    }
    if (WORD_NAMES.has(key)) {
      if (!capital) {
        return pointedAt && !DID_NOT_NAME.has(key) ? 'listed' : false;
      }
      if (starts || isShouted(word)) {
        const again = known.has(key) && STILL_THEM.test(after);
        return pointedAt || again || DID_AFTER.test(after) ? 'listed' : false;
      }
      return /\b(?:the|an?|this|that|every|no|my|his|her|our|their|your)\s+$/i.test(before) &&
        !pointedAt
        ? false
        : 'listed';
    }
    if (!capital) {
      return /\bnamed\s+$/i.test(before) && key.length > 2 && !key.endsWith('ly')
        ? 'certain'
        : false;
    }
    // Not a name on any list, so only the words around it can tell.
    if (isShouted(word) && word.length < 5) {
      return false;
    }
    const owner = !starts && /^['’]s\s+[a-z]/.test(after);
    // "Xiu and Sam", or "Sam, Xiu": one of a list of people.
    const next = tokens[index + 1];
    const listed =
      beside ||
      (next !== undefined &&
        LISTED_WITH.test(text.slice(end, next.start)) &&
        hasCapital(next.word) &&
        NAMES.has(plain(next.word)));
    return (listed && !starts) ||
      pointedAt ||
      DONE_TO_BEFORE.test(before) ||
      owner ||
      DID_AFTER.test(after)
      ? 'certain'
      : false;
  };

  const found: Found[] = [];
  for (let i = 0; i < tokens.length; i += 1) {
    const first = tokens[i];
    const previous = found.at(-1);
    const verdict = judge(
      i,
      previous !== undefined && LISTED_WITH.test(text.slice(previous.end, first.start)),
    );
    if (!verdict) {
      continue;
    }
    // Their surname, or an initial, goes with it.
    const surnames: string[] = [];
    let end = first.end;
    let shown = first.word;
    while (surnames.length < 3 && i + 1 < tokens.length) {
      const next = tokens[i + 1];
      const key = plain(next.word);
      const joined =
        /^(?:[ \t]|-)$/.test(text.slice(end, next.start)) ||
        (end - tokens[i].start === 1 && text.slice(end, next.start) === '. ');
      const surname = hasCapital(first.word)
        ? hasCapital(next.word) &&
          !NOT_NAMES.has(key) &&
          !(isShouted(first.word) && key.length > 1 && !SURNAMES.has(key))
        : SURNAMES.has(key);
      // "Soo-jin" is one name.
      const hyphenated = text.slice(end, next.start) === '-' && next.word.length < 5;
      if (hyphenated) {
        end = next.end;
        shown = text.slice(first.start, end);
        i += 1;
        continue;
      }
      if (!joined || !surname) {
        break;
      }
      surnames.push(key);
      end = next.end;
      i += 1;
    }
    found.push({
      start: first.start,
      end,
      name: first.word,
      shown,
      surnames: surnames.filter((key) => key.length > 2),
      certain: verdict === 'certain',
    });
  }
  return found;
}

// ---- Putting it together ---------------------------------------------------------------------

/**
 * Hides who everyone is across one request. The same person gets the same "[Person 1]" in every
 * text, so the AI can still follow who did what. The names never leave this object: `restore`
 * puts them back into the AI's answer, on the phone.
 */
export function createMasker(texts: readonly string[]): Masker {
  /** First name or surname, to the person's number. */
  const people = new Map<string, number>();
  const shown = new Map<number, string>();
  /** Names only the words around them gave away, or a chat's senders: then hidden everywhere. */
  const known = new Set<string>();
  /** The emails, numbers and so on that were hidden, by what stands in for them. */
  const details = new Map<string, Set<string>>();
  // A "Person 2" that's already there, from the phone or typed by the person, keeps its meaning.
  const used = new Set(
    texts.flatMap((text) => [...text.matchAll(/\bPerson (\d+)\b/g)].map((m) => Number(m[1]))),
  );
  let last = 0;

  const label = (name: string, surnames: string[], shownAs = name): string => {
    const key = plain(name);
    let id = people.get(key);
    if (id === undefined) {
      do {
        last += 1;
      } while (used.has(last));
      id = last;
      people.set(key, id);
      shown.set(id, shownAs);
    }
    for (const surname of surnames) {
      if (!people.has(surname)) {
        people.set(surname, id);
        known.add(surname);
      }
    }
    return `[Person ${id}]`;
  };

  const hide = (kind: string, found: string): string => {
    details.set(kind, (details.get(kind) ?? new Set()).add(found));
    return `[${kind}]`;
  };

  const hideDetails = (text: string): string => {
    let clean = text
      .replace(EMAIL, (found) => hide('email', found))
      .replace(SPOKEN_EMAIL, (found) => hide('email', found))
      .replace(LINK, (found) => hide('link', found))
      .replace(
        HANDLE,
        (found, before: string) => before + hide('handle', found.slice(before.length)),
      )
      .replace(BARE_HANDLE, (found) => hide('handle', found))
      .replace(HANDLE_ON_APP, (found) => hide('handle', found))
      .replace(
        APP_HANDLE,
        (found, before: string) => before + hide('handle', found.slice(before.length)),
      )
      .replace(
        NAMED_HANDLE,
        (found, before: string) => before + hide('handle', found.slice(before.length)),
      );
    for (const address of ADDRESSES) {
      clean = clean.replace(address, (found) => hide('address', found));
    }
    return clean
      .replace(DATE_OR_NUMBER, (found, at: number, whole: string) =>
        isPersonal(found, whole.slice(Math.max(0, at - 40), at)) ? hide('number', found) : found,
      )
      .replace(SPOKEN_NUMBER, (found) => hide('number', found));
  };

  /** The names at the start of a pasted chat's lines, keeping the person's own lines. */
  const hideSenders = (text: string): string => {
    const lines = new Map<string, number>();
    for (const [, , sender] of text.matchAll(SENDER)) {
      lines.set(sender, (lines.get(sender) ?? 0) + 1);
    }
    return text.replace(SENDER, (line, prefix: string, sender: string) => {
      const name = sender.trim();
      const [first, ...rest] = [...name.matchAll(WORD)].map((m) => m[0]);
      const keys = [first, ...rest].filter(Boolean).map(plain);
      if (SELF.test(name) || (keys.length > 0 && keys.every((key) => NOT_NAMES.has(key)))) {
        return line;
      }
      const stamped = prefix.trim() !== '';
      const nameLike = [first, ...rest].every(
        (part) => part && (hasCapital(part) || NAMES.has(plain(part)) || SURNAMES.has(plain(part))),
      );
      if (!stamped && (keys.length > 3 || (keys.length > 1 && !nameLike) || HEADING.has(keys[0]))) {
        // "The thing is: I’m tired" is the person talking, not someone in a chat.
        return line;
      }
      const isChat = stamped || (lines.get(sender) ?? 0) > 1;
      if (!first || NOT_NAMES.has(keys[0]) || !(isChat || NAMES.has(keys[0]))) {
        // A number, an emoji or a word: someone, but not a name to look for elsewhere.
        return `${prefix}Them: `;
      }
      const surnames = rest.map(plain).filter((key) => key.length > 2 && !NOT_NAMES.has(key));
      const mark = label(first, surnames);
      if (keys[0].length > 1) {
        known.add(keys[0]);
      }
      return `${prefix}${mark}: `;
    });
  };

  const hideNames = (text: string): string => {
    let clean = '';
    let from = 0;
    for (const { start, end, name, shown: shownAs, surnames, certain } of findNames(text, known)) {
      if (certain || WORD_NAMES.has(plain(name))) {
        known.add(plain(name));
      }
      clean += text.slice(from, start) + label(name, surnames, shownAs);
      from = end;
    }
    return clean + text.slice(from);
  };

  const mask = (text: string) => hideNames(hideSenders(hideDetails(text)));

  // Once through everything first, so a name learned late is hidden where it came up early. A
  // text's result is kept until something new is learned.
  const done = new Map<string, { clean: string; knew: number }>();
  const maskOnce = (text: string): string => {
    const earlier = done.get(text);
    if (earlier && earlier.knew === known.size) {
      return earlier.clean;
    }
    const knew = known.size;
    const clean = mask(text);
    done.set(text, { clean, knew });
    return clean;
  };
  texts.forEach(maskOnce);

  const restoreText = (text: string): string =>
    text
      .replace(/\[?\bPerson (\d+)\b\]?/g, (found, id: string) => shown.get(Number(id)) ?? found)
      .replace(/\[(email|link|handle|number|address)\]/g, (found, kind: string) => {
        const [only, ...others] = details.get(kind) ?? [];
        return only !== undefined && others.length === 0 ? only : found;
      });

  const restore = <Value>(value: Value): Value => {
    if (typeof value === 'string') {
      return restoreText(value) as Value;
    }
    if (Array.isArray(value)) {
      return value.map(restore) as Value;
    }
    if (value !== null && typeof value === 'object') {
      return Object.fromEntries(
        Object.entries(value).map(([key, item]) => [key, restore(item)]),
      ) as Value;
    }
    return value;
  };

  return { mask: maskOnce, restore };
}

/** One text on its own, when nothing has to be put back. */
export function maskSensitive(text: string): string {
  return createMasker([text]).mask(text);
}
