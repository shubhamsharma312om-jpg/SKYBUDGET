/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  CheckCircle2,
  Save,
  Users,
  User,
  Plane,
  Calendar,
  MapPin,
  FileText,
  X,
} from 'lucide-react';
import { Card, Button, Badge } from '../../../../design-system';
import { formatDate } from '../../../../shared/utilities/formatters';
import { formatCatBoostLabel } from '../../../shubham/fare-estimator/fareEstimatorDefaults';
import { formatINRPrecise } from '../predictionContext';

export default function PlannerPreliminaryReviewCard({
  eventDetails,
  selectedPassengers = [],
  predictionContext = null,
  fareIntelligence = null,
  savedEvent = null,
  submitting = false,
  onConfirmSave,
  onCancel,
}) {
  const isGroup = eventDetails.travelType === 'GROUP';
  const totalPassengerCount = isGroup
    ? selectedPassengers.length
    : Math.max(selectedPassengers.length, 1);

  return (
    <Card
      title="Preliminary Review & Save Preparation"
      subtitle="Verify Step 1 Event Details, Step 2 Passenger Assignments, and Step 3 Fare & Discount Summary before saving to TiDB Cloud"
      action={
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={isGroup ? 'info' : 'navy'} size="sm">
            {isGroup ? `Group · ${eventDetails.eventType}` : 'Individual Travel'}
          </Badge>
          <Badge variant="success" size="sm">
            {totalPassengerCount} Passenger{totalPassengerCount === 1 ? '' : 's'}
          </Badge>
          {fareIntelligence?.hasValidBaseFare && (
            <Badge variant="info" size="sm">
              Est. Total: {formatINRPrecise(fareIntelligence.finalEstimatedTotal)}
            </Badge>
          )}
        </div>
      }
    >
      <div className="space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          {/* Column 1: Event Information & Travel/Group Type */}
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] p-4 space-y-2.5 sb-card-elevate">
            <h4 className="font-semibold uppercase tracking-wider text-[#142B4A] flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
              Event &amp; Travel Summary
            </h4>
            <dl className="space-y-1.5">
              <div className="flex justify-between gap-2 py-1 border-b border-[#E2E8F0]">
                <dt className="text-[#64748B]">Event Name</dt>
                <dd className="font-bold text-[#172033] text-right truncate max-w-[190px]">
                  {eventDetails.resolvedEventName || 'Auto-generated on save'}
                </dd>
              </div>
              <div className="flex justify-between gap-2 py-1 border-b border-[#E2E8F0]">
                <dt className="text-[#64748B]">Travel Type</dt>
                <dd className="font-semibold text-[#172033]">
                  {isGroup ? 'Group Travel' : 'Individual Travel'}
                </dd>
              </div>
              {isGroup && (
                <div className="flex justify-between gap-2 py-1 border-b border-[#E2E8F0]">
                  <dt className="text-[#64748B]">Group Type</dt>
                  <dd className="font-semibold text-[#142B4A]">{eventDetails.eventType}</dd>
                </div>
              )}
              {isGroup && (
                <div className="flex justify-between gap-2 py-1 border-b border-[#E2E8F0]">
                  <dt className="text-[#64748B]">Group Organizer</dt>
                  <dd className="font-medium text-[#172033] text-right truncate max-w-[170px]">
                    {eventDetails.organizerName || 'Not specified'}
                  </dd>
                </div>
              )}
              <div className="flex justify-between gap-2 py-1 border-b border-[#E2E8F0]">
                <dt className="text-[#64748B]">Route</dt>
                <dd className="font-semibold text-[#172033]">
                  {eventDetails.sourceCity} → {eventDetails.destinationCity}
                </dd>
              </div>
              <div className="flex justify-between gap-2 py-1 border-b border-[#E2E8F0]">
                <dt className="text-[#64748B] flex items-center gap-1">
                  <Calendar className="w-3 h-3" /> Departure
                </dt>
                <dd className="font-semibold text-[#172033] tabular-nums">
                  {eventDetails.departureDate ? formatDate(eventDetails.departureDate) : 'Not set'}
                </dd>
              </div>
              <div className="flex justify-between gap-2 py-1 border-b border-[#E2E8F0]">
                <dt className="text-[#64748B]">Return Date</dt>
                <dd className="font-medium text-[#172033] tabular-nums">
                  {eventDetails.returnDate ? formatDate(eventDetails.returnDate) : 'One-way'}
                </dd>
              </div>
              <div className="flex justify-between gap-2 py-1">
                <dt className="text-[#64748B]">Status</dt>
                <dd className="font-semibold text-[#142B4A]">{eventDetails.status}</dd>
              </div>
            </dl>
          </div>

          {/* Column 2: Selected Passengers & Total Count */}
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] p-4 space-y-2.5 flex flex-col justify-between">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-semibold uppercase tracking-wider text-[#142B4A] flex items-center gap-1.5">
                  {isGroup ? (
                    <Users className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                  ) : (
                    <User className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                  )}
                  Selected Passengers
                </h4>
                <span className="font-bold text-[#142B4A] tabular-nums">
                  Total: {selectedPassengers.length}
                </span>
              </div>

              {selectedPassengers.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[#CBD5E1] bg-[#FFFFFF] p-3 text-center text-[#64748B]">
                  No specific passenger records linked yet. You can select existing passengers or
                  create a new passenger in Step 2 before saving.
                </div>
              ) : (
                <ul className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {selectedPassengers.map((p) => (
                    <li
                      key={p.id}
                      className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-2.5 py-1.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0 flex items-center gap-2">
                        <span className="font-mono font-bold text-[11px] text-[#142B4A] bg-[#EFF6FF] px-1.5 py-0.5 rounded border border-[#BFDBFE] shrink-0">
                          {p.passenger_code || `#${p.id}`}
                        </span>
                        <span className="font-semibold text-[#172033] truncate">
                          {p.full_name}
                        </span>
                      </div>
                      <span className="text-[11px] text-[#64748B] shrink-0">
                        {p.preferred_class || 'Any Class'}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#475569]">
              <span>TiDB Persistence Target</span>
              <span className="font-mono font-semibold text-[#142B4A]">
                events + event_passengers
              </span>
            </div>
          </div>

          {/* Column 3: Step 3 Fare & Discount Summary + Preserved CatBoost Prediction */}
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] p-4 space-y-2.5 flex flex-col justify-between">
            <div className="space-y-2.5">
              <h4 className="font-semibold uppercase tracking-wider text-[#142B4A] flex items-center gap-1.5">
                <Plane className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                Fare &amp; Discount Summary
              </h4>

              <dl className="space-y-1.5">
                <div className="flex justify-between gap-2 py-1 border-b border-[#E2E8F0]">
                  <dt className="text-[#64748B]">Original CatBoost (1 Pax)</dt>
                  <dd className="font-bold text-[#142B4A] tabular-nums">
                    {predictionContext
                      ? formatINRPrecise(predictionContext.predicted_price)
                      : 'Not predicted'}
                  </dd>
                </div>

                <div className="flex justify-between gap-2 py-1 border-b border-[#E2E8F0]">
                  <dt className="text-[#64748B]">Active Base Fare / Pax</dt>
                  <dd className="font-semibold text-[#172033] tabular-nums">
                    {fareIntelligence?.hasValidBaseFare
                      ? `${formatINRPrecise(fareIntelligence.activeFarePerPassenger)} (${
                          fareIntelligence.usingCatBoostFare ? 'CatBoost' : 'User-Entered'
                        })`
                      : 'Not set'}
                  </dd>
                </div>

                <div className="flex justify-between gap-2 py-1 border-b border-[#E2E8F0]">
                  <dt className="text-[#64748B]">
                    Est. Group Total ({fareIntelligence?.passengerCount ?? 1} Pax)
                  </dt>
                  <dd className="font-semibold text-[#172033] tabular-nums">
                    {fareIntelligence?.hasValidBaseFare
                      ? formatINRPrecise(fareIntelligence.estimatedTotalGroupFare)
                      : '—'}
                  </dd>
                </div>

                <div className="flex justify-between gap-2 py-1 border-b border-[#E2E8F0]">
                  <dt className="text-[#64748B]">User-Provided Discount</dt>
                  <dd
                    className={`font-semibold tabular-nums ${
                      fareIntelligence?.hasActiveDiscount ? 'text-[#16A34A]' : 'text-[#64748B]'
                    }`}
                  >
                    {fareIntelligence?.hasActiveDiscount
                      ? `- ${formatINRPrecise(fareIntelligence.appliedDiscountTotal)}`
                      : formatINRPrecise(0)}
                  </dd>
                </div>

                <div className="flex justify-between gap-2 py-1 border-b border-[#E2E8F0]">
                  <dt className="font-semibold text-[#142B4A]">Final Estimated Total</dt>
                  <dd className="font-bold text-[#2563EB] tabular-nums">
                    {fareIntelligence?.hasValidBaseFare
                      ? formatINRPrecise(fareIntelligence.finalEstimatedTotal)
                      : '—'}
                  </dd>
                </div>

                <div className="flex justify-between gap-2 py-1">
                  <dt className="text-[#64748B]">Avg Fare / Passenger</dt>
                  <dd className="font-semibold text-[#172033] tabular-nums">
                    {fareIntelligence?.hasValidBaseFare
                      ? formatINRPrecise(fareIntelligence.averageFarePerPassenger)
                      : '—'}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="pt-2 border-t border-[#E2E8F0] text-[11px] text-[#64748B]">
              {formatCatBoostLabel(eventDetails.airline)} · {eventDetails.travelClass} · Planning
              estimate only (not a live ticket price).
            </div>
          </div>
        </div>

        {(eventDetails.eventDescription || eventDetails.additionalNotes) && (
          <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3.5 text-xs space-y-1">
            <span className="font-semibold text-[#142B4A] inline-flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-[#2563EB]" />
              Event Description &amp; Notes
            </span>
            {eventDetails.eventDescription && (
              <p className="text-[#475569]">{eventDetails.eventDescription}</p>
            )}
            {eventDetails.additionalNotes && (
              <p className="text-[#64748B]">Notes: {eventDetails.additionalNotes}</p>
            )}
          </div>
        )}

        {/* Explicit Save Confirmation Bar */}
        <div className="pt-3 border-t border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-[#475569]">
            <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" aria-hidden="true" />
            <span>
              {savedEvent
                ? `Saved as ${savedEvent.event_code} with ${
                    savedEvent.assigned_passengers_count ?? selectedPassengers.length
                  } linked passenger(s).`
                : 'Event and passenger assignments are only saved to TiDB when you explicitly confirm below.'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={X}
              onClick={onCancel}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              icon={Save}
              loading={submitting}
              onClick={onConfirmSave}
            >
              {submitting ? 'Saving to TiDB...' : 'Save Event & Passenger Assignments'}
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}
