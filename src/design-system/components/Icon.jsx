/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

const ICON_SIZE_MAP = {
  xs: 'w-3.5 h-3.5',
  sm: 'w-4 h-4',
  md: 'w-5 h-5',
  lg: 'w-6 h-6',
  xl: 'w-8 h-8',
};

export default function Icon({ icon: LucideIcon, size = 'sm', className = '', label, ...rest }) {
  if (!LucideIcon) return null;
  const sizeClass = ICON_SIZE_MAP[size] || ICON_SIZE_MAP.sm;

  return (
    <LucideIcon
      className={`${sizeClass} shrink-0 ${className}`}
      aria-hidden={label ? undefined : true}
      aria-label={label || undefined}
      {...rest}
    />
  );
}
