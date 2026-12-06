/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import {
  User,
  Users,
  UserPlus,
  UserCheck,
  UserMinus,
  Search,
  Eye,
  Pencil,
  Trash2,
  RefreshCw,
  ArrowLeft,
  ArrowRight,
  Plane,
  Mail,
  Phone,
  ShieldCheck,
  Building2,
  Armchair,
  ChevronDown,
  ChevronUp,
  Ticket,
  AlertTriangle,
} from 'lucide-react';
import {
  Card,
  Button,
  Badge,
  Input,
  Select,
  Notification,
  SkeletonCard,
} from '../../../../design-system';
import CabinSeatMap from '../../../shubham/booking/CabinSeatMap';
import { SKYBUDGET_MEDIA } from '../../../../shared/constants/mediaAssets';
import { formatDate } from '../../../../shared/utilities/formatters';
import {
  AIRLINE_OPTIONS,
  CLASS_OPTIONS,
  formatAirlineLabel,
} from '../../../sai/travellers/components/passengerUtils';

export default function PlannerPassengersStep({
  travelType = 'INDIVIDUAL',
  eventType = 'Individual',
  organizerName = '',
  airline = '',
  travelClass = 'Economy',
  ticketCount = 1,
  onChangeTicketCount,
  selectedSeats = [],
  onToggleSeat,
  onClearSeats,
  onTrimExcessSeats,
  allPassengers = [],
  loadingPassengers = false,
  passengerLoadError = '',
  onRefreshPassengers,
  selectedPassengers = [],
  passengerBanner = null,
  onDismissBanner,
  onSelectPassenger,
  onRemovePassenger,
  onClearSelectedPassengers,
  onOpenCreateModal,
  onOpenEditModal,
  onOpenViewModal,
  onBackToStep1,
  onProceedToReview,
  onSaveEventClick,
  submittingEvent = false,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [airlineFilter, setAirlineFilter] = useState('');
  const [classFilter, setClassFilter] = useState('');
  const [seatMapOpen, setSeatMapOpen] = useState(false);
  const [directoryExpanded, setDirectoryExpanded] = useState(() => travelType === 'INDIVIDUAL');

  const effectiveTicketCount =
    travelType === 'GROUP' ? Math.max(Number(ticketCount) || 1, selectedPassengers.length, 1) : 1;
  const exceedsSeatLimit = selectedSeats.length > effectiveTicketCount;

  const selectedIdsSet = useMemo(
    () => new Set(selectedPassengers.map((p) => Number(p.id))),
    [selectedPassengers]
  );

  const filteredDirectory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allPassengers.filter((p) => {
      if (airlineFilter && (p.preferred_airline || '') !== airlineFilter) {
        return false;
      }
      if (classFilter && (p.preferred_class || '') !== classFilter) {
        return false;
      }
      if (!q) return true;
      const code = String(p.passenger_code || '').toLowerCase();
      const name = String(p.full_name || '').toLowerCase();
      const email = String(p.email || '').toLowerCase();
      const phone = String(p.phone || '').toLowerCase();
      return (
        name.includes(q) ||
        code.includes(q) ||
        email.includes(q) ||
        phone.includes(q) ||
        String(p.id).includes(q)
      );
    });
  }, [allPassengers, searchQuery, airlineFilter, classFilter]);

  const singleSelectedPassenger =
    travelType === 'INDIVIDUAL' && selectedPassengers.length > 0
      ? selectedPassengers[0]
      : null;

  return (
    <div className="space-y-6">
      {/* Passengers Card */}
      <Card
        title="Passengers"
        subtitle={
          travelType === 'INDIVIDUAL'
            ? 'Select or register an individual traveller and optional seat preference'
            : `Configure group tickets (${eventType}), optional seat preferences, and passenger details`
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={travelType === 'GROUP' ? 'info' : 'navy'} size="sm">
              {travelType === 'GROUP' ? `Group · ${eventType}` : 'Individual Travel'}
            </Badge>
            <Badge
              variant={selectedPassengers.length > 0 || effectiveTicketCount > 1 ? 'success' : 'neutral'}
              size="sm"
              dot={selectedPassengers.length > 0 || effectiveTicketCount > 1}
            >
              {travelType === 'INDIVIDUAL'
                ? `${selectedPassengers.length} / 1 Traveller Selected`
                : `${effectiveTicketCount} Tickets · ${selectedPassengers.length} Named · ${selectedSeats.length} Seat Prefs`}
            </Badge>
          </div>
        }
      >
        <div className="space-y-5">
          {passengerBanner && (
            <Notification
              variant={passengerBanner.variant || 'info'}
              title={passengerBanner.title}
              message={passengerBanner.message}
              onDismiss={onDismissBanner}
            />
          )}

          {/* SECTION 0: GROUP TICKET COUNT & CABIN SEAT PREFERENCES (NO LIVE AIRLINE LOCK) */}
          <div className="rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] p-4 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div className="flex items-center gap-2">
                <Ticket className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#142B4A]">
                  Tickets &amp; Seat Preferences ({effectiveTicketCount} Ticket
                  {effectiveTicketCount === 1 ? '' : 's'} · {selectedSeats.length} Seat Pref
                  {selectedSeats.length === 1 ? '' : 's'})
                </h3>
              </div>
              <Button
                type="button"
                variant={seatMapOpen ? 'primary' : 'outline'}
                size="sm"
                icon={Armchair}
                onClick={() => setSeatMapOpen((prev) => !prev)}
              >
                {seatMapOpen
                  ? 'Hide Seat Preference Map'
                  : `Select Seat Preferences (${selectedSeats.length}/${effectiveTicketCount})`}
              </Button>
            </div>

            {travelType === 'GROUP' && typeof onChangeTicketCount === 'function' && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end bg-[#F8FAFC] p-3.5 rounded-xl border border-[#E2E8F0]">
                <div className="md:col-span-4">
                  <Input
                    label="Planned Group Tickets (1–200)"
                    type="number"
                    min={Math.max(1, selectedPassengers.length)}
                    max="200"
                    value={String(ticketCount)}
                    onChange={(e) => onChangeTicketCount(e.target.value)}
                    helperText="Supports 20–30+ group sizes without requiring per-person forms."
                  />
                </div>
                <div className="md:col-span-8 flex flex-wrap items-center gap-1.5 pb-1">
                  <span className="text-[11px] font-semibold text-[#64748B] mr-1">
                    Group Presets:
                  </span>
                  {[1, 5, 10, 20, 25, 30].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => onChangeTicketCount(preset)}
                      className={`px-2.5 py-1 rounded-md text-xs font-bold border cursor-pointer tabular-nums ${
                        effectiveTicketCount === preset
                          ? 'bg-[#2563EB] text-[#FFFFFF] border-[#2563EB]'
                          : 'bg-[#FFFFFF] text-[#142B4A] border-[#CBD5E1] hover:border-[#2563EB]'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {exceedsSeatLimit && (
              <div className="rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] p-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#991B1B]">
                <span className="inline-flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  Selected seat preferences ({selectedSeats.length}) exceed ticket count ({effectiveTicketCount}).
                </span>
                {onTrimExcessSeats && (
                  <Button type="button" size="sm" variant="outline" onClick={onTrimExcessSeats}>
                    Confirm &amp; Trim Seats to {effectiveTicketCount}
                  </Button>
                )}
              </div>
            )}

            {seatMapOpen && (
              <CabinSeatMap
                embedded
                ticketCount={effectiveTicketCount}
                selectedSeats={selectedSeats}
                onToggleSeat={onToggleSeat}
                onClearSeats={onClearSeats}
                airlineLabel={formatAirlineLabel(airline) || 'Event Flight'}
                travelClass={travelClass || 'Economy'}
              />
            )}
          </div>

          {/* Mode Context & Quick Actions Bar */}
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0 border border-[#BFDBFE]">
                {travelType === 'INDIVIDUAL' ? (
                  <User className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <Users className="w-5 h-5" aria-hidden="true" />
                )}
              </div>
              <div className="text-xs space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-sm text-[#172033]">
                    {travelType === 'INDIVIDUAL'
                      ? 'Single-Traveller Assignment'
                      : `Group Roster Assignment (${eventType} Group)`}
                  </span>
                  {travelType === 'GROUP' && organizerName && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#142B4A] bg-[#FFFFFF] px-2.5 py-0.5 rounded-md border border-[#E2E8F0]">
                      <Building2 className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                      Organizer: {organizerName}
                    </span>
                  )}
                </div>
                <p className="text-[#64748B]">
                  {travelType === 'INDIVIDUAL'
                    ? 'Individual events allow at most 1 passenger. Selecting an existing passenger reuses their TiDB record without creating duplicates.'
                    : 'Select any number of existing passengers from TiDB or create new passengers. Duplicate assignments on the same event are automatically prevented.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                type="button"
                variant="primary"
                size="sm"
                icon={UserPlus}
                onClick={onOpenCreateModal}
              >
                Create New Passenger
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                icon={RefreshCw}
                onClick={onRefreshPassengers}
                disabled={loadingPassengers}
              >
                Refresh Directory
              </Button>
            </div>
          </div>

          {/* SECTION A: SELECTED PASSENGER(S) ROSTER */}
          {travelType === 'INDIVIDUAL' ? (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#142B4A]">
                  Selected Individual Traveller
                </h3>
                <span className="text-xs text-[#64748B] tabular-nums">
                  {singleSelectedPassenger ? '1 of 1 assigned' : '0 of 1 assigned'}
                </span>
              </div>

              {singleSelectedPassenger ? (
                <div className="rounded-xl border-2 border-[#2563EB] bg-[#EFF6FF]/60 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-[#2563EB] text-[#FFFFFF] flex items-center justify-center font-bold text-xs shrink-0 tabular-nums">
                      {singleSelectedPassenger.passenger_code || `#${singleSelectedPassenger.id}`}
                    </div>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-bold text-[#172033]">
                          {singleSelectedPassenger.full_name}
                        </span>
                        <Badge variant="navy" size="sm">
                          {singleSelectedPassenger.passenger_code || `ID #${singleSelectedPassenger.id}`}
                        </Badge>
                        <Badge variant="success" size="sm" dot>
                          Assigned Traveller
                        </Badge>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#475569]">
                        <span className="inline-flex items-center gap-1">
                          <Mail className="w-3.5 h-3.5 text-[#64748B]" />
                          {singleSelectedPassenger.email || 'No email on file'}
                        </span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Phone className="w-3.5 h-3.5 text-[#64748B]" />
                          {singleSelectedPassenger.phone || 'No phone on file'}
                        </span>
                        {singleSelectedPassenger.gender && (
                          <span>Gender: {singleSelectedPassenger.gender}</span>
                        )}
                        {singleSelectedPassenger.date_of_birth && (
                          <span className="tabular-nums">
                            DOB: {formatDate(singleSelectedPassenger.date_of_birth)}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs text-[#142B4A]">
                        <span className="inline-flex items-center gap-1 font-medium">
                          <Plane className="w-3.5 h-3.5 text-[#2563EB]" />
                          Preferred Airline:{' '}
                          <strong>
                            {formatAirlineLabel(singleSelectedPassenger.preferred_airline)}
                          </strong>
                        </span>
                        <span>·</span>
                        <span>
                          Preferred Class:{' '}
                          <strong>{singleSelectedPassenger.preferred_class || 'Any Class'}</strong>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      icon={Eye}
                      onClick={() => onOpenViewModal(singleSelectedPassenger)}
                    >
                      View Details
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      icon={Pencil}
                      onClick={() => onOpenEditModal(singleSelectedPassenger)}
                    >
                      Edit Info
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      icon={UserMinus}
                      onClick={() => onRemovePassenger(singleSelectedPassenger.id)}
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-[#D8D0C0] bg-[#FAF7EF] p-5 flex flex-col items-center text-center space-y-2.5">
                  <img
                    src={SKYBUDGET_MEDIA.gifs.airportConcourse.src}
                    alt={SKYBUDGET_MEDIA.gifs.airportConcourse.alt}
                    loading="lazy"
                    className="w-24 h-14 rounded-xl object-cover border border-[#DFD8CA] shadow-xs"
                  />
                  <p className="text-sm font-semibold text-[#142B4A]">
                    No passenger selected for this individual trip yet
                  </p>
                  <p className="text-xs text-[#5B6B82] max-w-xl mx-auto">
                    Select one existing passenger from the TiDB directory below, or click{' '}
                    <strong>&ldquo;Create New Passenger&rdquo;</strong> to register a new traveller
                    and assign them immediately.
                  </p>
                </div>
              )}
            </div>
          ) : (
            /* GROUP TRAVEL SELECTED PASSENGERS TABLE */
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#142B4A]">
                    Selected Group Passengers Roster
                  </h3>
                  <Badge variant="info" size="sm">
                    {selectedPassengers.length} Selected
                  </Badge>
                </div>
                {selectedPassengers.length > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    icon={Trash2}
                    onClick={onClearSelectedPassengers}
                  >
                    Clear Selection
                  </Button>
                )}
              </div>

              {selectedPassengers.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F6F8FC] p-5 text-center space-y-2">
                  <p className="text-sm font-semibold text-[#172033]">
                    Your group passenger roster is currently empty
                  </p>
                  <p className="text-xs text-[#64748B] max-w-xl mx-auto">
                    Click <strong>&ldquo;Add to Event&rdquo;</strong> on any passenger card below to
                    build your group roster, or click{' '}
                    <strong>&ldquo;Create New Passenger&rdquo;</strong> to register new travellers in
                    TiDB.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] bg-[#FFFFFF]">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#E2E8F0] bg-[#F6F8FC] text-[#142B4A] font-semibold uppercase tracking-wider text-[11px]">
                        <th className="py-2.5 px-3">#</th>
                        <th className="py-2.5 px-3">Passenger ID</th>
                        <th className="py-2.5 px-3">Full Name</th>
                        <th className="py-2.5 px-3">Contact Details</th>
                        <th className="py-2.5 px-3">Travel Preferences</th>
                        <th className="py-2.5 px-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]">
                      {selectedPassengers.map((p, index) => (
                        <tr key={p.id} className="hover:bg-[#F6F8FC]/80">
                          <td className="py-2.5 px-3 font-semibold text-[#64748B] tabular-nums">
                            {index + 1}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="font-mono font-bold text-[#142B4A] bg-[#EFF6FF] border border-[#BFDBFE] px-2 py-0.5 rounded">
                              {p.passenger_code || `#${p.id}`}
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            <p className="font-bold text-[#172033]">{p.full_name}</p>
                            <p className="text-[11px] text-[#64748B]">
                              {p.gender || 'Gender unspecified'}
                              {p.date_of_birth ? ` · DOB: ${formatDate(p.date_of_birth)}` : ''}
                            </p>
                          </td>
                          <td className="py-2.5 px-3 text-[#475569]">
                            <p className="truncate max-w-[190px]">{p.email || 'No email'}</p>
                            <p className="text-[11px] text-[#64748B] tabular-nums">
                              {p.phone || 'No phone'}
                            </p>
                          </td>
                          <td className="py-2.5 px-3">
                            <p className="font-medium text-[#172033]">
                              {formatAirlineLabel(p.preferred_airline)}
                            </p>
                            <p className="text-[11px] text-[#64748B]">
                              {p.preferred_class || 'Any Class'}
                            </p>
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                icon={Eye}
                                onClick={() => onOpenViewModal(p)}
                              >
                                View
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                icon={Pencil}
                                onClick={() => onOpenEditModal(p)}
                              >
                                Edit
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                icon={UserMinus}
                                onClick={() => onRemovePassenger(p.id)}
                              >
                                Remove
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* SECTION B: OPTIONAL COLLAPSIBLE INDIVIDUAL PASSENGER DIRECTORY */}
          <div className="rounded-xl border border-[#E2E8F0] overflow-hidden">
            <button
              type="button"
              onClick={() => setDirectoryExpanded((prev) => !prev)}
              className="w-full px-4 py-3 bg-[#F8FAFC] hover:bg-[#F1F5F9] flex items-center justify-between text-left cursor-pointer"
            >
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#142B4A]">
                  Add Individual Passenger Details (Optional — {selectedPassengers.length} Linked · Directory {allPassengers.length})
                </h3>
                <p className="text-xs text-[#64748B] mt-0.5">
                  {travelType === 'GROUP'
                    ? 'Collapsed by default for fast 20–30+ group planning. Expand only when you want to link specific TiDB passenger records.'
                    : 'Search existing passengers by Full Name, Passenger ID (e.g. P0001), email, or phone number.'}
                </p>
              </div>
              {directoryExpanded ? (
                <ChevronUp className="w-4 h-4 text-[#64748B] shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#64748B] shrink-0" aria-hidden="true" />
              )}
            </button>

            {directoryExpanded && (
              <div className="p-4 space-y-4 border-t border-[#E2E8F0] bg-[#FFFFFF]">
                <div className="flex items-center justify-end">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#16A34A]">
                    <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                    Duplicate-safe TiDB linking ({filteredDirectory.length} of {allPassengers.length})
                  </span>
                </div>

            {/* Search & Filter Controls */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div className="md:col-span-2">
                <Input
                  label="Search Passengers"
                  icon={Search}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by name, Passenger ID (P0001), email, or phone..."
                />
              </div>
              <Select
                label="Filter by Preferred Airline"
                value={airlineFilter}
                onChange={(e) => setAirlineFilter(e.target.value)}
                options={[
                  { value: '', label: 'All Airlines' },
                  ...AIRLINE_OPTIONS.filter((opt) => opt.value !== ''),
                ]}
              />
              <Select
                label="Filter by Preferred Class"
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                options={[
                  { value: '', label: 'All Classes' },
                  ...CLASS_OPTIONS.filter((opt) => opt.value !== ''),
                ]}
              />
            </div>

            {passengerLoadError && (
              <Notification
                variant="error"
                title="Unable to fetch passenger directory"
                message={passengerLoadError}
              />
            )}

            {loadingPassengers ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 py-2">
                <SkeletonCard lines={3} />
                <SkeletonCard lines={3} />
              </div>
            ) : filteredDirectory.length === 0 ? (
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F6F8FC] p-6 text-center space-y-3">
                <p className="text-sm font-semibold text-[#172033]">
                  No passengers match your current search criteria
                </p>
                <p className="text-xs text-[#64748B]">
                  Try clearing your search filters or register a new passenger directly in TiDB.
                </p>
                <div className="flex justify-center gap-2">
                  {(searchQuery || airlineFilter || classFilter) && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSearchQuery('');
                        setAirlineFilter('');
                        setClassFilter('');
                      }}
                    >
                      Reset Search Filters
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    icon={UserPlus}
                    onClick={onOpenCreateModal}
                  >
                    Create New Passenger
                  </Button>
                </div>
              </div>
            ) : (
              /* Passenger Selection Cards Grid */
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 max-h-[500px] overflow-y-auto pr-1">
                {filteredDirectory.map((passenger) => {
                  const isSelected = selectedIdsSet.has(Number(passenger.id));
                  const anotherIndividualSelected =
                    travelType === 'INDIVIDUAL' &&
                    selectedPassengers.length === 1 &&
                    !isSelected;

                  return (
                    <div
                      key={passenger.id}
                      className={`rounded-xl border p-4 transition-colors flex flex-col justify-between gap-3 ${
                        isSelected
                          ? 'border-[#2563EB] bg-[#EFF6FF]/60 ring-1 ring-[#2563EB]/25'
                          : 'border-[#E2E8F0] bg-[#FFFFFF] hover:border-[#CBD5E1]'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="font-mono text-xs font-bold px-2 py-1 rounded-md bg-[#F6F8FC] text-[#142B4A] border border-[#E2E8F0] shrink-0 tabular-nums">
                              {passenger.passenger_code || `#${passenger.id}`}
                            </span>
                            <div className="min-w-0">
                              <h4 className="text-sm font-bold text-[#172033] truncate">
                                {passenger.full_name}
                              </h4>
                              <p className="text-[11px] text-[#64748B] truncate">
                                {passenger.gender || 'Gender unspecified'}
                                {passenger.date_of_birth
                                  ? ` · DOB ${formatDate(passenger.date_of_birth)}`
                                  : ''}
                              </p>
                            </div>
                          </div>

                          {isSelected ? (
                            <Badge variant="success" size="sm" dot>
                              Selected
                            </Badge>
                          ) : (
                            <Badge variant="neutral" size="sm">
                              {passenger.events_count || 0} Event
                              {(passenger.events_count || 0) === 1 ? '' : 's'}
                            </Badge>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-[#475569] pt-1">
                          <div className="truncate flex items-center gap-1.5">
                            <Mail className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                            <span className="truncate">{passenger.email || 'No email'}</span>
                          </div>
                          <div className="truncate flex items-center gap-1.5 tabular-nums">
                            <Phone className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                            <span className="truncate">{passenger.phone || 'No phone'}</span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          <span className="text-[11px] px-2 py-0.5 rounded bg-[#F6F8FC] border border-[#E2E8F0] text-[#142B4A] font-medium">
                            Airline: {formatAirlineLabel(passenger.preferred_airline)}
                          </span>
                          <span className="text-[11px] px-2 py-0.5 rounded bg-[#F6F8FC] border border-[#E2E8F0] text-[#142B4A] font-medium">
                            Class: {passenger.preferred_class || 'Any'}
                          </span>
                        </div>
                      </div>

                      {/* Card Footer Actions */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[#E2E8F0]">
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            icon={Eye}
                            onClick={() => onOpenViewModal(passenger)}
                          >
                            Profile
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            icon={Pencil}
                            onClick={() => onOpenEditModal(passenger)}
                          >
                            Edit
                          </Button>
                        </div>

                        {isSelected ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            icon={UserMinus}
                            onClick={() => onRemovePassenger(passenger.id)}
                          >
                            Remove
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            variant={anotherIndividualSelected ? 'secondary' : 'primary'}
                            size="sm"
                            icon={anotherIndividualSelected ? UserCheck : UserPlus}
                            onClick={() => onSelectPassenger(passenger)}
                          >
                            {travelType === 'INDIVIDUAL'
                              ? anotherIndividualSelected
                                ? 'Replace Traveller'
                                : 'Select Traveller'
                              : 'Add to Event'}
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
              </div>
            )}
          </div>

          {/* Footer Navigation */}
          <div className="pt-4 border-t border-[#E2E8F0] flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
            <Button
              type="button"
              variant="outline"
              icon={ArrowLeft}
              onClick={onBackToStep1}
              disabled={submittingEvent}
            >
              Back to Event Details
            </Button>

            <div className="flex flex-wrap items-center gap-2.5">
              {onProceedToReview && (
                <Button
                  type="button"
                  variant="primary"
                  iconRight={ArrowRight}
                  onClick={onProceedToReview}
                  disabled={submittingEvent}
                >
                  Next: Fare Summary
                </Button>
              )}
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
