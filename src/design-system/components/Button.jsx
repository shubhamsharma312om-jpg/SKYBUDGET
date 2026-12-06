/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Loader2 } from 'lucide-react';

const VARIANT_CLASSES = {
  primary:
    'bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] hover:from-[#1D4ED8] hover:to-[#1E40AF] active:bg-[#1E40AF] text-white border border-[#1D4ED8]/20 shadow-[0_2px_8px_-2px_rgba(37,99,235,0.45)] hover:shadow-[0_4px_14px_-2px_rgba(37,99,235,0.5)] focus-visible:ring-[#2563EB]',
  secondary:
    'bg-gradient-to-r from-[#142B4A] to-[#1D3B63] hover:from-[#0F223B] hover:to-[#142B4A] active:bg-[#0A182B] text-white border border-[#0F223B]/20 shadow-[0_2px_8px_-2px_rgba(20,43,74,0.35)] hover:shadow-[0_4px_12px_-2px_rgba(20,43,74,0.42)] focus-visible:ring-[#142B4A]',
  outline:
    'bg-[#FFFFFF] hover:bg-[#FAF7EF] active:bg-[#EFF6FF]/60 text-[#142B4A] border border-[#D8D0C0] hover:border-[#2563EB]/45 shadow-[0_1px_2px_rgba(20,43,74,0.04)] focus-visible:ring-[#2563EB]',
  ghost:
    'bg-transparent hover:bg-[#EFF6FF]/80 active:bg-[#DBEAFE]/60 text-[#142B4A] hover:text-[#2563EB] border border-transparent focus-visible:ring-[#2563EB]',
  danger:
    'bg-gradient-to-r from-[#DC2626] to-[#B91C1C] hover:from-[#B91C1C] hover:to-[#991B1B] active:bg-[#991B1B] text-white border border-transparent shadow-xs hover:shadow-sm focus-visible:ring-[#DC2626]',
  success:
    'bg-gradient-to-r from-[#16A34A] to-[#15803D] hover:from-[#15803D] hover:to-[#166534] active:bg-[#166534] text-white border border-transparent shadow-xs hover:shadow-sm focus-visible:ring-[#16A34A]',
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
