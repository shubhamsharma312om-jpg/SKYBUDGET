/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Inbox } from 'lucide-react';
import Button from './Button';

export default function EmptyState({
  icon: StateIcon = Inbox,
  title = 'No data available',
  description = 'There are no records to display right now.',
  actionLabel,
  onAction,
  action,
  className = '',
}) {
  return (
    <div
      className={`rounded-2xl border border-dashed border-[#D8D0C0] bg-gradient-to-b from-[#FFFFFF] to-[#FAF7EF] px-6 py-10 text-center flex flex-col items-center justify-center ${className}`}
    >
      <div className="w-11 h-11 rounded-xl bg-[#EFF6FF] border border-[#2563EB]/20 text-[#2563EB] flex items-center justify-center mb-3 shadow-xs">
        <StateIcon className="w-5 h-5" aria-hidden="true" />
      </div>
      <h3 className="text-sm font-semibold text-[#142B4A]">{title}</h3>
      {description && (
        <p className="text-xs text-[#64748B] mt-1 max-w-sm leading-relaxed">{description}</p>
      )}
      {(action || (actionLabel && onAction)) && (
        <div className="mt-4">
          {action || (
            <Button variant="primary" size="sm" onClick={onAction}>
              {actionLabel}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
