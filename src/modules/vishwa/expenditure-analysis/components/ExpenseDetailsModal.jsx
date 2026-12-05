/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { Calendar, User, Wallet, Pencil, Trash2 } from 'lucide-react';
import {
  Modal,
  Button,
  Badge,
  Notification,
  SkeletonCard,
} from '../../../../design-system';
import { formatDate } from '../../../../shared/utilities/formatters';
import { fetchExpenseById } from '../../../../services/travelApiService';
import {
  calculateBudgetMetrics,
  formatBudgetCode,
  getBudgetStatusVariant,
  getUtilizationBarColor,
} from '../../budget-management/budgetUtils';
import {
  formatExpenseCode,
  formatINRCurrency,
  getCategoryMeta,
} from '../expenseUtils';

export default function ExpenseDetailsModal({
  isOpen,
  onClose,
  expense,
  onEdit,
  onDelete,
}) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadDetails = useCallback(async () => {
    if (!expense?.id) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetchExpenseById(expense.id);
      setDetail(res);
    } catch (err) {
      setError(err?.message || 'Unable to load expense details from TiDB.');
      setDetail(expense);
    } finally {
      setLoading(false);
    }
  }, [expense]);

  useEffect(() => {
    if (isOpen && expense?.id) {
      loadDetails();
    }
  }, [isOpen, expense?.id, loadDetails]);

  const active = detail || expense;
  if (!active) return null;

  const catMeta = getCategoryMeta(active.category);
  const CatIcon = catMeta.icon;
  const budgetSummary = active.budget_summary || null;
  const budgetMetrics = budgetSummary ? calculateBudgetMetrics(budgetSummary) : null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`${formatExpenseCode(active.id)} · Expense Details`}
      subtitle={`Recorded for ${formatDate(active.expense_date)} · Currency INR`}
      size="lg"
      footer={
        <>
          {onDelete && (
            <Button
              variant="danger"
              icon={Trash2}
              onClick={() => {
                onClose();
                onDelete(active);
              }}
            >
              Delete
            </Button>
          )}
          {onEdit && (
            <Button
              variant="outline"
              icon={Pencil}
              onClick={() => {
                onClose();
                onEdit(active);
              }}
            >
              Edit Expense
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

          {/* Primary Amount & Category Banner */}
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
                <CatIcon className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant={catMeta.variant} size="sm">
                    {active.category}
                  </Badge>
                  <span className="font-mono text-xs text-[#64748B]">
                    {formatExpenseCode(active.id)}
                  </span>
                </div>
                <p className="text-sm font-bold text-[#172033] mt-1">{active.description}</p>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Expense Date: {formatDate(active.expense_date)}
                </p>
              </div>
            </div>

            <div className="sm:text-right shrink-0">
              <span className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider block">
                Amount (INR)
              </span>
              <span className="text-2xl font-bold text-[#172033] tabular-nums">
                {formatINRCurrency(active.amount)}
              </span>
            </div>
          </div>

          {/* Associations Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3.5 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">
                <Wallet className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                Associated Budget
              </div>
              {active.budget_id ? (
                <>
                  <p className="text-xs font-bold text-[#172033]">
                    {formatBudgetCode(active.budget_id)} · {active.budget_name || 'Budget'}
                  </p>
                  {active.budget_type && (
                    <p className="text-[11px] text-[#64748B]">{active.budget_type} Allocation</p>
                  )}
                </>
              ) : (
                <p className="text-xs text-[#64748B]">Not linked to a budget</p>
              )}
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3.5 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">
                <Calendar className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                Associated Event
              </div>
              {active.event_id ? (
                <p className="text-xs font-bold text-[#172033]">
                  {active.event_code ? `${active.event_code} · ` : ''}
                  {active.event_name || `Event #${active.event_id}`}
                </p>
              ) : (
                <p className="text-xs text-[#64748B]">Not linked to an event</p>
              )}
            </div>

            <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3.5 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">
                <User className="w-3.5 h-3.5 text-[#142B4A]" aria-hidden="true" />
                Associated Passenger
              </div>
              {active.passenger_id ? (
                <p className="text-xs font-bold text-[#172033]">
                  {active.passenger_code ? `${active.passenger_code} · ` : ''}
                  {active.passenger_name || `Passenger #${active.passenger_id}`}
                </p>
              ) : (
                <p className="text-xs text-[#64748B]">Not linked to a passenger</p>
              )}
            </div>
          </div>

          {/* Linked Budget Live Utilization Card */}
          {budgetSummary && budgetMetrics && (
            <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-[#172033]">
                    Linked Budget Utilization ({budgetSummary.budget_name})
                  </p>
                  <p className="text-[11px] text-[#64748B]">
                    Allocated {formatINRCurrency(budgetMetrics.allocated)} · Actual{' '}
                    {formatINRCurrency(budgetMetrics.actualExpenses)} · Remaining{' '}
                    <span
                      className={
                        budgetMetrics.remainingBalance < 0
                          ? 'text-[#DC2626] font-semibold'
                          : 'text-[#16A34A] font-semibold'
                      }
                    >
                      {formatINRCurrency(budgetMetrics.remainingBalance)}
                    </span>
                  </p>
                </div>
                <Badge variant={getBudgetStatusVariant(budgetMetrics.alertLevel)} size="sm" dot>
                  {budgetMetrics.status}
                </Badge>
              </div>
              <div className="h-2.5 w-full rounded-full bg-[#E2E8F0] overflow-hidden">
                <div
                  className={`h-full rounded-full ${getUtilizationBarColor(
                    budgetMetrics.alertLevel
                  )}`}
                  style={{
                    width: `${
                      budgetMetrics.utilizationPct === null
                        ? 100
                        : Math.min(Math.max(budgetMetrics.utilizationPct, 0), 100)
                    }%`,
                  }}
                />
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
