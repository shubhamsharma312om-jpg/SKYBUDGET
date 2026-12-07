/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  AlertTriangle,
  BedDouble,
  CalendarDays,
  Car,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Flag,
  Info,
  Loader2,
  Map as MapIcon,
  MapPin,
  Plane,
  RefreshCw,
  Route,
  Sparkles,
  Ticket,
  Trash2,
  Utensils,
} from 'lucide-react';
import { Button } from '../../../design-system';
import { formatDate, formatINR } from '../../../shared/utilities/formatters';
import { formatMinutesText } from '../../india-explorer/services/routingService';

const START_TIME_OPTIONS = [
  { value: 480, label: '08:00 AM' },
  { value: 540, label: '09:00 AM' },
  { value: 600, label: '10:00 AM' },
  { value: 660, label: '11:00 AM' },
  { value: 840, label: '02:00 PM' },
];

const PACE_OPTIONS = [
  { value: 'compact', label: 'Compact' },
  { value: 'balanced', label: 'Balanced' },
  { value: 'relaxed', label: 'Relaxed' },
];

function getScheduleFitBadge(status, label) {
  if (status === 'OPEN_MATCH' || status === 'LIKELY_OPEN') {
    return {
      cls: 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]',
      text: label || 'Verified Open',
    };
  }
  if (status === 'OUTSIDE_HOURS' || status === 'CLOSED_TODAY') {
    return {
      cls: 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]',
      text: label || 'Outside Opening Hours',
    };
  }
  return {
    cls: 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]',
    text: label || 'Hours Unverified',
  };
}

