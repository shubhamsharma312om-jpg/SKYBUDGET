/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

const VARIANT_CLASSES = {
  info: 'bg-[#EFF6FF] text-[#2563EB] border-[#2563EB]/20',
  success: 'bg-[#F0FDF4] text-[#16A34A] border-[#16A34A]/25',
  warning: 'bg-[#FFFBEB] text-[#D97706] border-[#D97706]/25',
  danger: 'bg-[#FEF2F2] text-[#DC2626] border-[#DC2626]/25',
  error: 'bg-[#FEF2F2] text-[#DC2626] border-[#DC2626]/25',
  neutral: 'bg-[#F8FAFC] text-[#64748B] border-[#E2E8F0]',
  navy: 'bg-[#142B4A] text-[#FFFFFF] border-[#142B4A]',
};

const DOT_CLASSES = {
  info: 'bg-[#2563EB]',
  success: 'bg-[#16A34A]',
  warning: 'bg-[#D97706]',
  danger: 'bg-[#DC2626]',
  error: 'bg-[#DC2626]',
  neutral: 'bg-[#64748B]',
  navy: 'bg-[#EFF6FF]',
};

const SIZE_CLASSES = {
  sm: 'px-2 py-0.5 text-[11px]',
  md: 'px-2.5 py-0.5 text-xs',
};

export default function Badge({
  children,
  variant = 'info',
  size = 'md',
  dot = false,
  icon: Icon,
  className = '',
}) {
  const variantClass = VARIANT_CLASSES[variant] || VARIANT_CLASSES.info;
  const dotClass = DOT_CLASSES[variant] || DOT_CLASSES.info;
  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold leading-tight ${variantClass} ${sizeClass} ${className}`}
    >
      {dot && <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotClass}`} aria-hidden="true" />}
      {Icon && <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />}
      <span>{children}</span>
    </span>
  );
}
