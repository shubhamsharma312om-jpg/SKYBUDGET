/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { AlertTriangle, Trash2, Calendar, Wallet, Receipt } from 'lucide-react';
import {
  Modal,
  Button,
  Notification,
  SkeletonCard,
  Badge,
} from '../../../../design-system';
import { formatDate } from '../../../../shared/utilities/formatters';
import {
  deletePassenger,
  fetchPassengerById,
  removeEventPassenger,
} from '../../../../services/travelApiService';

export default function PassengerDeleteModal({
  isOpen,
  onClose,
  passenger,
  onDeleted,
  onDependenciesUpdated,
}) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [removingEventId, setRemovingEventId] = useState(null);
  const [error, setError] = useState('');

  const loadDependencies = useCallback(async () => {
    if (!passenger?.id) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetchPassengerById(passenger.id);
      setDetail(res);
    } catch (err) {
      setError(err?.message || 'Unable to inspect dependent records before deletion.');
      setDetail(passenger);
    } finally {
      setLoading(false);
    }
  }, [passenger]);

  useEffect(() => {
    if (!isOpen || !passenger?.id) return;
    loadDependencies();
  }, [isOpen, passenger?.id, loadDependencies]);

  const active = detail || passenger;
  if (!active) return null;

  const assignedEvents = Array.isArray(active.assigned_events) ? active.assigned_events : [];
  const eventsCount = assignedEvents.length;
  const budgetsCount = Number(active.financial_summary?.budgets_count || 0);
  const expensesCount = Number(active.financial_summary?.expenses_count || 0);
  const hasDependencies = eventsCount > 0 || budgetsCount > 0 || expensesCount > 0;

  const handleUnlinkEvent = async (eventId) => {
    setError('');
    setRemovingEventId(eventId);
    try {
      await removeEventPassenger(eventId, active.id);
      await loadDependencies();
      onDependenciesUpdated?.();
    } catch (err) {
      setError(err?.message || 'Unable to remove event assignment.');
    } finally {
      setRemovingEventId(null);
    }
  };

  const handleConfirmDelete = async () => {
    setError('');
    setDeleting(true);
    try {
      await deletePassenger(active.id);
      onDeleted?.(
        active,
        `Passenger ${active.passenger_code} (${active.full_name}) deleted from TiDB.`
      );
      onClose();
    } catch (err) {
      setError(
        err?.message ||
          'Deletion blocked by server integrity safeguards. Remove linked events and financial records first.'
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
      title="Delete Passenger"
      subtitle={`${active.passenger_code} · ${active.full_name}`}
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
            <p className="font-semibold text-[#172033]">{active.full_name}</p>
            <p className="text-xs text-[#64748B]">
              {[active.passenger_code, active.email, active.phone].filter(Boolean).join(' · ')}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-3 text-center">
              <Calendar className="w-4 h-4 text-[#2563EB] mx-auto mb-1" aria-hidden="true" />
              <p className="text-base font-bold text-[#172033] tabular-nums">{eventsCount}</p>
              <p className="text-[11px] text-[#64748B]">Events</p>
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
                title="Deletion blocked to preserve travel & financial records"
                message={`Passenger ${active.passenger_code} has ${eventsCount} event assignment(s), ${budgetsCount} budget(s), and ${expensesCount} expense(s). Related records are never silently deleted or orphaned.`}
              />

              {eventsCount > 0 && (
                <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#172033]">
                      Assigned Events (Remove links to clear)
                    </span>
                    <Badge variant="warning" size="sm">
                      {eventsCount} assigned
                    </Badge>
                  </div>
                  <div className="divide-y divide-[#E2E8F0]">
                    {assignedEvents.map((evt) => (
                      <div
                        key={evt.id}
                        className="py-2 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-[#172033] truncate">
                            <span className="font-mono text-[#2563EB] mr-1.5">
                              {evt.event_code}
                            </span>
                            {evt.event_name}
                          </p>
                          <p className="text-[#64748B]">
                            {evt.source_city} → {evt.destination_city} ·{' '}
                            {formatDate(evt.departure_date)}
                          </p>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          loading={removingEventId === evt.id}
                          onClick={() => handleUnlinkEvent(evt.id)}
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
                  Linked financial history ({budgetsCount} budget(s), {expensesCount} expense(s))
                  must be removed or reassigned in Budgets & Financial Analytics before this
                  passenger can be deleted.
                </p>
              )}
            </div>
          ) : (
            <div className="flex items-start gap-2.5 rounded-xl border border-[#DC2626]/20 bg-[#FEF2F2] p-3.5 text-xs text-[#172033]">
              <AlertTriangle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" aria-hidden="true" />
              <p>
                No event assignments, budgets, or expenses are linked to this passenger.
                Confirming will permanently remove <strong>{active.passenger_code}</strong> from TiDB.
              </p>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