export default function JourneyTimelineSection({
  timelineDays = [],
  cityStartTimeByStopId = {},
  cityPaceByStopId = {},
  cityOptimizingByStopId = {},
  onSelectCityTab,
  onChangeCityStartTime,
  onChangeCityPace,
  onRecalculateCityItinerary,
  onAutoRedistributeCity,
  onMoveAttractionDay,
  onRemoveAttraction,
  onFocusCityOnMap,
}) {
  const totalStopsCount = timelineDays.reduce(
    (sum, d) => sum + (d.sightseeingStops?.length || 0),
    0
  );
  const totalRoadKm = timelineDays.reduce(
    (sum, d) => sum + (d.totalRoadDistanceKm || 0),
    0
  );

  return (
    <section
      id="intelligent-day-wise-itinerary"
      aria-label="Phase 10 Intelligent Day-Wise Itinerary"
      className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm p-5 sm:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 border-b border-[#E2E8F0] pb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F3FF] border border-[#DDD6FE] px-2.5 py-0.5 text-[11px] font-bold text-[#6D28D9]">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            Phase 10 · Intelligent Day-Wise Itinerary
          </span>
          <h3 className="text-base sm:text-lg font-extrabold text-[#142B4A] mt-1">
            Chronological Multi-City Schedule, Travel Legs &amp; Daily Expenditure
          </h3>
          <p className="text-xs text-[#64748B] mt-0.5">
            Integrates CatBoost flight estimates, road routes, opening hours, meal breaks, lodging check-ins, and interactive daily controls without inventing bookings or schedules.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-bold text-[#142B4A]">
            <CalendarDays className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
            {timelineDays.length} Day{timelineDays.length === 1 ? '' : 's'}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-bold text-[#142B4A]">
            <MapPin className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
            {totalStopsCount} Planned Stop{totalStopsCount === 1 ? '' : 's'}
          </span>
          {totalRoadKm > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-bold text-[#142B4A]">
              <Route className="w-3.5 h-3.5 text-[#7C3AED]" aria-hidden="true" />
              {totalRoadKm.toFixed(1)} km Road
            </span>
          )}
        </div>
      </div>

      {/* Empty State */}
      {timelineDays.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-6 text-center text-xs text-[#64748B]">
          Add cities and dates in the Journey Builder above to generate an intelligent day-wise itinerary.
        </div>
      ) : (
        <div className="space-y-5">
          {timelineDays.map((day) => {
            const dc = day.dailyCosts || {};
            const hasPartialCost =
              dc.hasUnavailableAirfare ||
              dc.hasUnavailableTransport ||
              dc.hasUnavailableTickets;
            const dayActiveMins =
              (day.totalDrivingMinutes || 0) + (day.totalVisitMinutes || 0);

            return (
              <article
                key={`${day.dayNumber}-${day.date}`}
                className="rounded-2xl border border-[#CBD5E1] bg-[#FFFFFF] shadow-xs overflow-hidden"
              >
                {/* Day Header Band */}
                <div className="px-4 sm:px-5 py-3.5 bg-[#F8FAFC] border-b border-[#E2E8F0] flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex items-center justify-center rounded-lg bg-[#142B4A] text-[#FFFFFF] text-xs font-extrabold px-2.5 py-1">
                      Day {day.dayNumber}
                    </span>
                    <span className="text-xs sm:text-sm font-bold text-[#142B4A]">
                      {day.date && day.date !== 'Unscheduled'
                        ? formatDate(day.date)
                        : 'Date Unscheduled'}
                    </span>
                    <span className="text-xs text-[#475569] font-semibold">
                      · {day.citiesLabel || 'Route Pending'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {dayActiveMins > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] px-2.5 py-1 text-[11px] font-semibold text-[#334155]">
                        <Car className="w-3 h-3 text-[#2563EB]" aria-hidden="true" />
                        {(day.totalRoadDistanceKm || 0).toFixed(1)} km ·{' '}
                        {formatMinutesText(dayActiveMins)} active
                      </span>
                    )}

                    <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-1 text-xs font-extrabold text-[#065F46]">
                      <span>Est. Day Cost: {formatINR(dc.totalDailyEstimate || 0)}</span>
                      {hasPartialCost && (
                        <span
                          title="One or more airfare, road transport, or attraction ticket items are not yet estimated or verified."
                          className="rounded bg-[#FEF3C7] text-[#92400E] px-1.5 py-0.5 text-[10px] font-bold"
                        >
                          Partial
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Daily Expenditure Micro-Strip */}
                <div className="px-4 sm:px-5 py-2 bg-[#FFFFFF] border-b border-[#F1F5F9] flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#64748B]">
                  <span>
                    Airfare:{' '}
                    <strong className="text-[#142B4A]">
                      {dc.airfare > 0
                        ? formatINR(dc.airfare)
                        : dc.hasUnavailableAirfare
                          ? 'Unavailable'
                          : '₹0'}
                    </strong>
                  </span>
                  <span>
                    Lodging Night:{' '}
                    <strong className="text-[#142B4A]">
                      {formatINR(dc.accommodation || 0)}
                    </strong>
                  </span>
                  <span>
                    Food:{' '}
                    <strong className="text-[#142B4A]">
                      {formatINR(dc.food || 0)}
                    </strong>
                  </span>
                  <span>
                    Local Transport:{' '}
                    <strong className="text-[#142B4A]">
                      {dc.transport > 0
                        ? formatINR(dc.transport)
                        : dc.hasUnavailableTransport
                          ? 'Unavailable'
                          : '₹0'}
                    </strong>
                  </span>
                  <span>
                    Entry Tickets:{' '}
                    <strong className="text-[#142B4A]">
                      {dc.tickets > 0
                        ? formatINR(dc.tickets)
                        : dc.hasUnavailableTickets
                          ? 'Not Available'
                          : '₹0'}
                    </strong>
                  </span>
                </div>

                {/* Day Warnings */}
                {day.warnings?.length > 0 && (
                  <div className="px-4 sm:px-5 pt-3 space-y-1.5">
                    {day.warnings.map((w, wIdx) => {
                      const isWarn = w.severity === 'warning';
                      return (
                        <div
                          key={`${wIdx}-${w.text}`}
                          className={`rounded-xl border px-3 py-2 text-[11px] flex items-start gap-2 ${
                            isWarn
                              ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]'
                              : 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1E3A8A]'
                          }`}
                        >
                          {isWarn ? (
                            <AlertTriangle
                              className="w-3.5 h-3.5 text-[#D97706] shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                          ) : (
                            <Info
                              className="w-3.5 h-3.5 text-[#2563EB] shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                          )}
                          <span>{w.text}</span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Chronological Events Stream */}
                <div className="p-4 sm:p-5 space-y-3">
                  {day.events.map((ev, evIdx) => {
                    if (ev.type === 'JOURNEY_START') {
                      return (
                        <div
                          key={`ev-${evIdx}`}
                          className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 flex items-start gap-3"
                        >
                          <div className="w-8 h-8 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center shrink-0">
                            <Flag className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-xs sm:text-sm font-bold text-[#142B4A]">
                                {ev.title}
                              </p>
                              <span className="text-[11px] font-semibold text-[#64748B]">
                                {ev.timeLabel}
                              </span>
                            </div>
                            <p className="text-xs text-[#64748B] mt-0.5">{ev.subtitle}</p>
                          </div>
                        </div>
                      );
                    }

                    if (ev.type === 'FLIGHT_LEG') {
                      const est = ev.estimate;
                      return (
                        <div
                          key={`ev-${evIdx}`}
                          className="rounded-xl border border-[#DDD6FE] bg-[#F5F3FF]/60 p-3 sm:p-3.5 flex items-start gap-3"
                        >
                          <div className="w-8 h-8 rounded-lg bg-[#7C3AED] text-[#FFFFFF] flex items-center justify-center shrink-0">
                            <Plane className="w-4 h-4" aria-hidden="true" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-xs sm:text-sm font-extrabold text-[#142B4A]">
                                {ev.title}
                              </p>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-[11px] font-semibold text-[#5B21B6]">
                                  {ev.timeLabel}
                                </span>
                                {est?.status === 'ESTIMATED' ? (
                                  <span className="rounded-md bg-[#FFFFFF] border border-[#C4B5FD] px-2 py-0.5 text-[11px] font-extrabold text-[#5B21B6]">
                                    CatBoost: {formatINR(est.totalFare)}
                                  </span>
                                ) : (
                                  <span className="rounded-md bg-[#FFFBEB] border border-[#FDE68A] px-2 py-0.5 text-[11px] font-bold text-[#92400E]">
                                    Airfare Unavailable
                                  </span>
                                )}
                              </div>
                            </div>
                            <p className="text-xs text-[#4C1D95] mt-0.5">{ev.subtitle}</p>
                          </div>
                        </div>
                      );
                    }

                    if (ev.type === 'MEAL_BREAK') {
                      return (
                        <div
                          key={`ev-${evIdx}`}
                          className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB]/60 p-3 flex items-start gap-3"
                        >
                          <div className="w-8 h-8 rounded-lg bg-[#FEF3C7] border border-[#FCD34D] flex items-center justify-center shrink-0">
                            <Utensils className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-xs font-bold text-[#92400E]">
                                {ev.title}
                              </p>
                              <span className="text-[11px] font-semibold text-[#B45309]">
                                {ev.timeLabel}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#78350F] mt-0.5">{ev.subtitle}</p>
                          </div>
                        </div>
                      );
                    }

                    if (ev.type === 'CITY_SIGHTSEEING') {
                      const stopId = ev.stopId;
                      const currentStartMin =
                        cityStartTimeByStopId[stopId] || ev.startTimeMinutes || 540;
                      const currentPace = cityPaceByStopId[stopId] || ev.pace || 'balanced';
                      const isOptimizing = Boolean(cityOptimizingByStopId[stopId]);

                      return (
                        <div
                          key={`ev-${evIdx}`}
                          className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/40 p-3.5 sm:p-4 space-y-3"
                        >
                          {/* City Sightseeing Header & Interactive Controls */}
                          <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center gap-1 rounded-md bg-[#2563EB] text-[#FFFFFF] px-2 py-0.5 text-[11px] font-bold">
                                  <Route className="w-3 h-3" aria-hidden="true" />
                                  {ev.cityCode}
                                </span>
                                <h4 className="text-xs sm:text-sm font-extrabold text-[#142B4A]">
                                  {ev.title}
                                </h4>
                                <span className="text-[11px] font-semibold text-[#1E40AF]">
                                  {ev.timeLabel}
                                </span>
                              </div>
                              <p className="text-[11px] text-[#475569] mt-0.5">{ev.subtitle}</p>
                            </div>

                            {/* Interactive Controls Toolbar */}
                            <div className="flex flex-wrap items-center gap-2">
                              {ev.dayOffset === 0 && onChangeCityStartTime && (
                                <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#334155]">
                                  <Clock className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                                  <span>Start:</span>
                                  <select
                                    aria-label={`Change start time for ${ev.cityName}`}
                                    value={currentStartMin}
                                    onChange={(e) =>
                                      onChangeCityStartTime(stopId, Number(e.target.value))
                                    }
                                    className="rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-2 py-1 text-[11px] font-bold text-[#142B4A]"
                                  >
                                    {START_TIME_OPTIONS.map((opt) => (
                                      <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                              )}

                              {onChangeCityPace && (
                                <select
                                  aria-label={`Change sightseeing pace for ${ev.cityName}`}
                                  value={currentPace}
                                  onChange={(e) => onChangeCityPace(stopId, e.target.value)}
                                  className="rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] px-2 py-1 text-[11px] font-bold text-[#142B4A]"
                                >
                                  {PACE_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                      Pace: {opt.label}
                                    </option>
                                  ))}
                                </select>
                              )}

                              {onRecalculateCityItinerary && ev.cityWindow && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="primary"
                                  icon={isOptimizing ? Loader2 : RefreshCw}
                                  disabled={isOptimizing}
                                  onClick={() =>
                                    onRecalculateCityItinerary(ev.cityWindow, currentPace)
                                  }
                                >
                                  {isOptimizing ? 'Recalculating...' : 'Recalculate'}
                                </Button>
                              )}

                              {ev.spanDays > 1 && onAutoRedistributeCity && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="secondary"
                                  onClick={() =>
                                    onAutoRedistributeCity(
                                      stopId,
                                      ev.routeResult,
                                      ev.spanDays
                                    )
                                  }
                                >
                                  Auto-Spread ({ev.spanDays}d)
                                </Button>
                              )}

                              {onSelectCityTab && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="secondary"
                                  icon={Compass}
                                  onClick={() => onSelectCityTab(stopId)}
                                >
                                  Add / Edit Attractions
                                </Button>
                              )}

                              {onFocusCityOnMap && ev.hub && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="secondary"
                                  icon={MapIcon}
                                  onClick={() => onFocusCityOnMap(ev.hub)}
                                >
                                  Show on Map
                                </Button>
                              )}
                            </div>
                          </div>

                          {/* Ordered Stops Inside This Day */}
                          <div className="space-y-2">
                            {(ev.dayStops || []).map((st) => {
                              const fitBadge = getScheduleFitBadge(
                                st.scheduleFitStatus,
                                st.scheduleFitLabel
                              );
                              return (
                                <div
                                  key={`${st.stopId}-${st.place.id}`}
                                  className="rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] p-3 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5"
                                >
                                  <div className="flex items-start gap-2.5 min-w-0">
                                    <span className="w-6 h-6 rounded-full bg-[#142B4A] text-[#FFFFFF] text-[11px] font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                                      {st.sequence}
                                    </span>
                                    <div className="min-w-0 space-y-1">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <p className="text-xs sm:text-sm font-bold text-[#142B4A]">
                                          {st.place.name}
                                        </p>
                                        {st.place.categoryLabel && (
                                          <span className="rounded bg-[#F1F5F9] px-1.5 py-0.5 text-[10px] font-semibold text-[#475569]">
                                            {st.place.categoryLabel}
                                          </span>
                                        )}
                                        <span
                                          className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${fitBadge.cls}`}
                                        >
                                          {fitBadge.text}
                                        </span>
                                      </div>

                                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#475569]">
                                        <span className="font-semibold text-[#1E40AF]">
                                          {st.arrivalTimeText} – {st.departureTimeText}
                                        </span>
                                        <span>· {st.visitDurationMinutes}m visit</span>
                                        <span>
                                          · +{Number(st.distanceKm || 0).toFixed(1)} km road (
                                          {formatMinutesText(st.driveMinutes || 0)} drive)
                                        </span>
                                        {st.ticketItem && (
                                          <span className="inline-flex items-center gap-1 font-semibold text-[#0F766E]">
                                            <Ticket className="w-3 h-3" aria-hidden="true" />
                                            {st.ticketItem.isAvailable
                                              ? st.ticketItem.groupTotal > 0
                                                ? formatINR(st.ticketItem.groupTotal)
                                                : 'Free (Verified)'
                                              : 'Ticket: Not Available'}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  </div>

                                  {/* Per-Stop Day Redistribution & Remove Controls */}
                                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                    {st.maxDaySpan > 1 && onMoveAttractionDay && (
                                      <div className="inline-flex items-center rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] p-0.5">
                                        <button
                                          type="button"
                                          title="Move to previous day in city stay"
                                          disabled={st.dayOffset <= 0}
                                          onClick={() =>
                                            onMoveAttractionDay(
                                              st.stopId,
                                              st.place.id,
                                              st.dayOffset - 1,
                                              st.maxDaySpan
                                            )
                                          }
                                          className="p-1 text-[#142B4A] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                                        >
                                          <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                                        </button>
                                        <span className="px-1.5 text-[10px] font-bold text-[#142B4A]">
                                          Stay Day {st.dayOffset + 1}/{st.maxDaySpan}
                                        </span>
                                        <button
                                          type="button"
                                          title="Move to next day in city stay"
                                          disabled={st.dayOffset >= st.maxDaySpan - 1}
                                          onClick={() =>
                                            onMoveAttractionDay(
                                              st.stopId,
                                              st.place.id,
                                              st.dayOffset + 1,
                                              st.maxDaySpan
                                            )
                                          }
                                          className="p-1 text-[#142B4A] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                                        >
                                          <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                                        </button>
                                      </div>
                                    )}

                                    {onRemoveAttraction && (
                                      <button
                                        type="button"
                                        title={`Remove ${st.place.name} from sightseeing list`}
                                        onClick={() => onRemoveAttraction(st.stopId, st.place)}
                                        className="inline-flex items-center gap-1 rounded-lg border border-[#FECACA] bg-[#FEF2F2] hover:bg-[#FEE2E2] px-2 py-1 text-[11px] font-bold text-[#B91C1C] cursor-pointer"
                                      >
                                        <Trash2 className="w-3 h-3" aria-hidden="true" />
                                        Remove
                                      </button>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    }

                    if (ev.type === 'CITY_SIGHTSEEING_PENDING') {
                      const stopId = ev.stopId;
                      const currentPace = cityPaceByStopId[stopId] || 'balanced';
                      const isOptimizing = Boolean(cityOptimizingByStopId[stopId]);
                      return (
                        <div
                          key={`ev-${evIdx}`}
                          className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                        >
                          <div>
                            <p className="text-xs sm:text-sm font-bold text-[#142B4A]">
                              {ev.title}
                            </p>
                            <p className="text-xs text-[#64748B] mt-0.5">{ev.subtitle}</p>
                            <p className="text-[11px] font-semibold text-[#2563EB] mt-1">
                              {ev.timeLabel}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {onSelectCityTab && (
                              <Button
                                type="button"
                                size="sm"
                                variant="secondary"
                                icon={Compass}
                                onClick={() => onSelectCityTab(stopId)}
                              >
                                Select Attractions
                              </Button>
                            )}
                            {ev.hasSelectedAttractions &&
                              onRecalculateCityItinerary &&
                              ev.cityWindow && (
                              <Button
                                type="button"
                                size="sm"
                                variant="primary"
                                icon={isOptimizing ? Loader2 : RefreshCw}
                                disabled={isOptimizing}
                                onClick={() =>
                                  onRecalculateCityItinerary(ev.cityWindow, currentPace)
                                }
                              >
                                {isOptimizing ? 'Optimizing...' : 'Optimize Route'}
                              </Button>
                            )}
                            {onFocusCityOnMap && ev.hub && (
                              <Button
                                type="button"
                                size="sm"
                                variant="secondary"
                                icon={MapIcon}
                                onClick={() => onFocusCityOnMap(ev.hub)}
                              >
                                Show on Map
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    }

                    if (ev.type === 'REST_PERIOD') {
                      return (
                        <div
                          key={`ev-${evIdx}`}
                          className="rounded-xl border border-[#CCFBF1] bg-[#F0FDFA]/70 p-3 flex items-start gap-3"
                        >
                          <div className="w-8 h-8 rounded-lg bg-[#FFFFFF] border border-[#99F6E4] flex items-center justify-center shrink-0">
                            <BedDouble className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-xs font-bold text-[#134E4A]">
                                {ev.title}
                              </p>
                              <span className="text-[11px] font-semibold text-[#0F766E]">
                                {ev.timeLabel}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#115E59] mt-0.5">{ev.subtitle}</p>
                          </div>
                        </div>
                      );
                    }

                    return null;
                  })}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
