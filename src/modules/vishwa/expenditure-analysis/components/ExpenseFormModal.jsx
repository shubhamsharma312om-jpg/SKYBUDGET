/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { Wallet, AlertTriangle } from 'lucide-react';
import { Modal, Button, Input, Select, Notification } from '../../../../design-system';
import { createExpense, updateExpense } from '../../../../services/travelApiService';
import { calculateBudgetMetrics } from '../../budget-management/budgetUtils';
import {
  EXPENSE_CATEGORY_OPTIONS,
  formatExpenseCode,
  formatINRCurrency,
  getLocalTodayIso,
  validateExpenseForm,
} from '../expenseUtils';

function buildInitialForm(expense) {
  if (expense) {
    return {
      category: expense.category || 'Flight Tickets',
      description: expense.description || '',
      amount: String(expense.amount ?? ''),
      expense_date: String(expense.expense_date || getLocalTodayIso()).slice(0, 10),
      budget_id: expense.budget_id ? String(expense.budget_id) : '',
      event_id: expense.event_id ? String(expense.event_id) : '',
      passenger_id: expense.passenger_id ? String(expense.passenger_id) : '',
    };
  }
  return {
    category: 'Flight Tickets',
    description: '',
    amount: '',
    expense_date: getLocalTodayIso(),
    budget_id: '',
    event_id: '',
    passenger_id: '',
  };
}

