import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Car,
  CheckCircle2,
  Clock,
  Compass,
  Info,
  Loader2,
  MapPin,
  Navigation,
  PlaneLanding,
  PlaneTakeoff,
  RefreshCw,
  Route,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { formatMinutesText } from '../services/routingService';

const START_TIME_OPTIONS = [
  { value: 480, label: '08:00 AM' },
  { value: 540, label: '09:00 AM' },
  { value: 600, label: '10:00 AM' },
  { value: 660, label: '11:00 AM' },
];

const MAX_HOURS_OPTIONS = [
  { value: 4, label: '4 Hours' },
  { value: 6, label: '6 Hours' },
  { value: 8, label: '8 Hours' },
  { value: 10, label: '10 Hours' },
  { value: 12, label: '12 Hours' },
];

const PACE_OPTIONS = [
  { value: 'relaxed', label: 'Relaxed (Family Pace)' },
  { value: 'balanced', label: 'Balanced' },
  { value: 'compact', label: 'Compact (Quick Stops)' },
];

function getScheduleBadgeClasses(status) {
  if (status === 'WITHIN_HOURS') {
    return 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]';
  }
  if (status === 'CLOSES_SOON') {
    return 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]';
  }
  if (status === 'OUTSIDE_HOURS' || status === 'CLOSED_TODAY') {
    return 'bg-[#FFF1F2] text-[#BE123C] border-[#FECDD3]';
  }
  return 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]';
}

