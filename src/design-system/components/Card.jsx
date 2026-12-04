/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

export default function Card({ children, className = '', title, action, subtitle }) {
  return (
    <div className={`bg-[#FFFFFF] rounded-xl border border-[#E6ECF3] shadow-[0_1px_3px_rgba(0,0,0,0.02)] p-5 ${className}`}>
      {(title || action) && (
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#E6ECF3]">
          <div>
            {title && <h3 className="text-base font-semibold text-[#172B45]">{title}</h3>}
            {subtitle && <p className="text-xs text-[#718096] mt-0.5">{subtitle}</p>}
          </div>
          {action && <div>{action}</div>}
        </div>
      )}
      {children}
    </div>
  );
}
