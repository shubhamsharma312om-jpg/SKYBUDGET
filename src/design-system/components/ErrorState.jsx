/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import Button from './Button';

export default function ErrorState({
  title = 'Unable to load data',
  message = 'An unexpected error occurred while processing your request.',
  retryLabel = 'Try Again',
  onRetry,
  className = '',
}) {
  return (
    <div
      role="alert"
      className={`rounded-xl border border-[#DC2626]/25 bg-[#FEF2F2] px-6 py-8 text-center flex flex-col items-center justify-center ${className}`}
    >
      <div className="w-11 h-11 rounded-xl bg-[#FFFFFF] border border-[#DC2626]/20 text-[#DC2626] flex items-center justify-center mb-3">
        <AlertCircle className="w-5 h-5" aria-hidden="true" />
      </div>
      <h3 className="text-sm font-semibold text-[#172033]">{title}</h3>
      {message && (
        <p className="text-xs text-[#64748B] mt-1 max-w-md leading-relaxed">{message}</p>
      )}
      {onRetry && (
        <div className="mt-4">
          <Button variant="danger" size="sm" icon={RefreshCw} onClick={onRetry}>
            {retryLabel}
          </Button>
        </div>
      )}
    </div>
  );
}
