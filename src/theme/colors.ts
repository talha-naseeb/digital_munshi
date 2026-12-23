/**
 * Digital Munshi brand colors.
 * Tailwind classes (tailwind.config.js) are the primary way to use these;
 * this file exists for places that need raw values (icons, charts, status bar).
 */
export const colors = {
  primary: '#0f766e',
  primaryDark: '#0a4a44',
  accent: '#f59e0b',
  cream: '#faf6ee',
  ink: '#14201d',
  muted: '#5f6f6a',
  white: '#ffffff',
  danger: '#dc2626',
  success: '#15803d',
} as const;

/** Brand colors for account tiles (initial letter on brand color). */
export const accountBrandColors: Record<string, string> = {
  jazzcash: '#a50034',
  easypaisa: '#4cb050',
  sadapay: '#1d7a6f',
  nayapay: '#5b3df5',
  drawer: '#0b5f57',
  bank: '#334155',
};
