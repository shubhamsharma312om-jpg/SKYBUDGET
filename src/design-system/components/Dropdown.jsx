/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown } from 'lucide-react';

export default function Dropdown({
  label = 'Options',
  trigger,
  items = [],
  align = 'right',
  className = '',
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const handleOutsideClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const alignClass = align === 'left' ? 'left-0' : 'right-0';

  return (
    <div ref={containerRef} className={`relative inline-block text-left ${className}`}>
      {trigger ? (
        <span
          role="button"
          tabIndex={0}
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => setOpen((prev) => !prev)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setOpen((prev) => !prev);
            }
          }}
        >
          {trigger}
        </span>
      ) : (
        <button
          type="button"
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => setOpen((prev) => !prev)}
          className="inline-flex items-center justify-between gap-2 px-3.5 py-2 text-sm font-medium rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] text-[#172033] hover:bg-[#F6F8FC] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] transition-colors cursor-pointer"
        >
          <span>{label}</span>
          <ChevronDown
            className={`w-4 h-4 text-[#64748B] transition-transform duration-150 ${
              open ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>
      )}

      {open && (
        <div
          role="menu"
          className={`absolute ${alignClass} mt-1.5 w-52 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-[0_4px_12px_rgba(20,43,74,0.08)] py-1.5 z-40 focus:outline-none sb-panel-enter`}
        >
          {items.map((item, idx) => {
            if (item.divider) {
              return <div key={`div-${idx}`} className="my-1 border-t border-[#E2E8F0]" />;
            }
            const ItemIcon = item.icon;
            const isDanger = item.variant === 'danger';
            return (
              <button
                key={item.id ?? item.label ?? idx}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                onClick={() => {
                  if (item.disabled) return;
                  setOpen(false);
                  if (item.onClick) item.onClick();
                }}
                className={`w-full px-3.5 py-2 text-left text-sm flex items-center gap-2.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  isDanger
                    ? 'text-[#DC2626] hover:bg-[#FEF2F2]'
                    : 'text-[#172033] hover:bg-[#EFF6FF] hover:text-[#2563EB]'
                }`}
              >
                {ItemIcon && <ItemIcon className="w-4 h-4 shrink-0" aria-hidden="true" />}
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
