/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

export default function Badge({ children, variant = 'info', className = '' }) {
  let variantStyles = {
    info: 'bg-[#62B5F9]/15 text-[#2675F5] border border-[#62B5F9]/30',
    success: 'bg-[#16A36A]/15 text-[#16A36A] border border-[#16A36A]/30',
    warning: 'bg-[#E9A23B]/15 text-[#C27803] border border-[#E9A23B]/30',
    danger: 'bg-[#E05252]/15 text-[#E05252] border border-[#E05252]/30',
    neutral: 'bg-[#E6ECF3] text-[#718096] border border-[#D1DCE8]'
  };

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${variantStyles[variant]} ${className}`}>
      {children}
    </span>
  );
}
