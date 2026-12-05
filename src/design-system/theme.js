/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { tokens } from './tokens';

export const theme = {
  colors: {
    deepNavy: tokens.colors.primary.deepNavy,
    aviationBlue: tokens.colors.primary.aviationBlue,
    lightBlue: tokens.colors.primary.lightBlue,
    primaryNavy: tokens.colors.primary.deepNavy,
    electricBlue: tokens.colors.primary.aviationBlue,
    pageBg: tokens.colors.neutral.mainBackground,
    cardBg: tokens.colors.neutral.surface,
    primaryText: tokens.colors.neutral.primaryText,
    secondaryText: tokens.colors.neutral.secondaryText,
    border: tokens.colors.neutral.border,
    success: tokens.colors.status.success,
    warning: tokens.colors.status.warning,
    danger: tokens.colors.status.error,
    error: tokens.colors.status.error,
    info: tokens.colors.status.info,
  },
  typography: tokens.typography,
  spacing: tokens.spacing,
  radii: tokens.radii,
  shadows: tokens.shadows,
  icons: tokens.icons,
  layout: {
    sidebarWidth: '250px',
    headerHeight: '64px',
  },
  card: {
    radius: tokens.radii.lg,
    border: `1px solid ${tokens.colors.neutral.border}`,
    shadow: tokens.shadows.xs,
  },
};
