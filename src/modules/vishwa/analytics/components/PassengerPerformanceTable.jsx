/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { Users, Search } from 'lucide-react';
import {
  Card,
  DataTable,
  Badge,
  Input,
  EmptyState,
} from '../../../../design-system';
import { formatINRCurrency } from '../financialAnalyticsUtils';

export default function PassengerPerformanceTable({ passengerPerformance = [] }) {
  const [searchTerm, setSearchTerm] = useState('');

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return passengerPerformance;
    return passengerPerformance.filter(
      (row) =>
        String(row.passengerName || '')
          .toLowerCase()
          .includes(q) ||
        String(row.passengerCode || '')
          .toLowerCase()
          .includes(q) ||
        String(row.email || '')
          .toLowerCase()
          .includes(q)
    );
  }, [passengerPerformance, searchTerm]);

  const columns = [
    {
      key: 'passengerName',
      header: 'Passenger',
      render: (row) => (
        <div className="min-w-[180px]">
          <p className="font-semibold text-[#172033]">{row.passengerName}</p>
          <p className="text-xs text-[#64748B]">
            <span className="font-mono text-[#2563EB] font-semibold">{row.passengerCode}</span>
            {row.email ? ` · ${row.email}` : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'individualBudget',
      header: 'Individual Budget',
      align: 'right',
      render: (row) => (
        <span className="font-semibold text-[#172033] tabular-nums">
          {formatINRCurrency(row.individualBudget)}
        </span>
      ),
    },
    {
      key: 'actualExpenses',
      header: 'Actual Expenses',
      align: 'right',
      render: (row) => (
        <span className="font-semibold text-[#172033] tabular-nums">
          {formatINRCurrency(row.actualExpenses)}
        </span>
      ),
    },
    {
      key: 'remainingBalance',
      header: 'Remaining Balance',
      align: 'right',
      render: (row) => (
        <span
          className={`font-semibold tabular-nums ${
            row.remainingBalance < 0 ? 'text-[#DC2626]' : 'text-[#16A34A]'
          }`}
        >
          {formatINRCurrency(row.remainingBalance)}
        </span>
      ),
    },
    {
      key: 'utilizationPct',
      header: 'Utilization',
      align: 'center',
      render: (row) => {
        const pct = row.utilizationPct;
        const variant = row.isOverspent
          ? 'error'
          : pct !== null && pct >= 75
          ? 'warning'
          : row.individualBudget === 0 && row.actualExpenses === 0
          ? 'neutral'
          : 'success';
        return (
          <Badge variant={variant} size="sm">
            {pct === null ? 'Zero Cap' : `${pct}%`}
          </Badge>
        );
      },
    },
    {
      key: 'associatedEventsCount',
      header: 'Associated Events',
      align: 'center',
      render: (row) => (
        <Badge variant="info" size="sm">
          {row.associatedEventsCount}
        </Badge>
      ),
    },
  ];

  return (
    <Card
      title="Passenger Financial Performance"
      subtitle="Tracks individual passenger budgets and directly attributed passenger expenses only (shared event budgets and unattributed group spend are excluded to avoid double-counting)"
      action={
        passengerPerformance.length > 0 && (
          <div className="w-60">
            <Input
              size="sm"
              aria-label="Search passengers in performance table"
              placeholder="Search passenger name or ID..."
              icon={Search}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        )
      }
    >
      <DataTable
        columns={columns}
        data={filteredRows}
        keyField="id"
        emptyState={
          <EmptyState
            icon={Users}
            title={
              passengerPerformance.length === 0
                ? 'No passenger financial records available'
                : 'No matching passengers found'
            }
            description={
              passengerPerformance.length === 0
                ? 'Add passengers and individual budgets or passenger-linked expenses in TiDB to evaluate traveller-level spending.'
                : 'Adjust your search term or global analytics filters.'
            }
          />
        }
      />
    </Card>
  );
}
