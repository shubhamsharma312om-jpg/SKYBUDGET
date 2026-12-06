/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

export function Table({ children, className = '', ...rest }) {
  return (
    <div className="w-full overflow-x-auto rounded-2xl border border-[#DFD8CA] bg-[#FFFFFF] shadow-[0_1px_3px_rgba(20,43,74,0.04)]">
      <table className={`w-full text-left border-collapse ${className}`} {...rest}>
        {children}
      </table>
    </div>
  );
}

export function TableHead({ children, className = '' }) {
  return (
    <thead className={`bg-[#FAF7EF] border-b border-[#DFD8CA] ${className}`}>
      {children}
    </thead>
  );
}

export function TableBody({ children, className = '' }) {
  return (
    <tbody className={`divide-y divide-[#EAE3D5] text-sm text-[#142B4A] ${className}`}>
      {children}
    </tbody>
  );
}

export function TableRow({ children, onClick, className = '' }) {
  const interactiveProps = onClick
    ? {
        tabIndex: 0,
        role: 'button',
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
    <tr
      className={`transition-colors duration-150 hover:bg-[#EFF6FF]/50 ${
        onClick ? 'cursor-pointer focus:outline-none focus-visible:bg-[#EFF6FF]' : ''
      } ${className}`}
      {...interactiveProps}
    >
      {children}
    </tr>
  );
}

export function TableHeaderCell({ children, align = 'left', className = '' }) {
  const alignClass =
    align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : 'text-left';
  return (
    <th
      scope="col"
      className={`py-3 px-4 text-xs font-semibold text-[#64748B] uppercase tracking-wider whitespace-nowrap ${alignClass} ${className}`}
    >
      {children}
    </th>
  );
}

export function TableCell({ children, align = 'left', className = '' }) {
  const alignClass =
    align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : 'text-left';
  return <td className={`py-3.5 px-4 align-middle ${alignClass} ${className}`}>{children}</td>;
}

export default function DataTable({
  columns = [],
  data = [],
  keyField = 'id',
  onRowClick,
  emptyState = null,
  className = '',
}) {
  if (!data || data.length === 0) {
    return emptyState || null;
  }

  return (
    <Table className={className}>
      <TableHead>
        <tr>
          {columns.map((col) => (
            <TableHeaderCell key={col.key} align={col.align} className={col.headerClassName}>
              {col.header}
            </TableHeaderCell>
          ))}
        </tr>
      </TableHead>
      <TableBody>
        {data.map((row, idx) => (
          <TableRow
            key={row[keyField] ?? idx}
            onClick={onRowClick ? () => onRowClick(row) : undefined}
          >
            {columns.map((col) => (
              <TableCell key={col.key} align={col.align} className={col.cellClassName}>
                {col.render ? col.render(row) : row[col.key]}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
