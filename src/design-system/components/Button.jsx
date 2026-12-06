/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Loader2 } from 'lucide-react';

const VARIANT_CLASSES = {
  primary:
    'bg-[#2563EB] hover:bg-[#1D4ED8] active:bg-[#1E40AF] text-white border border-transparent shadow-xs hover:shadow-sm focus-visible:ring-[#2563EB]',
  secondary:
    'bg-[#142B4A] hover:bg-[#0F223B] active:bg-[#0A182B] text-white border border-transparent shadow-xs hover:shadow-sm focus-visible:ring-[#142B4A]',
  outline:
    'bg-[#FFFFFF] hover:bg-[#F6F8FC] active:bg-[#EFF6FF]/60 text-[#172033] border border-[#E2E8F0] hover:border-[#CBD5E1] focus-visible:ring-[#2563EB]',
  ghost:
    'bg-transparent hover:bg-[#EFF6FF] active:bg-[#DBEAFE]/60 text-[#172033] hover:text-[#2563EB] border border-transparent focus-visible:ring-[#2563EB]',
  danger:
    'bg-[#DC2626] hover:bg-[#B91C1C] active:bg-[#991B1B] text-white border border-transparent shadow-xs hover:shadow-sm focus-visible:ring-[#DC2626]',
  success:
    'bg-[#16A34A] hover:bg-[#15803D] active:bg-[#166534] text-white border border-transparent shadow-xs hover:shadow-sm focus-visible:ring-[#16A34A]',
};

const SIZE_CLASSES = {
  sm: 'text-xs px-3 py-1.5 gap-1.5 rounded-lg',
  md: 'text-sm px-4 py-2 gap-2 rounded-lg',
  lg: 'text-sm px-5 py-2.5 gap-2 rounded-xl',
};

const ICON_SIZE_CLASSES = {
  sm: 'w-3.5 h-3.5',
  md: 'w-4 h-4',
  lg: 'w-4 h-4',
};

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  onClick,
  type = 'button',
  disabled = false,
  loading = false,
  fullWidth = false,
  className = '',
  icon,
  Icon,
  iconRight: IconRight,
  ...rest
}) {
  const LeftIcon = icon || Icon;
  const isDisabled = disabled || loading;
  const variantClass = VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary;
  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;
  const iconClass = ICON_SIZE_CLASSES[size] || ICON_SIZE_CLASSES.md;

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={`inline-flex items-center justify-center font-medium transition-all duration-150 active:scale-[0.98] motion-reduce:active:scale-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none select-none cursor-pointer ${variantClass} ${sizeClass} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...rest}
    >
      {loading ? (
        <Loader2 className={`${iconClass} animate-spin shrink-0`} aria-hidden="true" />
      ) : (
        LeftIcon && <LeftIcon className={`${iconClass} shrink-0`} aria-hidden="true" />
      )}
      {children && <span>{children}</span>}
      {!loading && IconRight && (
        <IconRight className={`${iconClass} shrink-0`} aria-hidden="true" />
      )}
    </button>
  );
}
