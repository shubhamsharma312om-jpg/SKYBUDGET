/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const tokens = {
  colors: {
    primary: {
      deepNavy: '#142B4A',
      aviationBlue: '#2563EB',
      aviationBlueHover: '#1D4ED8',
      lightBlue: '#EFF6FF',
    },
    neutral: {
      mainBackground: '#F6F8FC',
      surface: '#FFFFFF',
      surfaceSubtle: '#F8FAFC',
      primaryText: '#172033',
      secondaryText: '#64748B',
      border: '#E2E8F0',
      borderStrong: '#CBD5E1',
    },
    status: {
      success: '#16A34A',
      successBg: '#F0FDF4',
      warning: '#D97706',
      warningBg: '#FFFBEB',
      error: '#DC2626',
      errorBg: '#FEF2F2',
      info: '#2563EB',
      infoBg: '#EFF6FF',
    },
  },
  typography: {
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    scale: {
      xs: { fontSize: '0.75rem', lineHeight: '1rem' },
      sm: { fontSize: '0.875rem', lineHeight: '1.25rem' },
      base: { fontSize: '1rem', lineHeight: '1.5rem' },
      lg: { fontSize: '1.125rem', lineHeight: '1.75rem' },
      xl: { fontSize: '1.25rem', lineHeight: '1.75rem' },
      '2xl': { fontSize: '1.5rem', lineHeight: '2rem' },
    },
    weights: {
      regular: 400,
      medium: 500,
      semibold: 600,
      bold: 700,
    },
  },
  spacing: {
    1: '0.25rem',
    2: '0.5rem',
    3: '0.75rem',
    4: '1rem',
    5: '1.25rem',
    6: '1.5rem',
    8: '2rem',
    10: '2.5rem',
    12: '3rem',
  },
  radii: {
    sm: '0.375rem',
    md: '0.5rem',
    lg: '0.75rem',
    xl: '1rem',
    full: '9999px',
  },
  shadows: {
    xs: '0 1px 2px rgba(20, 43, 74, 0.04)',
    sm: '0 1px 3px rgba(20, 43, 74, 0.06), 0 1px 2px rgba(20, 43, 74, 0.04)',
    md: '0 4px 12px rgba(20, 43, 74, 0.08)',
    lg: '0 12px 28px rgba(20, 43, 74, 0.12)',
  },
  icons: {
    xs: 'w-3.5 h-3.5',
    sm: 'w-4 h-4',
    md: 'w-5 h-5',
    lg: 'w-6 h-6',
    xl: 'w-8 h-8',
  },
};
