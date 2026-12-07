import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

/**
 * tailwind-merge that knows the NumanX token names (see src/index.css and DESIGN.md), so
 * `cn('rounded-btn', 'rounded-full')` keeps only the last radius, as Tailwind sizes always did.
 * Add a name here when a new token creates a new utility class.
 */
export const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      radius: ['nx-sm', 'cell', 'btn', 'card', 'panel', 'board', 'pill'],
      shadow: ['float', 'sign'],
      spacing: ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8'],
      text: ['poster'],
      ease: ['nx'],
    },
  },
});

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
