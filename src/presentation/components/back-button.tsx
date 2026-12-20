import { useRouter } from 'expo-router';

import { IconButton } from '@/presentation/components/icon-button';

export function BackButton() {
  const router = useRouter();
  return <IconButton icon="chevron-back" label="Back" onPress={() => router.back()} />;
}