export default function RouteOptimizerPanel({
  cityHub,
  attractionsCount = 0,
  selectedRoutePlaces = [],
  routeResult = null,
  routeDirty = false,
  optimizing = false,
  routeError = '',
  selectedSegmentIndex = null,
  startTimeMinutes = 540,
  maxHours = 8,
  pace = 'balanced',
  onChangeStartTime,
  onChangeMaxHours,
  onChangePace,
  onTogglePlace,
  onQuickSelectSample,
  onClearSelection,
  onOptimizeRoute,
  onSelectSegment,
  onFocusStop,
}) {
  const sequenceById = React.useMemo(() => {
    const map = new globalThis.Map();
    if (routeResult?.itineraryStops) {
      routeResult.itineraryStops.forEach((stop) => {
        map.set(stop.place.id, stop.sequence);
      });
    }
    return map;
  }, [routeResult]);

  const stopById = React.useMemo(() => {
    const map = new globalThis.Map();
    if (routeResult?.itineraryStops) {
      routeResult.itineraryStops.forEach((stop) => {
        map.set(stop.place.id, stop);
      });
    }
    return map;
  }, [routeResult]);

  const isApproxFallback =
    routeResult?.dataStatus === 'APPROXIMATE_FALLBACK';

  return (
    <section
      aria-label="Intelligent Sightseeing Route Optimizer"
      className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm overflow-hidden"
    >
      {/* Header Bar */}
      <div className="px-5 py-4 bg-gradient-to-r from-[#142B4A] via-[#1B3A63] to-[#0F4C5C] text-[#FFFFFF] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFFFFF]/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#E0F2FE]">
              <Route className="w-3.5 h-3.5" aria-hidden="true" />
              Sightseeing Route Optimizer
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#10B981]/20 border border-[#34D399]/30 px-2.5 py-0.5 text-[11px] font-semibold text-[#D1FAE5]">
              <Car className="w-3 h-3" aria-hidden="true" />
              Local Road Transport ({cityHub.code} Loop)
            </span>
          </div>
          <h2 className="text-lg sm:text-xl font-bold tracking-tight">
            {cityHub.name} ({cityHub.code}) Round-Trip Sightseeing Planner
          </h2>
          <p className="text-xs text-[#CBD5E1] max-w-3xl">
            Plans an intelligent sightseeing sequence starting at{' '}
            <strong className="text-[#FFFFFF]">{cityHub.name}</strong>, visiting selected{' '}
            {cityHub.city} attractions with verified opening-hour awareness and minimal backtracking,
            and returning to the airport for departure.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {attractionsCount > 0 && (
            <button
              type="button"
              onClick={onQuickSelectSample}
              disabled={optimizing}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFFFFF]/12 hover:bg-[#FFFFFF]/20 border border-[#FFFFFF]/20 px-3 py-2 text-xs font-semibold text-[#FFFFFF] transition-colors disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#FDE047]" aria-hidden="true" />
              Auto-Pick Top 4
            </button>
          )}
          {selectedRoutePlaces.length > 0 && (
            <button
              type="button"
              onClick={onClearSelection}
              disabled={optimizing}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFFFFF]/10 hover:bg-[#FFFFFF]/20 border border-[#FFFFFF]/20 px-3 py-2 text-xs font-semibold text-[#FECDD3] transition-colors disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              Clear ({selectedRoutePlaces.length})
            </button>
          )}
          <button
            type="button"
            onClick={() => onOptimizeRoute(Boolean(routeResult))}
            disabled={optimizing || selectedRoutePlaces.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:bg-[#64748B] px-4 py-2 text-xs font-bold text-[#FFFFFF] shadow-sm transition-colors disabled:cursor-not-allowed"
          >
            {optimizing ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                Optimizing Road Route...
              </>
            ) : routeResult && routeDirty ? (
              <>
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                Recalculate Route
              </>
            ) : routeResult ? (
              <>
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                Recalculate Route
              </>
            ) : (
              <>
                <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                Optimize Sightseeing Route
              </>
            )}
          </button>
        </div>
      </div>

      {/* Controls & Selected Attractions Row */}
      <div className="p-5 border-b border-[#E2E8F0] bg-[#F8FAFC] space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="block">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-[#64748B] mb-1">
              Airport Pickup / Start Time
            </span>
            <select
              value={startTimeMinutes}
              onChange={(e) => onChangeStartTime(Number(e.target.value))}
              className="w-full rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-2 text-xs font-semibold text-[#142B4A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            >
              {START_TIME_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-[#64748B] mb-1">
              Available Sightseeing Window
            </span>
            <select
              value={maxHours}
              onChange={(e) => onChangeMaxHours(Number(e.target.value))}
              className="w-full rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-2 text-xs font-semibold text-[#142B4A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            >
              {MAX_HOURS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-[#64748B] mb-1">
              Sightseeing Pace
            </span>
            <select
              value={pace}
              onChange={(e) => onChangePace(e.target.value)}
              className="w-full rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-2 text-xs font-semibold text-[#142B4A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            >
              {PACE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Selected Attractions Chips */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-bold text-[#142B4A]">
              Selected Attractions ({selectedRoutePlaces.length})
            </span>
            <span className="text-[11px] text-[#64748B]">
              Use &ldquo;+ Add to Route&rdquo; on attraction cards below or click &ldquo;Auto-Pick Top 4&rdquo;.
            </span>
          </div>

          {selectedRoutePlaces.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#FFFFFF] px-4 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-start gap-2.5 text-xs text-[#475569]">
                <Compass className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-[#142B4A]">
                    No attractions selected yet for {cityHub.city}.
                  </p>
                  <p className="text-[#64748B]">
                    Select 1 or more attractions to build a complete road itinerary starting and ending at {cityHub.name}.
                  </p>
                </div>
              </div>
              {attractionsCount > 0 && (
                <button
                  type="button"
                  onClick={onQuickSelectSample}
                  className="shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8] px-3 py-1.5 text-xs font-bold transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  Select Top 4 {cityHub.city} Stops
                </button>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {selectedRoutePlaces.map((place) => {
                const seq = sequenceById.get(place.id);
                return (
                  <span
                    key={place.id}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#FFFFFF] border border-[#CBD5E1] pl-2 pr-1.5 py-1 text-xs font-semibold text-[#142B4A] shadow-xs"
                  >
                    {seq ? (
                      <span className="w-5 h-5 rounded-full bg-[#2563EB] text-[#FFFFFF] text-[10px] font-extrabold inline-flex items-center justify-center">
                        {seq}
                      </span>
                    ) : (
                      <MapPin className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
                    )}
                    <span className="max-w-[200px] truncate">{place.name}</span>
                    <button
                      type="button"
                      onClick={() => onTogglePlace(place)}
                      aria-label={`Remove ${place.name} from route`}
                      className="rounded-full p-0.5 text-[#64748B] hover:text-[#BE123C] hover:bg-[#FFF1F2] transition-colors"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </span>
                );
              })}
            </div>
          )}

          {selectedRoutePlaces.length === 1 && (
            <p className="mt-2 text-[11px] font-medium text-[#0F766E] flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              Single-attraction loop ready: optimizing will calculate {cityHub.code} Airport &rarr;{' '}
              {selectedRoutePlaces[0].name} &rarr; {cityHub.code} Airport.
            </p>
          )}
        </div>
      </div>

      {/* Dirty Prompt / Error / Provider Notices */}
      {routeDirty && routeResult && !optimizing && (
        <div className="px-5 py-2.5 bg-[#FFFBEB] border-b border-[#FDE68A] text-xs text-[#92400E] flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0" aria-hidden="true" />
            Attractions or schedule preferences changed since last optimization.
          </span>
          <button
            type="button"
            onClick={() => onOptimizeRoute(true)}
            className="inline-flex items-center gap-1 rounded-lg bg-[#D97706] hover:bg-[#B45309] px-3 py-1 text-[11px] font-bold text-[#FFFFFF] transition-colors"
          >
            <RefreshCw className="w-3 h-3" aria-hidden="true" />
            Recalculate Now
          </button>
        </div>
      )}

      {routeError && (
        <div className="px-5 py-3 bg-[#FFF1F2] border-b border-[#FECDD3] text-xs text-[#BE123C] flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-bold">Route optimization could not complete</p>
            <p>{routeError}</p>
          </div>
        </div>
      )}

      {routeResult?.primaryProviderNotice && (
        <div
          className={`px-5 py-2.5 border-b text-xs flex items-start gap-2 ${
            isApproxFallback
              ? 'bg-[#FFF1F2] border-[#FECDD3] text-[#9F1239]'
              : 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
          }`}
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <span className="font-bold">
              {isApproxFallback ? 'Live Road Routing Unavailable: ' : 'Fallback Routing Active: '}
            </span>
            <span>{routeResult.primaryProviderNotice}</span>
          </div>
        </div>
      )}

      {/* Computed Route Summary + Segment Timeline */}
      {routeResult && (
        <div className="p-5 space-y-5">
          {/* Provider & Honesty Metadata Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0]">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold border ${
                  isApproxFallback
                    ? 'bg-[#FFF1F2] text-[#BE123C] border-[#FECDD3]'
                    : 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]'
                }`}
              >
                {isApproxFallback ? (
                  <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                {isApproxFallback ? 'Approximate Fallback (No Live Road Geometry)' : 'Live Road Route'}
              </span>

              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] px-3 py-1 text-[11px] font-bold text-[#1D4ED8]">
                <Navigation className="w-3 h-3" aria-hidden="true" />
                Provider: {routeResult.routingProvider}
              </span>

              <span className="inline-flex items-center gap-1 rounded-full bg-[#F1F5F9] border border-[#CBD5E1] px-2.5 py-1 text-[11px] font-semibold text-[#475569]">
                Matrix:{' '}
                {routeResult.orderingMatrixSource === 'OSRM_ROAD_MATRIX'
                  ? 'OSRM Road Distance Matrix'
                  : 'Straight-Line Ordering Fallback'}
              </span>
            </div>

            <span className="text-[11px] text-[#64748B]">
              Local ground transport plan &bull; Flights managed separately in SKYBUDGET Booking
            </span>
          </div>

          {/* Route Summary KPI Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                Attractions
              </p>
              <p className="text-lg font-extrabold text-[#142B4A] mt-0.5 tabular-nums">
                {routeResult.summary.selectedAttractionsCount} Stops
              </p>
              <p className="text-[11px] text-[#64748B] truncate">
                {routeResult.config.startTimeText} – {routeResult.config.endTimeText}
              </p>
            </div>

            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                {isApproxFallback ? 'Approx. Distance' : 'Total Road Distance'}
              </p>
              <p className="text-lg font-extrabold text-[#2563EB] mt-0.5 tabular-nums">
                {routeResult.summary.totalRoadDistanceKm.toFixed(1)} km
              </p>
              <p className="text-[11px] text-[#64748B]">
                Full {routeResult.cityCode} round trip
              </p>
            </div>

            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                Est. Driving Time
              </p>
              <p className="text-lg font-extrabold text-[#0F766E] mt-0.5 tabular-nums">
                {formatMinutesText(routeResult.summary.totalDrivingMinutes)}
              </p>
              <p className="text-[11px] text-[#64748B]">
                Traffic-aware road estimate
              </p>
            </div>

            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                Sightseeing Time
              </p>
              <p className="text-lg font-extrabold text-[#142B4A] mt-0.5 tabular-nums">
                {formatMinutesText(routeResult.summary.totalVisitMinutes)}
              </p>
              <p className="text-[11px] text-[#64748B] capitalize">
                {routeResult.config.pace} family pace
              </p>
            </div>

            <div
              className={`rounded-xl border p-3 ${
                routeResult.summary.exceedsTimeBudget
                  ? 'bg-[#FFFBEB] border-[#FDE68A]'
                  : 'bg-[#F8FAFC] border-[#E2E8F0]'
              }`}
            >
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                Total Trip Duration
              </p>
              <p
                className={`text-lg font-extrabold mt-0.5 tabular-nums ${
                  routeResult.summary.exceedsTimeBudget ? 'text-[#B45309]' : 'text-[#142B4A]'
                }`}
              >
                {formatMinutesText(routeResult.summary.totalOverallMinutes)}
              </p>
              <p className="text-[11px] text-[#64748B]">
                {routeResult.summary.exceedsTimeBudget
                  ? `Exceeds ${routeResult.config.maxHours}h by ${formatMinutesText(routeResult.summary.exceededByMinutes)}`
                  : `Fits inside ${routeResult.config.maxHours}h budget`}
              </p>
            </div>

            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                Airport Return Leg
              </p>
              <p className="text-lg font-extrabold text-[#142B4A] mt-0.5 tabular-nums">
                {routeResult.summary.returnToAirportDistanceKm.toFixed(1)} km
              </p>
              <p className="text-[11px] text-[#64748B] truncate" title={routeResult.summary.finalDestination}>
                {formatMinutesText(routeResult.summary.returnToAirportDurationMinutes)} from{' '}
                {routeResult.summary.finalDestination}
              </p>
            </div>
          </div>

          {/* Segment-by-Segment Itinerary Timeline */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#142B4A] flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                Complete {cityHub.code} Round-Trip Itinerary ({routeResult.segments.length} Road Legs)
              </h3>
              <span className="text-[11px] text-[#64748B]">
                Click any road leg below to highlight it on the map.
              </span>
            </div>

            <div className="space-y-2.5">
              {routeResult.segments.map((segment) => {
                const isSelectedSegment = segment.segmentIndex === selectedSegmentIndex;
                const isAirportLeg =
                  segment.kind === 'AIRPORT_TRANSFER' || segment.kind === 'AIRPORT_RETURN';
                const arrivalStop =
                  segment.kind !== 'AIRPORT_RETURN' ? stopById.get(segment.toId) : null;

                return (
                  <div key={`${segment.segmentIndex}-${segment.fromId}-${segment.toId}`} className="space-y-2">
                    {/* Driving Segment Card */}
                    <button
                      type="button"
                      onClick={() => onSelectSegment && onSelectSegment(segment)}
                      className={`w-full text-left rounded-xl border p-3.5 transition-all flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
                        isSelectedSegment
                          ? 'bg-[#FFFBEB] border-[#D97706] ring-2 ring-[#FDE68A]'
                          : isAirportLeg
                            ? 'bg-[#F0FDFA] border-[#99F6E4] hover:border-[#0F766E]'
                            : 'bg-[#F8FAFC] border-[#E2E8F0] hover:border-[#2563EB]'
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <span
                          className={`mt-0.5 inline-flex items-center justify-center w-7 h-7 rounded-lg shrink-0 ${
                            segment.kind === 'AIRPORT_TRANSFER'
                              ? 'bg-[#0F766E] text-[#FFFFFF]'
                              : segment.kind === 'AIRPORT_RETURN'
                                ? 'bg-[#142B4A] text-[#FFFFFF]'
                                : 'bg-[#2563EB] text-[#FFFFFF]'
                          }`}
                        >
                          {segment.kind === 'AIRPORT_TRANSFER' ? (
                            <PlaneLanding className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : segment.kind === 'AIRPORT_RETURN' ? (
                            <PlaneTakeoff className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <Car className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                        </span>

                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                            <span>Leg {segment.segmentIndex}</span>
                            <span>&bull;</span>
                            <span
                              className={
                                isAirportLeg ? 'text-[#0F766E]' : 'text-[#2563EB]'
                              }
                            >
                              {segment.kind === 'AIRPORT_TRANSFER'
                                ? 'Airport Pickup Transfer'
                                : segment.kind === 'AIRPORT_RETURN'
                                  ? 'Return to Airport'
                                  : 'Sightseeing Road Leg'}
                            </span>
                            <span>&bull;</span>
                            <span>{segment.departureTimeText} &rarr; {segment.arrivalTimeText}</span>
                          </div>

                          <p className="text-xs sm:text-sm font-bold text-[#142B4A] flex flex-wrap items-center gap-1.5">
                            <span className="truncate">{segment.fromName}</span>
                            <ArrowRight className="w-3.5 h-3.5 text-[#64748B] shrink-0" aria-hidden="true" />
                            <span className="truncate">{segment.toName}</span>
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap sm:flex-col sm:items-end gap-1.5 shrink-0">
                        <div className="inline-flex items-center gap-2 text-xs font-extrabold text-[#142B4A] tabular-nums">
                          <span>
                            {segment.distanceKm.toFixed(1)} km{' '}
                            {segment.dataStatus === 'APPROXIMATE_FALLBACK' ? '(approx.)' : 'road'}
                          </span>
                          <span className="text-[#CBD5E1]">|</span>
                          <span className="text-[#0F766E]">
                            ~{formatMinutesText(segment.durationMinutes)}
                          </span>
                        </div>
                        <span className="text-[10px] font-semibold text-[#64748B]">
                          {segment.hasGeometry ? 'Click to focus route polyline' : segment.routingProvider}
                        </span>
                      </div>
                    </button>

                    {/* Destination Sightseeing Stop Card (for non-airport arrival stops) */}
                    {arrivalStop && (
                      <div className="ml-4 sm:ml-9 rounded-xl bg-[#FFFFFF] border border-[#E2E8F0] p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <span className="w-7 h-7 rounded-full bg-[#142B4A] text-[#FFFFFF] text-xs font-extrabold inline-flex items-center justify-center shrink-0">
                            {arrivalStop.sequence}
                          </span>
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => onFocusStop && onFocusStop(arrivalStop.place)}
                                className="text-sm font-bold text-[#142B4A] hover:text-[#2563EB] transition-colors text-left"
                              >
                                {arrivalStop.place.name}
                              </button>
                              <span
                                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${getScheduleBadgeClasses(
                                  arrivalStop.scheduleFitStatus
                                )}`}
                              >
                                {arrivalStop.scheduleFitLabel}
                              </span>
                            </div>
                            <p className="text-xs text-[#475569] flex flex-wrap items-center gap-2">
                              <span className="inline-flex items-center gap-1 font-semibold text-[#142B4A]">
                                <Clock className="w-3 h-3 text-[#2563EB]" aria-hidden="true" />
                                Visit: {arrivalStop.arrivalTimeText} – {arrivalStop.departureTimeText} (
                                {formatMinutesText(arrivalStop.visitDurationMinutes)})
                              </span>
                              <span className="text-[#CBD5E1]">&bull;</span>
                              <span>
                                {arrivalStop.openingHoursVerified
                                  ? `Hours: ${arrivalStop.openingHoursLabel}`
                                  : 'Opening hours not verified via Places API'}
                              </span>
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onFocusStop && onFocusStop(arrivalStop.place)}
                          className="self-start sm:self-center shrink-0 inline-flex items-center gap-1 rounded-lg bg-[#F1F5F9] hover:bg-[#E2E8F0] px-2.5 py-1.5 text-[11px] font-bold text-[#142B4A] transition-colors"
                        >
                          <MapPin className="w-3 h-3 text-[#2563EB]" aria-hidden="true" />
                          Inspect Stop
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