export default function ExpenseFormModal({
  isOpen,
  onClose,
  expense = null,
  budgets = [],
  events = [],
  passengers = [],
  onSaved,
}) {
  const isEditing = Boolean(expense?.id);
  const [form, setForm] = useState(() => buildInitialForm(expense));
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setForm(buildInitialForm(expense));
      setFormError('');
    }
  }, [isOpen, expense]);

  // Preserve an existing legacy category option if editing a pre-Phase-9 record
  const categoryOptions = useMemo(() => {
    const exists = EXPENSE_CATEGORY_OPTIONS.some((opt) => opt.value === form.category);
    if (exists || !form.category) return EXPENSE_CATEGORY_OPTIONS;
    return [
      { value: form.category, label: `${form.category} (Existing)` },
      ...EXPENSE_CATEGORY_OPTIONS,
    ];
  }, [form.category]);

  const selectedBudget = useMemo(() => {
    if (!form.budget_id) return null;
    return budgets.find((b) => Number(b.id) === Number(form.budget_id)) || null;
  }, [form.budget_id, budgets]);

  const budgetProjection = useMemo(() => {
    if (!selectedBudget) return null;
    const baseMetrics = calculateBudgetMetrics(selectedBudget);
    const enteredAmount = Number(form.amount);
    if (!Number.isFinite(enteredAmount) || enteredAmount <= 0) {
      return { baseMetrics, projected: null };
    }
    const previousContribution =
      isEditing && Number(expense?.budget_id) === Number(selectedBudget.id)
        ? Number(expense?.amount) || 0
        : 0;
    const projectedSpent = Math.max(
      0,
      Math.round((baseMetrics.actualExpenses - previousContribution + enteredAmount) * 100) / 100
    );
    const projectedRemaining =
      Math.round((baseMetrics.allocated - projectedSpent) * 100) / 100;
    const projectedPct =
      baseMetrics.allocated > 0
        ? Math.round((projectedSpent / baseMetrics.allocated) * 1000) / 10
        : null;
    return {
      baseMetrics,
      projected: {
        spent: projectedSpent,
        remaining: projectedRemaining,
        utilizationPct: projectedPct,
        isOverspent: projectedSpent > baseMetrics.allocated,
      },
    };
  }, [selectedBudget, form.amount, isEditing, expense]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    const validationError = validateExpenseForm(form);
    if (validationError) {
      setFormError(validationError);
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        category: form.category,
        description: form.description.trim(),
        amount: Math.round(Number(form.amount) * 100) / 100,
        expense_date: form.expense_date,
        budget_id: form.budget_id ? Number(form.budget_id) : null,
        event_id: form.event_id ? Number(form.event_id) : null,
        passenger_id: form.passenger_id ? Number(form.passenger_id) : null,
      };

      const saved = isEditing
        ? await updateExpense(expense.id, payload)
        : await createExpense(payload);

      onSaved?.(
        saved,
        isEditing
          ? `Expense ${formatExpenseCode(saved.id)} updated in TiDB.`
          : `Expense ${formatExpenseCode(saved.id)} recorded in TiDB.`
      );
      onClose();
    } catch (err) {
      setFormError(err?.message || 'Unable to save expense.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? `Edit Expense (${formatExpenseCode(expense.id)})` : 'Add Travel Expense'}
      subtitle="Persist actual INR expenditure in TiDB Cloud and update linked budget utilization"
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {formError && <Notification variant="error" title="Validation error" message={formError} />}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Select
            label="Expense Category"
            required
            value={form.category}
            onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
            options={categoryOptions}
          />

          <Input
            label="Expense Date"
            type="date"
            required
            max="2100-12-31"
            min="1900-01-01"
            value={form.expense_date}
            onChange={(e) => setForm((prev) => ({ ...prev, expense_date: e.target.value }))}
          />
        </div>

        <Input
          label="Description"
          required
          maxLength={500}
          value={form.description}
          onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
          placeholder="e.g. IndiGo DEL-BOM flight ticket 6E-2045"
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <Input
              label="Amount (INR)"
              type="number"
              step="0.01"
              min="0.01"
              max="999999999.99"
              required
              value={form.amount}
              onChange={(e) => setForm((prev) => ({ ...prev, amount: e.target.value }))}
              placeholder="e.g. 5429.20"
              helperText={
                Number(form.amount) > 0
                  ? `Formatted: ${formatINRCurrency(Number(form.amount))}`
                  : 'Enter a positive INR amount'
              }
            />
          </div>
          <Input label="Currency" value="INR (₹)" readOnly disabled />
        </div>

        <Select
          label="Associated Budget (Optional)"
          value={form.budget_id}
          onChange={(e) => setForm((prev) => ({ ...prev, budget_id: e.target.value }))}
          options={[
            { value: '', label: 'None (Unlinked Expense)' },
            ...budgets.map((b) => {
              const m = calculateBudgetMetrics(b);
              return {
                value: String(b.id),
                label: `${b.budget_name} — Cap ${formatINRCurrency(
                  b.allocated_amount
                )} (Rem: ${formatINRCurrency(m.remainingBalance)})`,
              };
            }),
          ]}
          helperText="Selecting an existing budget updates its actual spend & alerts automatically. Budgets are never created automatically."
        />

        {budgetProjection && (
          <div
            className={`rounded-xl border p-3.5 text-xs space-y-1 ${
              budgetProjection.projected?.isOverspent
                ? 'border-[#DC2626]/25 bg-[#FEF2F2] text-[#DC2626]'
                : budgetProjection.projected &&
                  budgetProjection.projected.utilizationPct !== null &&
                  budgetProjection.projected.utilizationPct >= 75
                ? 'border-[#D97706]/25 bg-[#FFFBEB] text-[#172033]'
                : 'border-[#E2E8F0] bg-[#F6F8FC] text-[#172033]'
            }`}
          >
            <div className="flex items-center gap-1.5 font-semibold">
              {budgetProjection.projected?.isOverspent ? (
                <AlertTriangle className="w-4 h-4 text-[#DC2626] shrink-0" aria-hidden="true" />
              ) : (
                <Wallet className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
              )}
              <span>Budget Impact Preview: {selectedBudget.budget_name}</span>
            </div>
            <p className="text-[#64748B]">
              Current Spent: <strong className="text-[#172033]">{formatINRCurrency(budgetProjection.baseMetrics.actualExpenses)}</strong> of{' '}
              <strong className="text-[#172033]">{formatINRCurrency(budgetProjection.baseMetrics.allocated)}</strong>
            </p>
            {budgetProjection.projected && (
              <p>
                Projected After Save:{' '}
                <strong>{formatINRCurrency(budgetProjection.projected.spent)}</strong> spent · Remaining{' '}
                <strong>{formatINRCurrency(budgetProjection.projected.remaining)}</strong> (
                {budgetProjection.projected.utilizationPct === null
                  ? 'Zero Cap'
                  : `${budgetProjection.projected.utilizationPct}% utilized`}
                )
              </p>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Select
            label="Associated Event (Optional)"
            value={form.event_id}
            onChange={(e) => setForm((prev) => ({ ...prev, event_id: e.target.value }))}
            options={[
              { value: '', label: 'None' },
              ...events.map((evt) => ({
                value: String(evt.id),
                label: `${evt.event_code} — ${evt.event_name}`,
              })),
            ]}
          />

          <Select
            label="Associated Passenger (Optional)"
            value={form.passenger_id}
            onChange={(e) => setForm((prev) => ({ ...prev, passenger_id: e.target.value }))}
            options={[
              { value: '', label: 'None' },
              ...passengers.map((p) => ({
                value: String(p.id),
                label: `${p.passenger_code} — ${p.full_name}`,
              })),
            ]}
          />
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={submitting}>
            {isEditing ? 'Save Changes' : 'Record Expense'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
