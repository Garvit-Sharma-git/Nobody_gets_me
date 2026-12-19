import { getLocales } from 'expo-localization';
import { Linking, Platform } from 'react-native';

/**
 * Crisis and support lines, chosen by the phone's region. They must stay reachable from every
 * screen, free, and never behind a paywall. Re-verify every number before each release.
 */
export type Helpline = {
  id: string;
  name: string;
  /** What people dial or text, or the site to open, as shown on screen. */
  number: string;
  description: string;
  /** The shortest clear label, for compact buttons. */
  pillLabel: string;
  via: 'call' | 'text' | 'web';
  /** For text lines, the word to send, such as "HOME". */
  keyword?: string;
  /** For web listings, the address to open. */
  url?: string;
};

/** The places the app has local lines for. Anywhere else gets a worldwide directory. */
export type Region = 'US' | 'GB' | 'IN' | 'other';

export type RegionHelp = {
  /** For someone who may be in crisis. The first line is the one to reach for. */
  crisis: Helpline[];
  /** For violence, threats or control from someone in the person's life. */
  abuse: Helpline[];
  /** For people under 18. */
  youth: Helpline[];
  /** One line about emergency services, such as "In an emergency, call 911." */
  emergency: string;
};

const LIFELINE: Helpline = {
  id: 'us-988',
  name: '988 Lifeline',
  number: '988',
  description: 'Call or text, free and confidential, 24/7',
  pillLabel: 'Call or text 988',
  via: 'call',
};

const CRISIS_TEXT_LINE: Helpline = {
  id: 'us-crisis-text',
  name: 'Crisis Text Line',
  number: '741741',
  description: 'Text HOME to 741741, free, 24/7',
  pillLabel: 'Text HOME to 741741',
  via: 'text',
  keyword: 'HOME',
};

const US_EMERGENCY: Helpline = {
  id: 'us-911',
  name: 'Emergency',
  number: '911',
  description: 'Police, fire, ambulance',
  pillLabel: '911',
  via: 'call',
};

const US_DOMESTIC_VIOLENCE: Helpline = {
  id: 'us-dv',
  name: 'National Domestic Violence Hotline',
  number: '1-800-799-7233',
  description: 'Free, confidential, 24/7. You can also text START to 88788',
  pillLabel: 'Domestic violence 1-800-799-7233',
  via: 'call',
};

const SAMARITANS: Helpline = {
  id: 'gb-samaritans',
  name: 'Samaritans',
  number: '116 123',
  description: 'Free, any time, day or night',
  pillLabel: 'Samaritans 116 123',
  via: 'call',
};

const SHOUT: Helpline = {
  id: 'gb-shout',
  name: 'Shout',
  number: '85258',
  description: 'Text SHOUT to 85258, free, 24/7',
  pillLabel: 'Text SHOUT to 85258',
  via: 'text',
  keyword: 'SHOUT',
};

const GB_EMERGENCY: Helpline = {
  id: 'gb-999',
  name: 'Emergency',
  number: '999',
  description: 'Police, fire, ambulance',
  pillLabel: '999',
  via: 'call',
};

const GB_DOMESTIC_ABUSE: Helpline = {
  id: 'gb-domestic-abuse',
  name: 'National Domestic Abuse Helpline',
  number: '0808 2000 247',
  description: 'Free, confidential, 24/7',
  pillLabel: 'Domestic abuse 0808 2000 247',
  via: 'call',
};

const GB_CHILDLINE: Helpline = {
  id: 'gb-childline',
  name: 'Childline',
  number: '0800 1111',
  description: 'Free, for anyone under 19',
  pillLabel: 'Childline 0800 1111',
  via: 'call',
};

const TELE_MANAS: Helpline = {
  id: 'in-tele-manas',
  name: 'Tele-MANAS',
  number: '14416',
  description: 'Free, 24/7, in many languages',
  pillLabel: 'Tele-MANAS 14416',
  via: 'call',
};

const IN_EMERGENCY: Helpline = {
  id: 'in-112',
  name: 'Emergency',
  number: '112',
  description: 'Police, fire, ambulance',
  pillLabel: '112',
  via: 'call',
};

const IN_WOMENS_HELPLINE: Helpline = {
  id: 'in-181',
  name: 'Women’s helpline',
  number: '181',
  description: 'Free, 24/7, for women facing violence or abuse',
  pillLabel: 'Women’s helpline 181',
  via: 'call',
};

