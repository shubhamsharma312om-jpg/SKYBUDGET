/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts';
import { BarChart3, Wallet } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button, ChartContainer, EmptyState } from '../../../../design-system';
import { formatINR } from '../../../../shared/utilities/formatters';

export default function FinancialOverviewSection({ metrics, chartData }) {
  const navigate = useNavigate();
  const hasFinancialRecords = metrics.totalBudget > 0 || metrics.totalExpenditure > 0;

  return (
    <ChartContainer
      title="Financial Overview"
      subtitle="Allocated travel budget vs. actual recorded expenditure (INR)"
      heightClass="h-auto"
      action={
        <Button
          variant="outline"
          size="sm"
          icon={BarChart3}
          onClick={() => navigate('/financial-management')}
        >
          Open Financial Management
        </Button>
      }
    >
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
        <div className="rounded-xl border border-[#DFD8CA] bg-[#FAF7EF] p-3">
          <span className="text-[11px] font-medium text-[#5B6B82] block">Allocated Budget</span>
          <span className="text-base font-bold text-[#142B4A] mt-0.5 block tabular-nums">
            {formatINR(metrics.totalBudget)}
          </span>
        </div>
        <div className="rounded-xl border border-[#DFD8CA] bg-[#FAF7EF] p-3">
          <span className="text-[11px] font-medium text-[#5B6B82] block">Actual Expenditure</span>
          <span className="text-base font-bold text-[#2563EB] mt-0.5 block tabular-nums">
            {formatINR(metrics.totalExpenditure)}
          </span>
        </div>
        <div className="rounded-xl border border-[#DFD8CA] bg-[#FAF7EF] p-3">
          <span className="text-[11px] font-medium text-[#5B6B82] block">Remaining Balance</span>
          <span
            className={`text-base font-bold mt-0.5 block tabular-nums ${
              metrics.remainingBudget < 0 ? 'text-[#DC2626]' : 'text-[#16A34A]'
            }`}
          >
            {formatINR(metrics.remainingBudget)}
          </span>
        </div>
        <div className="rounded-xl border border-[#DFD8CA] bg-[#FAF7EF] p-3">
          <span className="text-[11px] font-medium text-[#5B6B82] block">Budget Utilization</span>
          <span className="text-base font-bold text-[#142B4A] mt-0.5 block tabular-nums">
            {metrics.totalBudget > 0 ? `${metrics.utilizationPct}%` : '0%'}
          </span>
        </div>
      </div>

      {hasFinancialRecords && chartData.length > 0 ? (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="name" stroke="#64748B" fontSize={12} />
              <YAxis
                stroke="#64748B"
                fontSize={12}
                tickFormatter={(val) => `₹${Math.round(val / 1000)}k`}
              />
              <Tooltip
                formatter={(value) => [formatINR(Number(value)), 'Amount']}
                contentStyle={{
                  borderRadius: '8px',
                  border: '1px solid #E2E8F0',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="amount" radius={[6, 6, 0, 0]} maxBarSize={64}>
                {chartData.map((entry) => (
                  <Cell key={entry.name} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <EmptyState
          icon={Wallet}
          title="No budget or expenditure records available"
          description="Budget utilization charts will render automatically once real budget allocations or travel expenses are recorded."
          actionLabel="Open Financial Management"
          onAction={() => navigate('/financial-management')}
        />
      )}
    </ChartContainer>
  );
}
