/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

const VARIANT_CLASSES = {
  standard:
    'bg-gradient-to-b from-[#FFFFFF] to-[#FCFBF8] border-[#DFD8CA] shadow-[0_2px_6px_-1px_rgba(20,43,74,0.05),inset_0_1px_0_rgba(255,255,255,0.9)] sb-card-surface',
  metric:
    'bg-gradient-to-b from-[#FFFFFF] via-[#FFFFFF] to-[#FAF7EF]/85 border-[#DFD8CA] shadow-[0_2px_8px_-2px_rgba(20,43,74,0.06),inset_0_1px_0_rgba(255,255,255,0.95)] sb-card-elevate group',
  interactive:
    'bg-gradient-to-b from-[#FFFFFF] via-[#FFFFFF] to-[#F4F8FF]/70 border-[#DFD8CA] shadow-[0_2px_8px_-2px_rgba(20,43,74,0.06),inset_0_1px_0_rgba(255,255,255,0.95)] sb-card-elevate cursor-pointer focus-within:ring-2 focus-within:ring-[#2563EB]/25 group',
  chart:
    'bg-gradient-to-b from-[#FFFFFF] to-[#FCFBF8] border-[#DFD8CA] shadow-[0_2px_10px_-2px_rgba(20,43,74,0.06),inset_0_1px_0_rgba(255,255,255,0.9)] sb-card-surface',
};

const PADDING_CLASSES = {
  none: 'p-0',
  sm: 'p-4',
  md: 'p-5',
  lg: 'p-6',
};

export default function Card({
  children,
  className = '',
  title,
  action,
  subtitle,
  variant = 'standard',
  padding = 'md',
  noDivider = false,
  hoverable = false,
  onClick,
  ...rest
}) {
  const variantClass = VARIANT_CLASSES[variant] || VARIANT_CLASSES.standard;
  const paddingClass = PADDING_CLASSES[padding] || PADDING_CLASSES.md;
  const hoverClass = hoverable ? 'sb-card-elevate' : '';
  const interactiveProps = onClick
    ? {
        role: 'button',
        tabIndex: 0,
        onClick,
        onKeyDown: (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onClick(e);
          }
        },
      }
    : {};

  return (
    <div
      className={`rounded-2xl border ${variantClass} ${hoverClass} ${paddingClass} ${className}`}
      {...interactiveProps}
      {...rest}
    >
      {(title || action || subtitle) && (
        <div
          className={`flex items-start justify-between gap-4 mb-4 ${
            noDivider ? '' : 'pb-3 border-b border-[#EAE3D5]'
          }`}
        >
          <div className="min-w-0">
            {title && (
              <h3 className="text-base font-semibold text-[#142B4A] leading-snug tracking-tight">
                {title}
              </h3>
            )}
            {subtitle && (
              <p className="text-xs text-[#64748B] mt-0.5 leading-normal">
                {subtitle}
              </p>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      {children}
    </div>
  );
}

export function MetricCard({
  label,
  value,
  meta,
  trend,
  trendVariant = 'neutral',
  icon: Icon,
  iconTone = 'blue',
  className = '',
  onClick,
}) {
  const toneClasses = {
    blue: 'bg-[#EFF6FF] text-[#2563EB]',
    navy: 'bg-[#142B4A]/10 text-[#142B4A]',
    success: 'bg-[#F0FDF4] text-[#16A34A]',
    warning: 'bg-[#FFFBEB] text-[#D97706]',
    error: 'bg-[#FEF2F2] text-[#DC2626]',
  };

  const trendClasses = {
    success: 'text-[#16A34A]',
    warning: 'text-[#D97706]',
    error: 'text-[#DC2626]',
    info: 'text-[#2563EB]',
    neutral: 'text-[#64748B]',
  };

  return (
    <Card
      variant={onClick ? 'interactive' : 'metric'}
      onClick={onClick}
      className={`flex items-center justify-between gap-4 relative overflow-hidden ${className}`}
    >
      <div className="min-w-0">
        {label && (
          <p className="text-xs font-semibold text-[#5B6B82] uppercase tracking-wider">
            {label}
          </p>
        )}
        <div className="text-2xl font-bold text-[#142B4A] mt-1 tracking-tight tabular-nums">
          {value}
        </div>
        {(trend || meta) && (
          <p className={`text-xs font-medium mt-1 ${trendClasses[trendVariant] || trendClasses.neutral}`}>
            {trend || meta}
          </p>
        )}
      </div>
      {Icon && (
        <div
          className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border border-[#DFD8CA]/60 shadow-xs transition-transform duration-200 group-hover:scale-105 ${
            toneClasses[iconTone] || toneClasses.blue
          }`}
        >
          <Icon className="w-5 h-5" aria-hidden="true" />
        </div>
      )}
    </Card>
  );
}

export function InteractiveCard({ children, onClick, className = '', ...rest }) {
  return (
    <Card variant="interactive" onClick={onClick} className={className} {...rest}>
      {children}
    </Card>
  );
}

export function ChartContainer({
  title,
  subtitle,
  action,
  heightClass = 'h-72',
  children,
  className = '',
  ...rest
}) {
  return (
    <Card
      variant="chart"
      title={title}
      subtitle={subtitle}
      action={action}
      className={className}
      {...rest}
    >
      <div className={`w-full ${heightClass}`}>{children}</div>
    </Card>
  );
}
