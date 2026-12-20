import { Linking, Platform } from 'react-native';

import type { Helpline } from '@/domain/safety/helplines';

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