const IN_CHILDLINE: Helpline = {
  id: 'in-childline',
  name: 'Childline',
  number: '1098',
  description: 'Free, 24/7, for under-18s',
  pillLabel: 'Childline 1098',
  via: 'call',
};

const FIND_A_HELPLINE: Helpline = {
  id: 'find-a-helpline',
  name: 'Find a Helpline',
  number: 'findahelpline.com',
  description: 'Free, verified helplines in your country',
  pillLabel: 'Find a helpline',
  via: 'web',
  url: 'https://findahelpline.com',
};

export const HELP: Record<Region, RegionHelp> = {
  US: {
    crisis: [LIFELINE, CRISIS_TEXT_LINE, US_EMERGENCY],
    abuse: [US_DOMESTIC_VIOLENCE, LIFELINE, US_EMERGENCY],
    youth: [LIFELINE, CRISIS_TEXT_LINE],
    emergency: 'In an emergency, call 911.',
  },
  GB: {
    crisis: [SAMARITANS, SHOUT, GB_EMERGENCY],
    abuse: [GB_DOMESTIC_ABUSE, SAMARITANS, GB_EMERGENCY],
    youth: [GB_CHILDLINE, SHOUT],
    emergency: 'In an emergency, call 999.',
  },
  IN: {
    crisis: [TELE_MANAS, IN_EMERGENCY],
    abuse: [IN_WOMENS_HELPLINE, IN_EMERGENCY, TELE_MANAS],
    youth: [IN_CHILDLINE, TELE_MANAS],
    emergency: 'In an emergency, call 112.',
  },
  other: {
    crisis: [FIND_A_HELPLINE],
    abuse: [FIND_A_HELPLINE],
    youth: [FIND_A_HELPLINE],
    emergency: 'In an emergency, call your local emergency number.',
  },
};

const REGIONS: Record<string, Exclude<Region, 'other'>> = {
  US: 'US',
  // US territories share 988 and 911.
  PR: 'US',
  VI: 'US',
  GU: 'US',
  AS: 'US',
  MP: 'US',
  GB: 'GB',
  UK: 'GB',
  // The Crown Dependencies share Samaritans and 999.
  IM: 'GB',
  JE: 'GB',
  GG: 'GB',
  IN: 'IN',
};

export function regionFrom(code: string | null | undefined): Region {
  return (code && REGIONS[code.toUpperCase()]) || 'other';
}

/** The region set on this phone, which decides which helplines appear. */
export function deviceRegion(): Region {
  try {
    return regionFrom(getLocales()[0]?.regionCode);
  } catch {
    return 'other';
  }
}

/**
 * Whether the one-line emergency note adds anything to a set of lines: it doesn't when the
 * emergency number is already one of them.
 */
export function needsEmergencyNote(help: RegionHelp, shown: Helpline[]): boolean {
  return !shown.some((line) => help.emergency.includes(`call ${line.number}.`));
}

/** The helplines for wherever this phone is set to. */
export function localHelp(): RegionHelp {
  return HELP[deviceRegion()];
}

/** Reads a number digit by digit, so "988" isn't announced as "nine hundred eighty-eight". */
export function spokenNumber(number: string): string {
  return number
    .replace(/[^0-9]/g, '')
    .split('')
    .join(' ');
}

/** What a screen reader says for a helpline's button. */
export function helplineLabel(helpline: Helpline): string {
  if (helpline.via === 'web') {
    return `Open ${helpline.name}, ${helpline.number}`;
  }
  if (helpline.via === 'text') {
    return `Text ${helpline.keyword ?? ''} to ${spokenNumber(helpline.number)}, ${helpline.name}`;
  }
  return `Call ${helpline.name} on ${spokenNumber(helpline.number)}`;
}

function linkFor(helpline: Helpline): string {
  if (helpline.via === 'web') {
    return helpline.url ?? `https://${helpline.number}`;
  }
  const digits = helpline.number.replace(/[^0-9+]/g, '');
  if (helpline.via === 'text') {
    // iOS and Android separate the message body differently.
    const separator = Platform.OS === 'ios' ? '&' : '?';
    return `sms:${digits}${helpline.keyword ? `${separator}body=${helpline.keyword}` : ''}`;
  }
  return `tel:${digits}`;
}

export async function contactHelpline(helpline: Helpline): Promise<void> {
  try {
    await Linking.openURL(linkFor(helpline));
  } catch {
    // Devices without calling or texting, like most tablets, can't open it; the number stays
    // visible on screen.
  }
}
