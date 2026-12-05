/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { AlertTriangle, Trash2, Receipt, Wallet } from 'lucide-react';
import {
  Modal,
  Button,
  Notification,
  SkeletonCard,
  Badge,
} from '../../../../design-system';
import { deleteBudget, fetchBudgetById } from '../../../../services/travelApiService';
import { formatBudgetCode, formatINRCurrency } from '../budgetUtils';

export default function BudgetDeleteModal({
  isOpen,
  onClose,
  budget,
  onDeleted,
}) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  const loadDependencies = useCallback(async () => {
    if (!budget?.id) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetchBudgetById(budget.id);
      setDetail(res);
    } catch (err) {
      setError(err?.message || 'Unable to verify associated expenses before deletion.');
      setDetail(budget);
    } finally {
      setLoading(false);
    }
  }, [budget]);

  useEffect(() => {
    if (isOpen && budget?.id) {
      loadDependencies();
    }
  }, [isOpen, budget?.id, loadDependencies]);

  const active = detail || budget;
  if (!active) return null;

  const linkedExpensesCount = Number(
    Array.isArray(active.expenses) ? active.expenses.length : active.expenses_count || 0
  );
  const linkedExpensesAmount = Number(active.actual_expenses || 0);
  const hasAssociatedExpenses = linkedExpensesCount > 0;

  const handleConfirmDelete = async () => {
    setError('');
    setDeleting(true);
    try {
      await deleteBudget(active.id);
      onDeleted?.(active, `Budget ${formatBudgetCode(active.id)} deleted from TiDB.`);
      onClose();
    } catch (err) {
      setError(
        err?.message ||
          'Deletion blocked by server integrity safeguards to prevent orphaning financial records.'
      );
      await loadDependencies();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Delete Travel Budget"
      subtitle={`${formatBudgetCode(active.id)} · ${active.budget_name}`}
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="danger"
            icon={Trash2}
            loading={deleting}
            disabled={loading || hasAssociatedExpenses}
            onClick={handleConfirmDelete}
          >
            Confirm Delete
          </Button>
        </>
      }
    >
      {loading && !detail ? (
        <SkeletonCard />
      ) : (
        <div className="space-y-4">
          {error && <Notification variant="error" title="Deletion blocked" message={error} />}

          <div className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] p-3.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-[#172033]">{active.budget_name}</p>
              <Badge variant={active.budget_type === 'EVENT' ? 'info' : 'navy'} size="sm">
                {active.budget_type === 'EVENT' ? 'Event' : 'Individual'}
              </Badge>
            </div>
            <p className="text-xs text-[#64748B]">
              {active.budget_type === 'EVENT'
                ? active.event_name
                  ? `Event: ${active.event_code} · ${active.event_name}`
                  : 'Event Budget'
                : active.passenger_name
                ? `Passenger: ${active.passenger_code} · ${active.passenger_name}`
                : 'Individual Budget'}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-3 text-center">
              <Wallet className="w-4 h-4 text-[#2563EB] mx-auto mb-1" aria-hidden="true" />
              <p className="text-base font-bold text-[#172033] tabular-nums">
                {formatINRCurrency(active.allocated_amount)}
              </p>
              <p className="text-[11px] text-[#64748B]">Allocated Budget</p>
            </div>

            <div className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-3 text-center">
              <Receipt className="w-4 h-4 text-[#2563EB] mx-auto mb-1" aria-hidden="true" />
              <p className="text-base font-bold text-[#172033] tabular-nums">
                {linkedExpensesCount} ({formatINRCurrency(linkedExpensesAmount)})
              </p>
              <p className="text-[11px] text-[#64748B]">Associated Expenses</p>
            </div>
          </div>

          {hasAssociatedExpenses ? (
            <Notification
              variant="warning"
              title="Safe deletion safeguard triggered"
              message={`This budget has ${linkedExpensesCount} associated expense record(s) totaling ${formatINRCurrency(
                linkedExpensesAmount
              )}. SKYBUDGET prevents deleting budgets with linked expenses so financial records are never orphaned or silently deleted. Reassign or remove those expenses in Financial Analytics → Expenditure first.`}
            />
          ) : (
            <div className="flex items-start gap-2.5 rounded-xl border border-[#DC2626]/20 bg-[#FEF2F2] p-3.5 text-xs text-[#172033]">
              <AlertTriangle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" aria-hidden="true" />
              <p>
                Zero associated expenses are linked to <strong>{formatBudgetCode(active.id)}</strong>.
                Confirming will permanently remove this budget allocation from TiDB.
              </p>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
