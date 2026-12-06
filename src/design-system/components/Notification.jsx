/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { CheckCircle2, AlertTriangle, AlertCircle, Info, X } from 'lucide-react';

const VARIANT_CONFIG = {
  info: {
    container: 'bg-[#EFF6FF] border-[#2563EB]/25 text-[#142B4A]',
    iconColor: 'text-[#2563EB]',
    Icon: Info,
  },
  success: {
    container: 'bg-[#F0FDF4] border-[#16A34A]/25 text-[#172033]',
    iconColor: 'text-[#16A34A]',
    Icon: CheckCircle2,
  },
  warning: {
    container: 'bg-[#FFFBEB] border-[#D97706]/30 text-[#172033]',
    iconColor: 'text-[#D97706]',
    Icon: AlertTriangle,
  },
  error: {
    container: 'bg-[#FEF2F2] border-[#DC2626]/30 text-[#172033]',
    iconColor: 'text-[#DC2626]',
    Icon: AlertCircle,
  },
};

export default function Notification({
  variant = 'info',
  title,
  message,
  children,
  onDismiss,
  action,
  className = '',
}) {
  const config = VARIANT_CONFIG[variant] || VARIANT_CONFIG.info;
  const StatusIcon = config.Icon;

  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={`rounded-xl border px-4 py-3.5 flex items-start justify-between gap-3 sb-card-surface ${config.container} ${className}`}
    >
      <div className="flex items-start gap-3 min-w-0">
        <StatusIcon className={`w-5 h-5 shrink-0 mt-0.5 ${config.iconColor}`} aria-hidden="true" />
        <div className="min-w-0 text-sm">
          {title && <p className="font-semibold text-[#172033] leading-snug">{title}</p>}
          {message && <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">{message}</p>}
          {children}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {action}
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss notification"
            className="p-1 rounded-lg text-[#64748B] hover:text-[#172033] hover:bg-black/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
