/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Wallet, ArrowRight } from 'lucide-react';
import { Card, Notification, Button, Badge } from '../../../../design-system';
import {
  buildBudgetAlerts,
  calculateBudgetMetrics,
  formatINRCurrency,
} from '../../budget-management/budgetUtils';

export default function ExpenseBudgetImpactBanner({
  budgets = [],
  lastAffectedBudgets = [],
}) {
  const navigate = useNavigate();

  const activeAlerts = useMemo(() => buildBudgetAlerts(budgets), [budgets]);

  const budgetSummary = useMemo(() => {
    const totalAllocated = budgets.reduce((s, b) => s + (Number(b.allocated_amount) || 0), 0);
    const totalLinkedSpent = budgets.reduce((s, b) => s + (Number(b.actual_expenses) || 0), 0);
    const remaining = Math.round((totalAllocated - totalLinkedSpent) * 100) / 100;
    const overspentCount = budgets.filter((b) => calculateBudgetMetrics(b).isOverspent).length;
    return { totalAllocated, totalLinkedSpent, remaining, overspentCount };
  }, [budgets]);

  if (budgets.length === 0 && lastAffectedBudgets.length === 0) {
    return null;
  }

  return (
    <Card
      title="Live Budget Synchronization"
      subtitle="Connected to Budget Management — allocations, utilization, and alerts update automatically with every expense change"
      action={
        <Button
          variant="outline"
          size="sm"
          icon={Wallet}
          onClick={() => navigate('/budget')}
        >
          Open Budget Management
        </Button>
      }
    >
      <div className="space-y-3">
        {lastAffectedBudgets.length > 0 && (
          <div className="space-y-2">
            {lastAffectedBudgets.map((b) => {
              const m = calculateBudgetMetrics(b);
              const variant =
                m.alertLevel === 'overspent'
                  ? 'error'
                  : m.alertLevel === 'critical_90' || m.alertLevel === 'warning_75'
                  ? 'warning'
                  : 'success';
              return (
                <Notification
                  key={`impact-${b.id}`}
                  variant={variant}
                  title={`Budget Recalculated: ${b.budget_name}`}
                  message={`Allocated: ${formatINRCurrency(m.allocated)} · Actual Expenses: ${formatINRCurrency(
                    m.actualExpenses
                  )} · Remaining: ${formatINRCurrency(m.remainingBalance)} (${
                    m.utilizationPct === null ? 'Zero Cap' : `${m.utilizationPct}% utilized`
                  })`}
                  action={
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={ArrowRight}
                      onClick={() => navigate('/budget')}
                    >
                      View Budgets
                    </Button>
                  }
                />
              );
            })}
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F6F8FC] p-3">
            <span className="text-[11px] font-medium text-[#64748B] block">Active Budgets</span>
            <span className="text-sm font-bold text-[#172033] mt-0.5 block">
              {budgets.length}
            </span>
          </div>
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F6F8FC] p-3">
            <span className="text-[11px] font-medium text-[#64748B] block">Budget-Linked Spend</span>
            <span className="text-sm font-bold text-[#2563EB] mt-0.5 block tabular-nums">
              {formatINRCurrency(budgetSummary.totalLinkedSpent)}
            </span>
          </div>
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F6F8FC] p-3">
            <span className="text-[11px] font-medium text-[#64748B] block">Net Budget Remaining</span>
            <span
              className={`text-sm font-bold mt-0.5 block tabular-nums ${
                budgetSummary.remaining < 0 ? 'text-[#DC2626]' : 'text-[#16A34A]'
              }`}
            >
              {formatINRCurrency(budgetSummary.remaining)}
            </span>
          </div>
          <div className="rounded-lg border border-[#E2E8F0] bg-[#F6F8FC] p-3">
            <span className="text-[11px] font-medium text-[#64748B] block">Budget Alerts</span>
            <div className="mt-1">
              {activeAlerts.length > 0 ? (
                <Badge
                  variant={budgetSummary.overspentCount > 0 ? 'error' : 'warning'}
                  size="sm"
                  dot
                >
                  {activeAlerts.length} threshold alert{activeAlerts.length === 1 ? '' : 's'}
                </Badge>
              ) : (
                <Badge variant="success" size="sm" dot>
                  All Within Limit
                </Badge>
              )}
            </div>
          </div>
        </div>

        {activeAlerts.length > 0 && lastAffectedBudgets.length === 0 && (
          <div className="space-y-2">
            {activeAlerts.slice(0, 3).map((alert) => (
              <Notification
                key={alert.id}
                variant={alert.variant}
                title={alert.title}
                message={alert.message}
              />
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}
