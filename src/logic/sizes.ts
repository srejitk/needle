import type { Effort, Size } from '../db/types';

export const SIZE_ORDER: Size[] = ['full', 'small', 'smallest'];

const SIZE_LABELS: Record<Size, string> = { full: 'Good day', small: 'Ordinary day', smallest: 'Lowest day' };

export function sizeLabel(size: Size): string {
  return SIZE_LABELS[size];
}

/** The effort text for one size. */
export function sizeText(texts: Pick<Effort, 'fullText' | 'smallText' | 'smallestText'>, size: Size): string {
  switch (size) {
    case 'full':
      return texts.fullText;
    case 'small':
      return texts.smallText;
    case 'smallest':
      return texts.smallestText;
  }
}
