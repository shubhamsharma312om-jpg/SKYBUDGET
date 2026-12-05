/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Calendar, User, Lock } from 'lucide-react';
import { Modal, Button, Input, Select, Notification, Badge } from '../../../../design-system';
import { createBudget, updateBudget } from '../../../../services/travelApiService';
import {
  BUDGET_TYPE_OPTIONS,
  calculateBudgetMetrics,
  formatBudgetCode,
  formatINRCurrency,
  validateBudgetForm,
} from '../budgetUtils';

function buildInitialForm(budget) {
  if (budget) {
    return {
      budget_name: budget.budget_name || '',
      budget_type: budget.budget_type || 'EVENT',
      event_id: budget.event_id ? String(budget.event_id) : '',
      passenger_id: budget.passenger_id ? String(budget.passenger_id) : '',
      allocated_amount: String(budget.allocated_amount ?? ''),
      currency: budget.currency || 'INR',
    };
  }
  return {
    budget_name: '',
    budget_type: 'EVENT',
    event_id: '',
    passenger_id: '',
    allocated_amount: '',
    currency: 'INR',
  };
}

export default function BudgetFormModal({
  isOpen,
  onClose,
  budget = null,
  events = [],
  passengers = [],
  onSaved,
}) {
  const isEditing = Boolean(budget?.id);
  const [form, setForm] = useState(() => buildInitialForm(budget));
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setForm(buildInitialForm(budget));
      setFormError('');
    }
  }, [isOpen, budget]);

  const ownerSummary = (() => {
    if (!budget) return null;
    if (budget.budget_type === 'EVENT') {
      const evt = events.find((e) => Number(e.id) === Number(budget.event_id));
      const code = budget.event_code || evt?.event_code || `EVT#${budget.event_id}`;
      const name = budget.event_name || evt?.event_name || 'Linked Event';
      return {
        typeLabel: 'Event Budget',
        icon: Calendar,
        label: `${code} — ${name}`,
      };
    }
    const pax = passengers.find((p) => Number(p.id) === Number(budget.passenger_id));
    const code = budget.passenger_code || pax?.passenger_code || `PAX#${budget.passenger_id}`;
    const name = budget.passenger_name || pax?.full_name || 'Linked Passenger';
    return {
      typeLabel: 'Individual Budget',
      icon: User,
      label: `${code} — ${name}`,
    };
  })();

  const existingMetrics = isEditing ? calculateBudgetMetrics(budget) : null;
  const previewAmount = Number(form.allocated_amount);
  const previewRemaining =
    isEditing && Number.isFinite(previewAmount) && previewAmount > 0 && existingMetrics
      ? Math.round((previewAmount - existingMetrics.actualExpenses) * 100) / 100
      : null;

  const noEligibleTargets =
    !isEditing &&
    ((form.budget_type === 'EVENT' && events.length === 0) ||
      (form.budget_type === 'INDIVIDUAL' && passengers.length === 0));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    const validationError = validateBudgetForm(form, { isEditing });
    if (validationError) {
      setFormError(validationError);
      return;
    }

    setSubmitting(true);
    try {
      const amountNum = Math.round(Number(form.allocated_amount) * 100) / 100;
      let saved;
      if (isEditing) {
        saved = await updateBudget(budget.id, {
          budget_name: form.budget_name.trim(),
          allocated_amount: amountNum,
          currency: 'INR',
        });
      } else {
        saved = await createBudget({
          budget_name: form.budget_name.trim(),
          budget_type: form.budget_type,
          event_id: form.budget_type === 'EVENT' ? Number(form.event_id) : null,
          passenger_id: form.budget_type === 'INDIVIDUAL' ? Number(form.passenger_id) : null,
          allocated_amount: amountNum,
          currency: 'INR',
        });
      }
      onSaved?.(
        saved,
        isEditing
          ? `Budget ${formatBudgetCode(saved.id)} updated in TiDB.`
          : `Budget ${formatBudgetCode(saved.id)} created in TiDB.`
      );
      onClose();
    } catch (err) {
      setFormError(err?.message || 'Unable to save budget.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? `Edit Budget (${formatBudgetCode(budget.id)})` : 'Create Travel Budget'}
      subtitle={
        isEditing
          ? 'Update budget name or allocated INR limit without altering ownership'
          : 'Allocate an INR travel budget to an existing passenger or event'
      }
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {formError && <Notification variant="error" title="Validation error" message={formError} />}

        {isEditing && ownerSummary ? (
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] uppercase tracking-wider">
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                Locked Budget Ownership
              </span>
              <Badge variant={budget.budget_type === 'EVENT' ? 'info' : 'navy'} size="sm">
                {ownerSummary.typeLabel}
              </Badge>
            </div>
            <div className="flex items-center gap-2 text-sm font-semibold text-[#172033]">
              <ownerSummary.icon className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
              <span className="truncate">{ownerSummary.label}</span>
            </div>
            {existingMetrics && (
              <p className="text-xs text-[#64748B]">
                Current actual expenses recorded:{' '}
                <strong className="text-[#172033]">
                  {formatINRCurrency(existingMetrics.actualExpenses)}
                </strong>
              </p>
            )}
          </div>
        ) : (
          <>
            <Select
              label="Budget Type"
              required
              value={form.budget_type}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  budget_type: e.target.value,
                  event_id: '',
                  passenger_id: '',
                }))
              }
              options={BUDGET_TYPE_OPTIONS}
            />

            {form.budget_type === 'EVENT' ? (
              events.length > 0 ? (
                <Select
                  label="Select Event"
                  required
                  value={form.event_id}
                  onChange={(e) => setForm((prev) => ({ ...prev, event_id: e.target.value }))}
                  options={[
                    { value: '', label: 'Select an existing travel event...' },
                    ...events.map((evt) => ({
                      value: String(evt.id),
                      label: `${evt.event_code} — ${evt.event_name} (${evt.source_city} → ${evt.destination_city})`,
                    })),
                  ]}
                />
              ) : (
                <Notification
                  variant="warning"
                  title="No travel events found"
                  message="Create a travel event in the Events module first before allocating an Event Budget."
                />
              )
            ) : passengers.length > 0 ? (
              <Select
                label="Select Passenger"
                required
                value={form.passenger_id}
                onChange={(e) => setForm((prev) => ({ ...prev, passenger_id: e.target.value }))}
                options={[
                  { value: '', label: 'Select an existing passenger...' },
                  ...passengers.map((p) => ({
                    value: String(p.id),
                    label: `${p.passenger_code} — ${p.full_name}`,
                  })),
                ]}
              />
            ) : (
              <Notification
                variant="warning"
                title="No passengers registered"
                message="Register a passenger in the Travellers module first before creating an Individual Budget."
              />
            )}
          </>
        )}

        <Input
          label="Budget Name"
          required
          maxLength={200}
          value={form.budget_name}
          onChange={(e) => setForm((prev) => ({ ...prev, budget_name: e.target.value }))}
          placeholder={
            form.budget_type === 'EVENT'
              ? 'e.g. Delhi Sales Summit Travel Allocation'
              : 'e.g. Q4 Domestic Flight Allowance'
          }
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <Input
              label="Allocated Amount (INR)"
              type="number"
              step="0.01"
              min="1"
              max="999999999.99"
              required
              value={form.allocated_amount}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, allocated_amount: e.target.value }))
              }
              placeholder="e.g. 50000"
              helperText={
                Number.isFinite(previewAmount) && previewAmount > 0
                  ? `Formatted: ${formatINRCurrency(previewAmount)}`
                  : 'Enter a positive INR allocation'
              }
            />
          </div>
          <Input
            label="Currency"
            value="INR (₹)"
            readOnly
            disabled
            helperText="Base currency"
          />
        </div>

        {isEditing && previewRemaining !== null && (
          <div
            className={`rounded-lg border px-3.5 py-2.5 text-xs ${
              previewRemaining < 0
                ? 'border-[#DC2626]/25 bg-[#FEF2F2] text-[#DC2626]'
                : 'border-[#16A34A]/25 bg-[#F0FDF4] text-[#16A34A]'
            }`}
          >
            Projected remaining balance after update:{' '}
            <strong>{formatINRCurrency(previewRemaining)}</strong>
          </div>
        )}

        <div className="flex justify-end gap-3 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            loading={submitting}
            disabled={noEligibleTargets}
          >
            {isEditing ? 'Save Changes' : 'Create Budget'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
