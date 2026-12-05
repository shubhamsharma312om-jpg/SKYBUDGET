/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, User, Receipt, Pencil, PlusCircle } from 'lucide-react';
import {
  Modal,
  Button,
  Badge,
  DataTable,
  Notification,
  EmptyState,
  SkeletonCard,
} from '../../../../design-system';
import { formatDate } from '../../../../shared/utilities/formatters';
import { fetchBudgetById } from '../../../../services/travelApiService';
import {
  calculateBudgetMetrics,
  formatBudgetCode,
  formatINRCurrency,
  getBudgetStatusVariant,
  getUtilizationBarColor,
} from '../budgetUtils';

export default function BudgetDetailsModal({
  isOpen,
  onClose,
  budget,
  onEdit,
}) {
  const navigate = useNavigate();
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadDetails = useCallback(async () => {
    if (!budget?.id) return;
    setLoading(true);
    setError('');
    try {
      const data = await fetchBudgetById(budget.id);
      setDetail(data);
    } catch (err) {
      setError(err?.message || 'Unable to load full budget details from TiDB.');
      setDetail(budget);
    } finally {
      setLoading(false);
    }
  }, [budget]);

  useEffect(() => {
    if (isOpen && budget?.id) {
      loadDetails();
    }
  }, [isOpen, budget?.id, loadDetails]);

  const active = detail || budget;
  if (!active) return null;

  const expenses = Array.isArray(active.expenses) ? active.expenses : [];
  const categoryBreakdown = Array.isArray(active.category_breakdown)
    ? active.category_breakdown
    : [];
  const metrics = calculateBudgetMetrics(
    active,
    Array.isArray(detail?.expenses) ? detail.expenses : null
  );
  const barWidth =
    metrics.utilizationPct === null
      ? 100
      : Math.min(Math.max(metrics.utilizationPct, 0), 100);
  const barColor = getUtilizationBarColor(metrics.alertLevel);

  const expenseColumns = [
    {
      key: 'expense_date',
      header: 'Date',
      render: (row) => (
        <span className="text-xs text-[#64748B] whitespace-nowrap">
          {formatDate(row.expense_date)}
        </span>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      render: (row) => (
        <Badge variant="info" size="sm">
          {row.category}
        </Badge>
      ),
    },
    {
      key: 'description',
      header: 'Description',
      render: (row) => <span className="text-xs font-medium text-[#172033]">{row.description}</span>,
    },
    {
      key: 'amount',
      header: 'Amount',
      align: 'right',
      render: (row) => (
        <span className="text-xs font-semibold text-[#172033] tabular-nums">
          {formatINRCurrency(row.amount)}
        </span>
      ),
    },
  ];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`${formatBudgetCode(active.id)} · ${active.budget_name}`}
      subtitle={`${
        active.budget_type === 'EVENT' ? 'Event Travel Budget' : 'Individual Passenger Budget'
      } · Currency ${active.currency || 'INR'}`}
      size="xl"
      footer={
        <>
          <Button
            variant="outline"
            icon={PlusCircle}
            onClick={() => {
              onClose();
              navigate('/analytics/expenditure');
            }}
          >
            Manage Expenses
          </Button>
          {onEdit && (
            <Button
              variant="outline"
              icon={Pencil}
              onClick={() => {
                onClose();
                onEdit(active);
              }}
            >
              Edit Budget
            </Button>
          )}
          <Button variant="primary" onClick={onClose}>
            Close
          </Button>
        </>
      }
    >
      {loading && !detail ? (
        <SkeletonCard />
      ) : (
        <div className="space-y-5">
          {error && <Notification variant="error" title="Details error" message={error} />}

          {metrics.alertLevel === 'overspent' && (
            <Notification
              variant="error"
              title="Overspending Detected"
              message={`Recorded expenses exceed allocated funds by ${formatINRCurrency(
                Math.abs(metrics.remainingBalance)
              )}.`}
            />
          )}
          {metrics.alertLevel === 'critical_90' && (
            <Notification
              variant="warning"
              title="90%+ Critical Utilization Reached"
              message={`${metrics.utilizationPct}% of this budget has been spent. Remaining balance is ${formatINRCurrency(
                metrics.remainingBalance
              )}.`}
            />
          )}
          {metrics.alertLevel === 'warning_75' && (
            <Notification
              variant="warning"
              title="75%+ Utilization Warning"
              message={`${metrics.utilizationPct}% of this budget has been utilized.`}
            />
          )}

          {/* Budget Ownership & Metadata */}
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
                {active.budget_type === 'EVENT' ? (
                  <Calendar className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <User className="w-5 h-5" aria-hidden="true" />
                )}
              </div>
              <div>
                <p className="text-xs font-semibold text-[#64748B] uppercase tracking-wider">
                  {active.budget_type === 'EVENT' ? 'Associated Event' : 'Associated Passenger'}
                </p>
                {active.budget_type === 'EVENT' ? (
                  <>
                    <p className="text-sm font-bold text-[#172033]">
                      {active.event_code ? `${active.event_code} — ` : ''}
                      {active.event_name || 'Unlinked Event'}
                    </p>
                    {active.source_city && active.destination_city && (
                      <p className="text-xs text-[#64748B] mt-0.5">
                        {active.source_city} → {active.destination_city}
                        {active.departure_date ? ` · Departure ${formatDate(active.departure_date)}` : ''}
                      </p>
                    )}
                  </>
                ) : (
                  <>
                    <p className="text-sm font-bold text-[#172033]">
                      {active.passenger_code ? `${active.passenger_code} — ` : ''}
                      {active.passenger_name || 'Unlinked Passenger'}
                    </p>
                    {active.passenger_email && (
                      <p className="text-xs text-[#64748B] mt-0.5">{active.passenger_email}</p>
                    )}
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Badge variant={active.budget_type === 'EVENT' ? 'info' : 'navy'}>
                {active.budget_type === 'EVENT' ? 'Event' : 'Individual'}
              </Badge>
              <Badge variant={getBudgetStatusVariant(metrics.alertLevel)} dot>
                {metrics.status}
              </Badge>
            </div>
          </div>

          {/* 4 Financial Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3.5">
              <span className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider block">
                Allocated Amount
              </span>
              <span className="text-lg font-bold text-[#172033] mt-1 block tabular-nums">
                {formatINRCurrency(metrics.allocated)}
              </span>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3.5">
              <span className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider block">
                Total Expenses
              </span>
              <span className="text-lg font-bold text-[#2563EB] mt-1 block tabular-nums">
                {formatINRCurrency(metrics.actualExpenses)}
              </span>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3.5">
              <span className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider block">
                Remaining Balance
              </span>
              <span
                className={`text-lg font-bold mt-1 block tabular-nums ${
                  metrics.remainingBalance < 0 ? 'text-[#DC2626]' : 'text-[#16A34A]'
                }`}
              >
                {formatINRCurrency(metrics.remainingBalance)}
              </span>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3.5">
              <span className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider block">
                Utilization
              </span>
              <span
                className={`text-lg font-bold mt-1 block tabular-nums ${
                  metrics.isOverspent ? 'text-[#DC2626]' : 'text-[#172033]'
                }`}
              >
                {metrics.utilizationPct === null ? 'Zero Cap' : `${metrics.utilizationPct}%`}
              </span>
            </div>
          </div>

          {/* Utilization Progress Bar */}
          <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#172033]">Budget Utilization Meter</span>
              <span className="text-[#64748B] tabular-nums">
                {formatINRCurrency(metrics.actualExpenses)} of {formatINRCurrency(metrics.allocated)}
              </span>
            </div>
            <div className="h-3 w-full rounded-full bg-[#E2E8F0] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                style={{ width: `${barWidth}%` }}
              />
            </div>
            <div className="flex justify-between text-[11px] text-[#64748B]">
              <span>0%</span>
              <span>75% Warning</span>
              <span>90% Critical</span>
              <span>100% Cap</span>
            </div>
          </div>

          {/* Category Breakdown if expenses exist */}
          {categoryBreakdown.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#64748B] uppercase tracking-wider">
                Spending Breakdown by Category
              </p>
              <div className="flex flex-wrap gap-2">
                {categoryBreakdown.map((cat) => (
                  <div
                    key={cat.category}
                    className="rounded-lg border border-[#E2E8F0] bg-[#F6F8FC] px-3 py-1.5 text-xs flex items-center gap-2"
                  >
                    <span className="font-medium text-[#172033]">{cat.category}</span>
                    <span className="font-bold text-[#2563EB] tabular-nums">
                      {formatINRCurrency(cat.total)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Expense History */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-[#64748B] uppercase tracking-wider">
                Associated Expense History ({expenses.length})
              </p>
            </div>
            {expenses.length === 0 ? (
              <EmptyState
                icon={Receipt}
                title="No expenses linked to this budget yet"
                description="Record expenses in Financial Analytics → Expenditure and link them to this budget to track utilization."
              />
            ) : (
              <DataTable columns={expenseColumns} data={expenses} />
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
