import type { PauseAnimal } from '@/domain/wellbeing/pause-animals';
import type { ColorName } from '@/presentation/theme/colors';

/** Soft colours for the pause's animals. Decoration only, so they never carry text. */
export const animalColors: Record<
  PauseAnimal,
  {
    fur: string;
    /** The outline, and markings such as stripes. */
    shade: string;
    /** A second colour: ears, eye patches, cheeks or a belly. */
    patch: string;
    /** The pastel glow behind it. */
    glow: ColorName;
  }
> = {
  cat: { fur: '#F6CDAE', shade: '#E2A77F', patch: '#F7D3DC', glow: 'mint' },
  puppy: { fur: '#F8EBD8', shade: '#C9A27A', patch: '#D9B289', glow: 'butter' },
  bunny: { fur: '#FBF4F1', shade: '#D6BFB8', patch: '#F7D3DC', glow: 'rose' },
  panda: { fur: '#FDFCFA', shade: '#BDB5AA', patch: '#5C5650', glow: 'mint' },
  fox: { fur: '#F2AC7B', shade: '#CF8250', patch: '#FFF6EC', glow: 'peach' },
  penguin: { fur: '#8CA6BF', shade: '#67849F', patch: '#FFFFFF', glow: 'lavender' },
};

export const animalNose = {
  pink: '#D9837A',
  dark: '#4A423B',
  beak: '#EFB055',
  beakShade: '#D08F35',
};
