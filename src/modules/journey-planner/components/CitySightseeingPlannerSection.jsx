/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Car,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  Loader2,
  MapPin,
  Navigation,
  Plus,
  RefreshCw,
  Route,
  Sparkles,
  Star,
} from 'lucide-react';
import {
  discoverCityAttractions,
  resetPlacesCircuitBreaker,
} from '../../india-explorer/services/placesService';
import { formatMinutesText } from '../../india-explorer/services/routingService';

export default function CitySightseeingPlannerSection({
  validationResult,
  activeStopId,
  onChangeActiveStopId,
  selectedAttractionsByStopId = {},
  cityRoutesByStopId = {},
  cityPaceByStopId = {},
  cityOptimizingByStopId = {},
  cityRouteErrorByStopId = {},
  onToggleAttraction,
  onSetAttractionsForStop,
  onChangeCityPace,
  onOptimizeCityRoute,
}) {
  const cityWindows = validationResult?.cityWindows || [];
  const activeWindow =
    cityWindows.find((cw) => cw.stopId === activeStopId) || cityWindows[0] || null;

  const [discoveryByCityCode, setDiscoveryByCityCode] = useState({});
  const [loadingPlacesByCode, setLoadingPlacesByCode] = useState({});
  const [placesErrorByCode, setPlacesErrorByCode] = useState({});
  const [activeCategoryFilter, setActiveCategoryFilter] = useState('all');

  const activeCityCode = activeWindow?.cityCode || '';
  const activeHub = activeWindow?.hub || null;
  const activeDiscovery = activeCityCode ? discoveryByCityCode[activeCityCode] : null;
  const isLoadingPlaces = Boolean(activeCityCode && loadingPlacesByCode[activeCityCode]);
  const placesError = activeCityCode ? placesErrorByCode[activeCityCode] || '' : '';

  const loadPlacesForHub = async (hub, forceRefresh = false) => {
    if (!hub) return;
    setLoadingPlacesByCode((prev) => ({ ...prev, [hub.code]: true }));
    setPlacesErrorByCode((prev) => ({ ...prev, [hub.code]: '' }));
    try {
      const res = await discoverCityAttractions(hub, { forceRefresh });
      setDiscoveryByCityCode((prev) => ({ ...prev, [hub.code]: res }));
    } catch (err) {
      setPlacesErrorByCode((prev) => ({
        ...prev,
        [hub.code]:
          err?.message ||
          `Unable to discover Google Places attractions for ${hub.city}.`,
      }));
    } finally {
      setLoadingPlacesByCode((prev) => ({ ...prev, [hub.code]: false }));
    }
  };

  useEffect(() => {
    if (
      activeHub &&
      activeWindow?.availableHours > 0 &&
      !discoveryByCityCode[activeHub.code] &&
      !loadingPlacesByCode[activeHub.code] &&
      !placesErrorByCode[activeHub.code]
    ) {
      loadPlacesForHub(activeHub, false);
    }
    setActiveCategoryFilter('all');
  }, [activeHub?.code, activeWindow?.availableHours]);

  const loadedAttractions = activeDiscovery?.attractions || [];
  const visibleAttractions = useMemo(() => {
    if (activeCategoryFilter === 'all') return loadedAttractions;
    return loadedAttractions.filter((p) => p.categoryId === activeCategoryFilter);
  }, [loadedAttractions, activeCategoryFilter]);

  if (!activeWindow || !activeHub) {
    return null;
  }

  const selectedPicks = selectedAttractionsByStopId[activeWindow.stopId] || [];
  const selectedIdsSet = new Set(selectedPicks.map((p) => p.id));
  const cityRoute = cityRoutesByStopId[activeWindow.stopId] || null;
  const isOptimizing = Boolean(cityOptimizingByStopId[activeWindow.stopId]);
  const routeError = cityRouteErrorByStopId[activeWindow.stopId] || '';
  const pace = cityPaceByStopId[activeWindow.stopId] || 'balanced';
  const sequenceMap = new globalThis.Map();
  if (cityRoute?.itineraryStops) {
    cityRoute.itineraryStops.forEach((st) => sequenceMap.set(st.place.id, st.sequence));
  }

  const handleAutoPickRealistic = () => {
    if (!loadedAttractions.length) return;
    // Scale auto-pick count to available sightseeing hours so short windows aren't overloaded!
    const targetCount =
      activeWindow.availableHours <= 2
        ? 1
        : activeWindow.availableHours <= 4
          ? 2
          : activeWindow.availableHours <= 6
            ? 3
            : 4;

    const sorted = [...loadedAttractions].sort((a, b) => {
      const scoreA = (a.rating || 0) * Math.log10((a.userRatingCount || 10) + 10);
      const scoreB = (b.rating || 0) * Math.log10((b.userRatingCount || 10) + 10);
      return scoreB - scoreA;
    });
    const picks = [];
    const seenCats = new Set();
    for (const p of sorted) {
      if (picks.length >= targetCount) break;
      if (!seenCats.has(p.categoryId)) {
        seenCats.add(p.categoryId);
        picks.push(p);
      }
    }
    for (const p of sorted) {
      if (picks.length >= targetCount) break;
      if (!picks.some((x) => x.id === p.id)) picks.push(p);
    }
    onSetAttractionsForStop(activeWindow.stopId, picks);
  };

  return (
    <section
      aria-label="City-Wise Sightseeing Integration"
      className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm overflow-hidden"
    >
      {/* Header */}
      <div className="px-5 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] px-2.5 py-0.5 text-[11px] font-bold text-[#1D4ED8]">
            <Route className="w-3.5 h-3.5" aria-hidden="true" />
            Step 4 · City-Wise Sightseeing &amp; Road Route Optimizer
          </span>
          <h3 className="text-base sm:text-lg font-extrabold text-[#142B4A] mt-1">
            Select Attractions &amp; Optimize Local Sightseeing Per City
          </h3>
          <p className="text-xs text-[#64748B]">
            Reuses SKYBUDGET&apos;s Google Places attraction discovery and Phase 4 road routing (Google Routes v2 + OSRM) tailored to each city&apos;s available hours.
          </p>
        </div>

        {/* City Tabs across Journey Sequence */}
        <div className="flex flex-wrap gap-1.5">
          {cityWindows.map((cw) => {
            const active = cw.stopId === activeWindow.stopId;
            const hasRoute = Boolean(cityRoutesByStopId[cw.stopId]);
            const picksCount = (selectedAttractionsByStopId[cw.stopId] || []).length;
            return (
              <button
                key={cw.stopId}
                type="button"
                onClick={() => onChangeActiveStopId(cw.stopId)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? 'bg-[#142B4A] border-[#142B4A] text-[#FFFFFF] shadow-xs'
                    : hasRoute
                      ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#047857] hover:border-[#059669]'
                      : 'bg-[#FFFFFF] border-[#CBD5E1] text-[#142B4A] hover:border-[#2563EB]'
                }`}
              >
                <span>
                  #{cw.sequenceIndex + 1} {cw.cityName}
                </span>
                {hasRoute ? (
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                ) : picksCount > 0 ? (
                  <span className="rounded-full bg-[#2563EB] text-[#FFFFFF] px-1.5 text-[10px]">
                    {picksCount}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active City Time Window & Controls */}
      <div className="p-5 border-b border-[#E2E8F0] space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold text-[#FFFFFF]"
                style={{ backgroundColor: activeHub.accentHex }}
              >
                {activeHub.city} ({activeHub.code})
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#F1F5F9] border border-[#CBD5E1] px-2.5 py-0.5 text-[11px] font-bold text-[#142B4A]">
                <Clock className="w-3 h-3 text-[#2563EB]" aria-hidden="true" />
                {activeWindow.windowReason}
              </span>
            </div>
            <p className="text-xs text-[#475569]">
              Available local sightseeing budget: <strong>{activeWindow.availableHours} hours</strong> · Selected attractions:{' '}
              <strong>{selectedPicks.length}</strong>
            </p>
          </div>

          {activeWindow.availableHours > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={pace}
                onChange={(e) => onChangeCityPace(activeWindow.stopId, e.target.value)}
                aria-label={`Sightseeing pace for ${activeHub.city}`}
                className="rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 py-2 text-xs font-semibold text-[#142B4A]"
              >
                <option value="relaxed">Relaxed Family Pace</option>
                <option value="balanced">Balanced Pace</option>
                <option value="compact">Compact (Quick Visits)</option>
              </select>

              <button
                type="button"
                disabled={loadedAttractions.length === 0}
                onClick={handleAutoPickRealistic}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] hover:bg-[#EFF6FF] px-3 py-2 text-xs font-bold text-[#142B4A] cursor-pointer disabled:opacity-40"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#D97706]" aria-hidden="true" />
                Fit Picks to {activeWindow.availableHours}h Window
              </button>

              <button
                type="button"
                disabled={isOptimizing || selectedPicks.length === 0}
                onClick={() => onOptimizeCityRoute(activeWindow, pace)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:bg-[#94A3B8] px-4 py-2 text-xs font-bold text-[#FFFFFF] shadow-xs cursor-pointer disabled:cursor-not-allowed"
              >
                {isOptimizing ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    Optimizing {activeHub.code}...
                  </>
                ) : (
                  <>
                    <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                    {cityRoute ? `Recalculate ${activeHub.code} Route` : `Optimize ${activeHub.city} Route`}
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        {/* City-Specific Warnings */}
        {activeWindow.warnings?.map((w) => (
          <div
            key={w}
            className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3 text-xs font-semibold text-[#92400E] flex items-start gap-2"
          >
            <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" aria-hidden="true" />
            <span>{w}</span>
          </div>
        ))}

        {cityRoute?.summary?.exceedsTimeBudget && (
          <div className="rounded-xl border border-[#FECDD3] bg-[#FFF1F2] p-3 text-xs font-semibold text-[#BE123C] flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Time Budget Exceeded: These {cityRoute.summary.selectedAttractionsCount} stops take{' '}
              {formatMinutesText(cityRoute.summary.totalOverallMinutes)} (exceeding {activeHub.city}&apos;s{' '}
              {activeWindow.availableHours}-hour budget by{' '}
              {formatMinutesText(cityRoute.summary.exceededByMinutes)}). Remove 1+ attraction or allow another day.
            </span>
          </div>
        )}

        {routeError && (
          <div className="rounded-xl border border-[#FECDD3] bg-[#FFF1F2] p-3 text-xs font-semibold text-[#BE123C] flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{routeError}</span>
          </div>
        )}

        {/* Optimized City Route Summary Banner */}
        {cityRoute && (
          <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5]/60 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-extrabold text-[#047857] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                {activeHub.city} Sightseeing Route Ready ({cityRoute.segments.length} road legs · Provider: {cityRoute.routingProvider})
              </p>
              <div className="flex flex-wrap items-center gap-3 text-xs font-extrabold text-[#142B4A] tabular-nums">
                <span>{cityRoute.summary.totalRoadDistanceKm.toFixed(1)} km total road</span>
                <span>&bull;</span>
                <span>{formatMinutesText(cityRoute.summary.totalDrivingMinutes)} drive</span>
                <span>&bull;</span>
                <span>{formatMinutesText(cityRoute.summary.totalVisitMinutes)} sightseeing</span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
              {cityRoute.segments.map((seg) => (
                <div
                  key={`${seg.segmentIndex}-${seg.fromId}-${seg.toId}`}
                  className="rounded-lg bg-[#FFFFFF] border border-[#D1FAE5] px-3 py-2 text-[11px] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-[#142B4A] truncate">
                      Leg {seg.segmentIndex}: {seg.fromName} &rarr; {seg.toName}
                    </p>
                    <p className="text-[10px] text-[#64748B]">
                      {seg.departureTimeText} &rarr; {seg.arrivalTimeText} ·{' '}
                      {seg.kind === 'SIGHTSEEING' ? 'Sightseeing' : 'Airport Road Transfer'}
                    </p>
                  </div>
                  <div className="text-right shrink-0 font-extrabold text-[#0F766E] tabular-nums">
                    <p>{seg.distanceKm.toFixed(1)} km</p>
                    <p className="text-[10px] font-semibold">~{seg.durationMinutes}m</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Discovery List for Active City */}
      <div className="p-5 space-y-3">
        {activeWindow.availableHours <= 0 ? (
          <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-6 text-center text-xs text-[#64748B]">
            Local sightseeing is disabled or has 0 hours available before flight departure for{' '}
            <strong>{activeHub.city}</strong>. Enable Origin City Sightseeing or adjust departure date in Step 1.
          </div>
        ) : isLoadingPlaces ? (
          <div className="py-10 flex flex-col items-center justify-center gap-2 text-xs text-[#475569]">
            <Loader2 className="w-6 h-6 animate-spin text-[#2563EB]" aria-hidden="true" />
            <span>Discovering real {activeHub.city} attractions via Google Places API...</span>
          </div>
        ) : placesError ? (
          <div className="rounded-xl border border-[#FECDD3] bg-[#FFF1F2] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-[#BE123C]">
            <div className="space-y-0.5">
              <p className="font-bold">Google Places Discovery Error for {activeHub.city}</p>
              <p>{placesError}</p>
            </div>
            <button
              type="button"
              onClick={() => loadPlacesForHub(activeHub, true)}
              className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-[#FFFFFF] border border-[#FECDD3] px-3 py-1.5 font-bold text-[#BE123C] hover:bg-[#FFE4E6] cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Retry Places
            </button>
          </div>
        ) : (
          <>
            {activeDiscovery?.isFallback && (
              <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-[#92400E]">
                <div>
                  <p className="font-bold">
                    Google Places Circuit Breaker Active — Curated Landmarks Shown
                  </p>
                  <p className="text-[11px]">
                    {activeDiscovery.fallbackReason || 'Places API quota/network unavailable.'} Live Google ratings &amp; opening hours are marked unavailable; attraction selection &amp; road routing work normally.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    resetPlacesCircuitBreaker();
                    loadPlacesForHub(activeHub, true);
                  }}
                  className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-[#FFFFFF] border border-[#FCD34D] px-3 py-1.5 text-[11px] font-bold text-[#B45309] hover:bg-[#FEF3C7] cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" aria-hidden="true" />
                  Probe Recovery
                </button>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'all', label: `All (${loadedAttractions.length})` },
                  { id: 'heritage', label: 'Heritage' },
                  { id: 'temples', label: 'Temples' },
                  { id: 'museums', label: 'Museums' },
                  { id: 'nature', label: 'Parks & Nature' },
                  { id: 'family', label: 'Family' },
                  { id: 'popular', label: 'Popular' },
                ].map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCategoryFilter(cat.id)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-bold border transition-colors cursor-pointer ${
                      activeCategoryFilter === cat.id
                        ? 'bg-[#2563EB] border-[#2563EB] text-[#FFFFFF]'
                        : 'bg-[#F8FAFC] border-[#CBD5E1] text-[#475569] hover:border-[#2563EB]'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-[#64748B]">
                Showing {Math.min(visibleAttractions.length, 18)} of {visibleAttractions.length} attractions in {activeHub.city}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[420px] overflow-y-auto pr-1">
              {visibleAttractions.slice(0, 18).map((place) => {
                const picked = selectedIdsSet.has(place.id);
                const seqNum = sequenceMap.get(place.id) || null;
                return (
                  <div
                    key={place.id}
                    className={`rounded-xl border p-3.5 flex flex-col justify-between gap-2.5 transition-all ${
                      picked
                        ? 'border-[#2563EB] bg-[#EFF6FF]/60 ring-1 ring-[#93C5FD]'
                        : 'border-[#E2E8F0] bg-[#FFFFFF] hover:border-[#94A3B8]'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-extrabold text-[#142B4A] line-clamp-2">
                          {place.name}
                        </p>
                        {place.rating !== null && (
                          <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#B45309] shrink-0">
                            <Star className="w-3 h-3 fill-[#FBBF24] text-[#FBBF24]" aria-hidden="true" />
                            {place.rating.toFixed(1)}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] font-semibold text-[#2563EB]">
                        {place.categoryLabel}
                      </p>
                      <p className="text-[11px] text-[#64748B] line-clamp-2 flex items-start gap-1">
                        <MapPin className="w-3 h-3 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{place.formattedAddress}</span>
                      </p>
                    </div>

                    <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold text-[#475569] tabular-nums">
                        {place.distanceFromAirportKm !== null
                          ? `${place.distanceFromAirportKm} km from ${activeHub.code}`
                          : activeHub.code}
                      </span>

                      <button
                        type="button"
                        onClick={() => onToggleAttraction(activeWindow.stopId, place)}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer transition-colors ${
                          seqNum
                            ? 'bg-[#2563EB] text-[#FFFFFF]'
                            : picked
                              ? 'bg-[#0F766E] text-[#FFFFFF]'
                              : 'bg-[#FFFFFF] border border-[#CBD5E1] text-[#142B4A] hover:border-[#2563EB]'
                        }`}
                      >
                        {seqNum ? (
                          <>
                            <Car className="w-3 h-3" aria-hidden="true" />
                            Stop #{seqNum}
                          </>
                        ) : picked ? (
                          <>
                            <Check className="w-3 h-3" aria-hidden="true" />
                            Selected
                          </>
                        ) : (
                          <>
                            <Plus className="w-3 h-3" aria-hidden="true" />
                            Select Stop
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
