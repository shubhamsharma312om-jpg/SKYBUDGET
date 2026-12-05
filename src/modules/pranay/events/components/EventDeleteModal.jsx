/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { AlertTriangle, Trash2, Users, Wallet, Receipt } from 'lucide-react';
import {
  Modal,
  Button,
  Notification,
  SkeletonCard,
  Badge,
} from '../../../../design-system';
import { formatDate } from '../../../../shared/utilities/formatters';
import {
  deleteEvent,
  fetchEventById,
  removeEventPassenger,
} from '../../../../services/travelApiService';

export default function EventDeleteModal({
  isOpen,
  onClose,
  event,
  onDeleted,
  onDependenciesUpdated,
}) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [removingPassengerId, setRemovingPassengerId] = useState(null);
  const [error, setError] = useState('');

  const loadDependencies = useCallback(async () => {
    if (!event?.id) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetchEventById(event.id);
      setDetail(res);
    } catch (err) {
      setError(err?.message || 'Unable to verify dependent records before deletion.');
      setDetail(event);
    } finally {
      setLoading(false);
    }
  }, [event]);

  useEffect(() => {
    if (!isOpen || !event?.id) return;
    loadDependencies();
  }, [isOpen, event?.id, loadDependencies]);

  const active = detail || event;
  if (!active) return null;

  const assignedPassengers = Array.isArray(active.passengers) ? active.passengers : [];
  const passengersCount = assignedPassengers.length;
  const budgetsCount = Number(active.financial_summary?.budgets_count || 0);
  const expensesCount = Number(active.financial_summary?.expenses_count || 0);
  const hasDependencies = passengersCount > 0 || budgetsCount > 0 || expensesCount > 0;

  const handleUnlinkPassenger = async (passengerId) => {
    setError('');
    setRemovingPassengerId(passengerId);
    try {
      await removeEventPassenger(active.id, passengerId);
      await loadDependencies();
      onDependenciesUpdated?.();
    } catch (err) {
      setError(err?.message || 'Unable to remove passenger link.');
    } finally {
      setRemovingPassengerId(null);
    }
  };

  const handleConfirmDelete = async () => {
    setError('');
    setDeleting(true);
    try {
      await deleteEvent(active.id);
      onDeleted?.(active, `Event ${active.event_code} deleted from TiDB.`);
      onClose();
    } catch (err) {
      setError(
        err?.message ||
          'Deletion blocked by server integrity safeguards. Remove dependent records first.'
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
      title="Delete Travel Event"
      subtitle={`${active.event_code} · ${active.event_name}`}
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
            disabled={loading || hasDependencies}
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

          <div className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] p-3.5 text-sm space-y-1">
            <p className="font-semibold text-[#172033]">{active.event_name}</p>
            <p className="text-xs text-[#64748B]">
              {active.source_city} → {active.destination_city} · Departure{' '}
              {formatDate(active.departure_date)}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-3 text-center">
              <Users className="w-4 h-4 text-[#2563EB] mx-auto mb-1" aria-hidden="true" />
              <p className="text-base font-bold text-[#172033] tabular-nums">{passengersCount}</p>
              <p className="text-[11px] text-[#64748B]">Passengers</p>
            </div>
            <div className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-3 text-center">
              <Wallet className="w-4 h-4 text-[#2563EB] mx-auto mb-1" aria-hidden="true" />
              <p className="text-base font-bold text-[#172033] tabular-nums">{budgetsCount}</p>
              <p className="text-[11px] text-[#64748B]">Budgets</p>
            </div>
            <div className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-3 text-center">
              <Receipt className="w-4 h-4 text-[#2563EB] mx-auto mb-1" aria-hidden="true" />
              <p className="text-base font-bold text-[#172033] tabular-nums">{expensesCount}</p>
              <p className="text-[11px] text-[#64748B]">Expenses</p>
            </div>
          </div>

          {hasDependencies ? (
            <div className="space-y-3">
              <Notification
                variant="warning"
                title="Deletion safeguarded due to dependent records"
                message="To prevent accidental data loss, SKYBUDGET blocks deleting events that have assigned passengers, budgets, or expenses. Never silently deletes financial records."
              />

              {passengersCount > 0 && (
                <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#172033]">
                      Assigned Passengers (Unlink to clear)
                    </span>
                    <Badge variant="warning" size="sm">
                      {passengersCount} linked
                    </Badge>
                  </div>
                  <div className="divide-y divide-[#E2E8F0]">
                    {assignedPassengers.map((p) => (
                      <div
                        key={p.id}
                        className="py-2 flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="font-medium text-[#172033] truncate">
                          <span className="font-mono text-[#2563EB] mr-1.5">
                            {p.passenger_code}
                          </span>
                          {p.full_name}
                        </span>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          loading={removingPassengerId === p.id}
                          onClick={() => handleUnlinkPassenger(p.id)}
                        >
                          Remove
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {(budgetsCount > 0 || expensesCount > 0) && (
                <p className="text-xs text-[#64748B]">
                  Linked financial records ({budgetsCount} budget(s), {expensesCount} expense(s))
                  must be removed or reassigned in Budgets & Financial Analytics before this event
                  can be deleted.
                </p>
              )}
            </div>
          ) : (
            <div className="flex items-start gap-2.5 rounded-xl border border-[#DC2626]/20 bg-[#FEF2F2] p-3.5 text-xs text-[#172033]">
              <AlertTriangle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" aria-hidden="true" />
              <p>
                No assigned passengers, budgets, or expenses are linked to this event. Confirming
                will permanently remove <strong>{active.event_code}</strong> from TiDB.
              </p>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
