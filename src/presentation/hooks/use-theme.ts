import { colors } from '@/presentation/theme/colors';

/** The app has a single light theme. Components read colours through this hook. */
export function useTheme() {
  return { colors };
}
