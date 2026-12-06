/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

const VARIANT_CLASSES = {
  standard: 'bg-[#FFFFFF] border-[#E2E8F0] shadow-[0_1px_2px_rgba(20,43,74,0.04)] sb-card-surface',
  metric:
    'bg-[#FFFFFF] border-[#E2E8F0] shadow-[0_1px_2px_rgba(20,43,74,0.04)] sb-card-elevate group',
  interactive:
    'bg-[#FFFFFF] border-[#E2E8F0] shadow-[0_1px_2px_rgba(20,43,74,0.04)] sb-card-elevate cursor-pointer focus-within:ring-2 focus-within:ring-[#2563EB]/25 group',
  chart: 'bg-[#FFFFFF] border-[#E2E8F0] shadow-[0_1px_3px_rgba(20,43,74,0.05)] sb-card-surface',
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
      className={`rounded-xl border ${variantClass} ${hoverClass} ${paddingClass} ${className}`}
      {...interactiveProps}
      {...rest}
    >
      {(title || action || subtitle) && (
        <div
          className={`flex items-start justify-between gap-4 mb-4 ${
            noDivider ? '' : 'pb-3 border-b border-[#E2E8F0]'
          }`}
        >
          <div className="min-w-0">
            {title && (
              <h3 className="text-base font-semibold text-[#172033] leading-snug">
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
      className={`flex items-center justify-between gap-4 ${className}`}
    >
      <div className="min-w-0">
        {label && (
          <p className="text-xs font-semibold text-[#64748B] uppercase tracking-wider">
            {label}
          </p>
        )}
        <div className="text-2xl font-bold text-[#172033] mt-1 tracking-tight">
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
          className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${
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
