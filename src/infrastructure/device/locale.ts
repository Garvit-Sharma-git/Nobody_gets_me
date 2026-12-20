import { getLocales } from 'expo-localization';

import { HELP, type Region, regionFrom, type RegionHelp } from '@/domain/safety/helplines';

/** The language calls speak and listen in: the phone's English, or US English. */
export function callLanguage(): string {
  try {
    const tag = getLocales()[0]?.languageTag;
    return tag?.toLowerCase().startsWith('en') ? tag : 'en-US';
  } catch {
    return 'en-US';
  }
}

/** The region set on this phone, which decides which helplines appear. */
export function deviceRegion(): Region {
  try {
    return regionFrom(getLocales()[0]?.regionCode);
  } catch {
    return 'other';
  }
}

/** The helplines for wherever this phone is set to. */
export function localHelp(): RegionHelp {
  return HELP[deviceRegion()];
}
