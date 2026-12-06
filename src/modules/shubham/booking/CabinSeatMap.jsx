/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState } from 'react';
import {
  Info,
  RotateCcw,
  Check,
  Armchair,
  ArrowLeft,
  ArrowRight,
  AlertTriangle,
  Filter,
} from 'lucide-react';
import { Button, Badge } from '../../../design-system';
import { buildSeatPreferenceGrid } from './bookingUtils';

const FILTER_TABS = [
  { id: 'all', label: 'All Seats' },
  { id: 'available', label: 'Available' },
  { id: 'selected', label: 'Selected' },
  { id: 'front', label: 'Front Cabin' },
  { id: 'exit', label: 'Extra Legroom' },
];

/**
 * Reusable Aircraft Seat Preference Selector.
 * - Distinctly displays Available, Selected, and Unavailable seat states.
 * - Interactive filter/highlight buttons for Available, Selected, Front Cabin, and Extra Legroom.
 * - Never fabricates live airline availability; prevents duplicates and unavailable selections.
 * - Scales cleanly beyond arbitrary caps to match any ticket count up to MAX_BOOKING_TICKETS.
 */
export default function CabinSeatMap({
  ticketCount = 1,
  selectedSeats = [],
  unavailableSeats = [],
  onToggleSeat,
  onClearSeats,
  airlineLabel = 'Selected Flight',
  travelClass = 'Economy',
  showNavigationFooter = false,
  onBack = null,
  onContinue = null,
  continueLabel = null,
  backLabel = 'Back to Trip & Tickets',
  embedded = false,
}) {
  const [activeFilter, setActiveFilter] = useState('all');

  const rows = useMemo(() => buildSeatPreferenceGrid(ticketCount), [ticketCount]);
  const selectedSet = useMemo(() => new Set(selectedSeats || []), [selectedSeats]);
  const unavailableSet = useMemo(() => new Set(unavailableSeats || []), [unavailableSeats]);

  const seatLimitReached = selectedSeats.length >= ticketCount;
  const exceedsLimit = selectedSeats.length > ticketCount;

  const stats = useMemo(() => {
    let totalSeats = 0;
    let frontSeats = 0;
    let exitSeats = 0;
    let availableCount = 0;
    rows.forEach((r) => {
      r.seats.forEach((s) => {
        totalSeats += 1;
        if (s.cabinSection === 'front') frontSeats += 1;
        if (s.isExitRow) exitSeats += 1;
        if (!unavailableSet.has(s.seatId) && !selectedSet.has(s.seatId)) {
          availableCount += 1;
        }
      });
    });
    return { totalSeats, frontSeats, exitSeats, availableCount };
  }, [rows, unavailableSet, selectedSet]);

  const filteredRows = useMemo(() => {
    if (activeFilter === 'all') return rows;
    if (activeFilter === 'front') {
      return rows.filter((r) => r.cabinSection === 'front');
    }
    if (activeFilter === 'exit') {
      return rows.filter((r) => r.isExitRow);
    }
    if (activeFilter === 'selected') {
      return rows.filter((r) => r.seats.some((s) => selectedSet.has(s.seatId)));
    }
    if (activeFilter === 'available') {
      return rows.filter((r) =>
        r.seats.some((s) => !unavailableSet.has(s.seatId) && !selectedSet.has(s.seatId))
      );
    }
    return rows;
  }, [rows, activeFilter, selectedSet, unavailableSet]);

  const isSeatHighlightedOut = (seat) => {
    const isSel = selectedSet.has(seat.seatId);
    const isUnavail = unavailableSet.has(seat.seatId);
    if (activeFilter === 'available') return isSel || isUnavail;
    if (activeFilter === 'selected') return !isSel;
    if (activeFilter === 'front') return seat.cabinSection !== 'front';
    if (activeFilter === 'exit') return !seat.isExitRow;
    return false;
  };

  const handleSeatClick = (seat) => {
    if (unavailableSet.has(seat.seatId)) return;
    if (onToggleSeat) onToggleSeat(seat.seatId);
  };

  return (
    <div className={embedded ? 'space-y-4' : 'grid grid-cols-1 xl:grid-cols-12 gap-6'}>
      {/* Left / Main Cabin Fuselage Layout */}
      <div className={embedded ? 'space-y-4' : 'xl:col-span-8 space-y-4'}>
        <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-3.5 flex items-start gap-2.5 text-xs text-[#142B4A]">
          <Info className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-0.5">
            <p className="font-bold">
              Cabin Seat Preference Map ({airlineLabel} · {travelClass})
            </p>
            <p className="text-[#475569] leading-relaxed">
              Select up to <strong>{ticketCount}</strong> preferred seat
              {ticketCount === 1 ? '' : 's'} ({stats.totalSeats} map seats available).{' '}
              {unavailableSet.size === 0
                ? 'Live airline seat blocking is not connected, so all positions remain selectable as preferences.'
                : `${unavailableSet.size} seat position(s) marked unavailable.`}
            </p>
          </div>
        </div>

        {exceedsLimit && (
          <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-3 flex items-center justify-between gap-3 text-xs text-[#991B1B]">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                Selected seats (<strong>{selectedSeats.length}</strong>) exceed your{' '}
                <strong>{ticketCount}</strong> ticket count. Deselect {selectedSeats.length - ticketCount}{' '}
                seat(s) to proceed.
              </span>
            </div>
            {onClearSeats && (
              <Button type="button" variant="outline" size="sm" onClick={onClearSeats}>
                Clear All
              </Button>
            )}
          </div>
        )}

        {/* Interactive Preference Filter Controls + Legend */}
        <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#64748B] mr-1">
                <Filter className="w-3.5 h-3.5" aria-hidden="true" />
                Seat Controls:
              </span>
              {FILTER_TABS.map((tab) => {
                const count =
                  tab.id === 'all'
                    ? stats.totalSeats
                    : tab.id === 'available'
                    ? stats.availableCount
                    : tab.id === 'selected'
                    ? selectedSeats.length
                    : tab.id === 'front'
                    ? stats.frontSeats
                    : stats.exitSeats;
                const active = activeFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setActiveFilter(tab.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer tabular-nums ${
                      active
                        ? 'bg-[#2563EB] border-[#2563EB] text-[#FFFFFF] shadow-xs'
                        : 'bg-[#F8FAFC] border-[#CBD5E1] text-[#142B4A] hover:border-[#2563EB] hover:bg-[#EFF6FF]'
                    }`}
                  >
                    {tab.label} ({count})
                  </button>
                );
              })}
            </div>

            {selectedSeats.length > 0 && onClearSeats && (
              <button
                type="button"
                onClick={onClearSeats}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#64748B] hover:text-[#DC2626] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Clear Seats
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-[#F1F5F9] text-[11px] text-[#475569]">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="w-3.5 h-3.5 rounded border border-[#CBD5E1] bg-[#FFFFFF] inline-block" />
              Available
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="w-3.5 h-3.5 rounded border border-[#1D4ED8] bg-[#2563EB] inline-block" />
              Selected ({selectedSeats.length}/{ticketCount})
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="w-3.5 h-3.5 rounded border border-[#CBD5E1] bg-[#E2E8F0] inline-block" />
              Unavailable ({unavailableSet.size})
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="w-3.5 h-3.5 rounded border border-[#93C5FD] bg-[#EFF6FF] inline-block" />
              Front Cabin
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="w-3.5 h-3.5 rounded border border-[#F59E0B] bg-[#FFFBEB] inline-block" />
              Extra Legroom
            </span>
          </div>
        </div>

        {/* Fuselage Diagram */}
        <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:p-5 overflow-x-auto">
          <div className="min-w-[330px] max-w-md mx-auto">
            <div className="mx-auto w-36 h-11 rounded-t-full border-x-2 border-t-2 border-[#CBD5E1] bg-[#FFFFFF] flex flex-col items-center justify-center shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#142B4A]">
                Cockpit
              </span>
              <span className="text-[9px] text-[#64748B]">Nose Forward</span>
            </div>

            <div className="border-2 border-[#CBD5E1] rounded-2xl bg-[#FFFFFF] p-3.5 sm:p-4 shadow-xs max-h-[420px] overflow-y-auto space-y-1.5">
              <div className="grid grid-cols-7 gap-1.5 items-center text-center pb-2 border-b border-[#E2E8F0] sticky top-0 bg-[#FFFFFF] z-10">
                {['A', 'B', 'C'].map((col) => (
                  <span key={col} className="text-[11px] font-bold text-[#64748B]">
                    {col}
                  </span>
                ))}
                <span className="text-[10px] font-semibold text-[#94A3B8]">AISLE</span>
                {['D', 'E', 'F'].map((col) => (
                  <span key={col} className="text-[11px] font-bold text-[#64748B]">
                    {col}
                  </span>
                ))}
              </div>

              {filteredRows.length === 0 ? (
                <div className="py-10 text-center space-y-2 text-xs text-[#64748B]">
                  <p className="font-semibold text-[#172033]">
                    {activeFilter === 'selected'
                      ? 'No seats selected yet.'
                      : 'No seats match the active filter.'}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setActiveFilter('all')}
                  >
                    Show All Seats
                  </Button>
                </div>
              ) : (
                filteredRows.map(({ row, isExitRow, cabinSection, seats }) => {
                  const leftSeats = seats.slice(0, 3);
                  const rightSeats = seats.slice(3, 6);

                  const renderSeatButton = (seat) => {
                    const isSelected = selectedSet.has(seat.seatId);
                    const isUnavailable = unavailableSet.has(seat.seatId);
                    const dimmedByFilter = isSeatHighlightedOut(seat);
                    const disabled = isUnavailable || (!isSelected && seatLimitReached);

                    let btnStyle =
                      cabinSection === 'front'
                        ? 'bg-[#EFF6FF] border-[#93C5FD] text-[#142B4A] hover:border-[#2563EB] hover:bg-[#DBEAFE]'
                        : isExitRow
                        ? 'bg-[#FFFBEB] border-[#FCD34D] text-[#92400E] hover:border-[#D97706]'
                        : 'bg-[#FFFFFF] border-[#CBD5E1] text-[#172033] hover:border-[#2563EB] hover:bg-[#F8FAFC]';

                    if (isUnavailable) {
                      btnStyle =
                        'bg-[#E2E8F0] border-[#CBD5E1] text-[#94A3B8] line-through cursor-not-allowed';
                    } else if (isSelected) {
                      btnStyle =
                        'bg-[#2563EB] border-[#1D4ED8] text-[#FFFFFF] shadow-xs ring-2 ring-[#2563EB]/25';
                    } else if (disabled) {
                      btnStyle =
                        'bg-[#F1F5F9] border-[#E2E8F0] text-[#94A3B8] cursor-not-allowed opacity-70';
                    }

                    return (
                      <button
                        key={seat.seatId}
                        type="button"
                        disabled={disabled}
                        onClick={() => handleSeatClick(seat)}
                        title={`Seat ${seat.seatId} (${seat.positionLabel}${
                          isUnavailable ? ' · Unavailable' : isExitRow ? ' · Extra Legroom' : ''
                        })`}
                        aria-label={`Seat ${seat.seatId} ${seat.positionLabel}${
                          isUnavailable ? ' unavailable' : isSelected ? ' selected' : ' available'
                        }`}
                        className={`h-8 rounded-md border text-[11px] font-bold transition-all tabular-nums flex items-center justify-center ${btnStyle} ${
                          dimmedByFilter ? 'opacity-30' : ''
                        } ${disabled ? '' : 'cursor-pointer'}`}
                      >
                        {isSelected ? (
                          <Check className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
                        ) : (
                          seat.seatId
                        )}
                      </button>
                    );
                  };

                  return (
                    <React.Fragment key={row}>
                      {isExitRow && (
                        <div className="flex items-center justify-between px-2 py-1 my-1 rounded bg-[#FFFBEB] border border-[#FDE68A] text-[10px] font-bold text-[#92400E] uppercase tracking-wider">
                          <span>← Exit</span>
                          <span>Row {row} Extra Legroom</span>
                          <span>Exit →</span>
                        </div>
                      )}
                      <div className="grid grid-cols-7 gap-1.5 items-center">
                        {leftSeats.map(renderSeatButton)}
                        <div className="text-center text-[10px] font-bold text-[#94A3B8] tabular-nums">
                          {row}
                        </div>
                        {rightSeats.map(renderSeatButton)}
                      </div>
                    </React.Fragment>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Right / Bottom Seat Summary Panel */}
      <div className={embedded ? 'space-y-3' : 'xl:col-span-4 space-y-4'}>
        <div className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Armchair className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
              <h4 className="text-sm font-bold text-[#142B4A]">Selected Seat Numbers</h4>
            </div>
            <Badge variant={selectedSeats.length === ticketCount ? 'success' : 'info'} size="sm">
              {selectedSeats.length} / {ticketCount}
            </Badge>
          </div>

          <p className="text-xs text-[#64748B]">
            Choose up to {ticketCount} preferred seat{ticketCount === 1 ? '' : 's'} for your booking.
            Duplicate and unavailable selections are prevented automatically.
          </p>

          {selectedSeats.length > 0 ? (
            <div className="flex flex-wrap gap-1.5 max-h-44 overflow-y-auto p-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
              {selectedSeats.map((seatCode) => (
                <button
                  key={seatCode}
                  type="button"
                  onClick={() => onToggleSeat && onToggleSeat(seatCode)}
                  title={`Click to remove ${seatCode}`}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#2563EB] text-[#FFFFFF] text-xs font-bold tabular-nums hover:bg-[#1D4ED8] cursor-pointer"
                >
                  <span>{seatCode}</span>
                  <span className="text-[10px] opacity-80">×</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="p-3 rounded-lg bg-[#F8FAFC] border border-dashed border-[#CBD5E1] text-center text-xs text-[#64748B]">
              No seats selected yet.
            </div>
          )}

          {seatLimitReached && !exceedsLimit && (
            <div className="rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] px-3 py-2 text-[11px] font-medium text-[#166534]">
              All {ticketCount} seat slot{ticketCount === 1 ? '' : 's'} assigned. Click a selected seat to change it.
            </div>
          )}
        </div>

        {showNavigationFooter && (
          <div className="flex flex-col gap-2 pt-1">
            {onContinue && (
              <Button
                type="button"
                variant="primary"
                size="lg"
                fullWidth
                icon={ArrowRight}
                disabled={exceedsLimit}
                onClick={onContinue}
              >
                {continueLabel || `Continue to Fare Summary (${selectedSeats.length} Seat${selectedSeats.length === 1 ? '' : 's'})`}
              </Button>
            )}
            {onBack && (
              <Button
                type="button"
                variant="outline"
                fullWidth
                icon={ArrowLeft}
                onClick={onBack}
              >
                {backLabel}
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
