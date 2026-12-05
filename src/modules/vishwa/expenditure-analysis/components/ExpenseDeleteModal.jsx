/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { AlertTriangle, Trash2 } from 'lucide-react';
import { Modal, Button, Badge, Notification } from '../../../../design-system';
import { formatDate } from '../../../../shared/utilities/formatters';
import { deleteExpense } from '../../../../services/travelApiService';
import { formatExpenseCode, formatINRCurrency } from '../expenseUtils';

export default function ExpenseDeleteModal({
  isOpen,
  onClose,
  expense,
  onDeleted,
}) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  if (!expense) return null;

  const handleConfirmDelete = async () => {
    setError('');
    setDeleting(true);
    try {
      const result = await deleteExpense(expense.id);
      onDeleted?.(
        result,
        `Expense ${formatExpenseCode(expense.id)} deleted from TiDB.`
      );
      onClose();
    } catch (err) {
      setError(err?.message || 'Unable to delete expense record.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Delete Expense Record"
      subtitle={`${formatExpenseCode(expense.id)} · ${formatDate(expense.expense_date)}`}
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
            onClick={handleConfirmDelete}
          >
            Confirm Delete
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {error && <Notification variant="error" title="Delete failed" message={error} />}

        <div className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Badge variant="info" size="sm">
              {expense.category}
            </Badge>
            <span className="text-base font-bold text-[#172033] tabular-nums">
              {formatINRCurrency(expense.amount)}
            </span>
          </div>
          <p className="text-sm font-semibold text-[#172033]">{expense.description}</p>
          {expense.budget_name && (
            <p className="text-xs text-[#64748B]">
              Linked Budget: <strong className="text-[#172033]">{expense.budget_name}</strong>
            </p>
          )}
        </div>

        <div className="flex items-start gap-2.5 rounded-xl border border-[#DC2626]/20 bg-[#FEF2F2] p-3.5 text-xs text-[#172033]">
          <AlertTriangle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" aria-hidden="true" />
          <p>
            Confirming will permanently remove <strong>{formatExpenseCode(expense.id)}</strong> from
            TiDB Cloud
            {expense.budget_name
              ? ` and immediately recalculate remaining balance, utilization, and alerts for "${expense.budget_name}".`
              : '.'}
          </p>
        </div>
      </div>
    </Modal>
  );
}
