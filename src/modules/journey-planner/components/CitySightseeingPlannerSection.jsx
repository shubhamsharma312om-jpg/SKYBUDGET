/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Car,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ImageOff,
  Loader2,
  MapPin,
  Navigation,
  Plus,
  RefreshCw,
  Route,
  SlidersHorizontal,
  Sparkles,
  Star,
} from 'lucide-react';
import {
  discoverCityAttractions,
  resetPlacesCircuitBreaker,
} from '../../india-explorer/services/placesService';
import { ATTRACTION_CATEGORY_MAP } from '../../india-explorer/data/attractionCategories';
import { enrichAttractionsWithWikimediaPhotos } from '../../india-explorer/services/wikimediaService';
import { formatMinutesText } from '../../india-explorer/services/routingService';

function getAttractionMediaKey(cityCode, place) {
  const code = String(cityCode || 'IN').trim().toUpperCase();
  const identifier = place?.id
    ? String(place.id)
    : String(place?.name || '').toLowerCase().trim();
  return `${code}:${identifier}`;
}

function buildRecommendedAttractions(loadedAttractions, availableHours, pace = 'balanced') {
  if (!loadedAttractions.length) return [];
  const paceMultiplier = pace === 'compact' ? 1.25 : pace === 'relaxed' ? 0.8 : 1;
  const effectiveHours = availableHours * paceMultiplier;
  const targetCount =
    effectiveHours <= 2 ? 1 : effectiveHours <= 4 ? 2 : effectiveHours <= 6.5 ? 3 : 4;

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
  return picks;
}

function AttractionThumbnail({
  place,
  cityCode,
  cityName,
  wikimediaPhoto,
  photoLoading = false,
}) {
  const [imgFailed, setImgFailed] = useState(false);

  const googleUrl =
    place.hasGooglePhoto && place.photoUrl ? place.photoUrl : null;
  const wikiUrl = wikimediaPhoto?.photoUrl || null;
  const photoUrl = googleUrl || wikiUrl;

  useEffect(() => {
    setImgFailed(false);
  }, [cityCode, place.id, photoUrl]);

  const showRealPhoto = Boolean(photoUrl && !imgFailed);
  const isGoogle = Boolean(showRealPhoto && googleUrl);
  const isWikimedia = Boolean(showRealPhoto && !googleUrl && wikimediaPhoto);

  const catMeta = ATTRACTION_CATEGORY_MAP[place.categoryId] || {
    accentHex: '#2563EB',
    icon: MapPin,
  };
  const CatIcon = catMeta.icon || MapPin;

  const googleAttribution = isGoogle && place.photoAttributions?.[0]?.displayName
    ? `Photo: ${place.photoAttributions[0].displayName} (Google)`
    : undefined;

  return (
    <div className="relative w-24 h-24 rounded-xl overflow-hidden bg-[#0F2342] shrink-0 border border-[#CBD5E1]">
      {showRealPhoto ? (
        <img
          key={`${cityCode}:${place.id}:${photoUrl}`}
          src={photoUrl}
          alt={`${place.name} in ${cityName}`}
          title={googleAttribution}
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <div
          aria-label={photoLoading ? `Loading photo for ${place.name}` : `Category placeholder for ${place.name}`}
          className="w-full h-full flex flex-col items-center justify-center gap-1 px-1 text-center text-[#FFFFFF]/90"
          style={{
            background: `linear-gradient(135deg, #142B4A 0%, ${catMeta.accentHex}CC 100%)`,
          }}
        >
          {photoLoading ? (
            <Loader2 className="w-5 h-5 animate-spin text-[#E0F2FE]" aria-hidden="true" />
          ) : (
            <CatIcon className="w-5 h-5 text-[#F8FAFC]" aria-hidden="true" />
          )}
          <span className="inline-flex items-center gap-0.5 text-[9px] font-semibold text-[#E2E8F0]">
            {photoLoading ? (
              'Loading...'
            ) : (
              <>
                <ImageOff className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                No Photo
              </>
            )}
          </span>
        </div>
      )}

      {isWikimedia && (
        <span
          title={`${wikimediaPhoto.photographer} (${wikimediaPhoto.licenseName})`}
          className="absolute bottom-1 left-1 right-1 px-1 py-0.5 rounded bg-[#0F172A]/80 text-[9px] text-[#F8FAFC] truncate inline-flex items-center gap-0.5"
        >
          <Camera className="w-2.5 h-2.5 text-[#93C5FD] shrink-0" aria-hidden="true" />
          <span className="truncate">{wikimediaPhoto.photographer}</span>
        </span>
      )}
    </div>
  );
}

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
  const [wikimediaByKey, setWikimediaByKey] = useState({});
  const [wikimediaPendingKeys, setWikimediaPendingKeys] = useState(() => new Set());
  const [activeCategoryFilter, setActiveCategoryFilter] = useState('all');
  const [showCustomizeStops, setShowCustomizeStops] = useState(false);
  const [showRouteDetails, setShowRouteDetails] = useState(false);

  // Track which stops already received automatic initial recommendations so manual edits are never overridden
  const autoSuggestedStopsRef = useRef(new Set());
  // Track started Wikimedia attraction keys (`cityCode:placeId`) so each attraction resolves individually
  const wikimediaStartedKeysRef = useRef(new Set());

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
          `Unable to load attractions for ${hub.city}.`,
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
    setShowRouteDetails(false);
  }, [activeHub?.code, activeWindow?.availableHours]);

  const loadedAttractions = activeDiscovery?.attractions || [];

  // Automatic recommended picks when city attractions finish loading for an unedited stop
  useEffect(() => {
    if (!activeWindow || activeWindow.availableHours <= 0) return;
    if (loadedAttractions.length === 0) return;
    const stopId = activeWindow.stopId;
    if (autoSuggestedStopsRef.current.has(stopId)) return;

    const currentPicks = selectedAttractionsByStopId[stopId] || [];
    autoSuggestedStopsRef.current.add(stopId);
    if (currentPicks.length === 0) {
      const paceForStop = cityPaceByStopId[stopId] || 'balanced';
      const picks = buildRecommendedAttractions(
        loadedAttractions,
        activeWindow.availableHours,
        paceForStop
      );
      if (picks.length > 0) {
        onSetAttractionsForStop(stopId, picks);
      }
    }
  }, [activeWindow?.stopId, loadedAttractions.length]);

  const visibleAttractions = useMemo(() => {
    if (activeCategoryFilter === 'all') return loadedAttractions;
    return loadedAttractions.filter((p) => p.categoryId === activeCategoryFilter);
  }, [loadedAttractions, activeCategoryFilter]);

  const currentSelectedPicks = activeWindow
    ? selectedAttractionsByStopId[activeWindow.stopId] || []
    : [];

  // Progressive per-attraction Wikimedia Commons photo lookup keyed by cityCode + placeId
  useEffect(() => {
    if (!activeHub || !activeWindow || activeWindow.availableHours <= 0) return undefined;
    if (loadedAttractions.length === 0) return undefined;

    const targetHub = activeHub;
    const targetCode = targetHub.code;
    const prioritized = [...currentSelectedPicks, ...visibleAttractions, ...loadedAttractions];
    const orderedUnique = [];
    const seenIds = new Set();

    for (const item of prioritized) {
      if (!item?.id || seenIds.has(item.id)) continue;
      seenIds.add(item.id);
      if (item.hasGooglePhoto && item.photoUrl) continue;
      const mediaKey = getAttractionMediaKey(targetCode, item);
      if (wikimediaStartedKeysRef.current.has(mediaKey)) continue;
      orderedUnique.push(item);
    }

    if (orderedUnique.length === 0) return undefined;

    const controller = new AbortController();
    const queuedKeys = orderedUnique.map((p) => getAttractionMediaKey(targetCode, p));
    const unresolvedKeys = new Set(queuedKeys);
    queuedKeys.forEach((k) => wikimediaStartedKeysRef.current.add(k));

    setWikimediaPendingKeys((prev) => {
      const next = new Set(prev);
      queuedKeys.forEach((k) => next.add(k));
      return next;
    });

    enrichAttractionsWithWikimediaPhotos(orderedUnique, targetHub, {
      concurrency: 1,
      requestGapMs: 180,
      signal: controller.signal,
      onItemResolved: (placeId, photoMeta) => {
        const mediaKey = getAttractionMediaKey(targetCode, { id: placeId });
        unresolvedKeys.delete(mediaKey);
        if (controller.signal.aborted) return;
        setWikimediaByKey((prev) => ({
          ...prev,
          [mediaKey]: photoMeta || null,
        }));
        setWikimediaPendingKeys((prev) => {
          if (!prev.has(mediaKey)) return prev;
          const next = new Set(prev);
          next.delete(mediaKey);
          return next;
        });
      },
    }).catch(() => {});

    return () => {
      controller.abort();
      if (unresolvedKeys.size > 0) {
        unresolvedKeys.forEach((k) => wikimediaStartedKeysRef.current.delete(k));
        setWikimediaPendingKeys((prev) => {
          const next = new Set(prev);
          unresolvedKeys.forEach((k) => next.delete(k));
          return next;
        });
      }
    };
  }, [activeHub?.code, activeWindow?.availableHours, loadedAttractions, currentSelectedPicks, visibleAttractions]);

  if (!activeWindow || !activeHub) {
    return null;
  }

  const selectedPicks = currentSelectedPicks;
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
    const picks = buildRecommendedAttractions(
      loadedAttractions,
      activeWindow.availableHours,
      pace
    );
    autoSuggestedStopsRef.current.add(activeWindow.stopId);
    onSetAttractionsForStop(activeWindow.stopId, picks);
  };

  return (
    <section
      aria-label="City Sightseeing Planner"
      className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm overflow-hidden"
    >
      {/* Header & City Selector */}
      <div className="px-5 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] px-2.5 py-0.5 text-[11px] font-bold text-[#1D4ED8]">
            <Route className="w-3.5 h-3.5" aria-hidden="true" />
            Local Sightseeing
          </span>
          <h3 className="text-base sm:text-lg font-extrabold text-[#142B4A] mt-1">
            City Attractions &amp; Route Plan
          </h3>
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

      {/* Active City Controls */}
      <div className="p-5 border-b border-[#E2E8F0] space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold text-[#FFFFFF]"
              style={{ backgroundColor: activeHub.accentHex }}
            >
              {activeHub.city} ({activeHub.code})
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#F1F5F9] border border-[#CBD5E1] px-2.5 py-0.5 text-[11px] font-bold text-[#142B4A]">
              <Clock className="w-3 h-3 text-[#2563EB]" aria-hidden="true" />
              {activeWindow.availableHours}h available · {selectedPicks.length} selected
            </span>
          </div>

          {activeWindow.availableHours > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={pace}
                onChange={(e) => onChangeCityPace(activeWindow.stopId, e.target.value)}
                aria-label={`Sightseeing pace for ${activeHub.city}`}
                className="rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] px-2.5 py-2 text-xs font-semibold text-[#142B4A]"
              >
                <option value="relaxed">Relaxed Pace</option>
                <option value="balanced">Balanced Pace</option>
                <option value="compact">Compact Pace</option>
              </select>

              <button
                type="button"
                disabled={loadedAttractions.length === 0}
                onClick={handleAutoPickRealistic}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] hover:bg-[#EFF6FF] px-3 py-2 text-xs font-bold text-[#142B4A] cursor-pointer disabled:opacity-40"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#D97706]" aria-hidden="true" />
                Recommended for Me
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
                    Optimizing...
                  </>
                ) : (
                  <>
                    <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                    Optimize Route
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setShowCustomizeStops((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer transition-colors ${
                  showCustomizeStops
                    ? 'border-[#142B4A] bg-[#142B4A] text-[#FFFFFF]'
                    : 'border-[#CBD5E1] bg-[#FFFFFF] text-[#142B4A] hover:bg-[#F8FAFC]'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                {showCustomizeStops ? 'Hide Discovery List' : 'Customize Stops'}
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
              Selected stops take {formatMinutesText(cityRoute.summary.totalOverallMinutes)}, exceeding{' '}
              {activeHub.city}&apos;s {activeWindow.availableHours}h window by{' '}
              {formatMinutesText(cityRoute.summary.exceededByMinutes)}.
            </span>
          </div>
        )}

        {routeError && (
          <div className="rounded-xl border border-[#FECDD3] bg-[#FFF1F2] p-3 text-xs font-semibold text-[#BE123C] flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{routeError}</span>
          </div>
        )}

        {/* Compact Route Summary Banner with Expandable Road Legs */}
        {cityRoute && (
          <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5]/60 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs sm:text-sm font-extrabold text-[#047857] flex flex-wrap items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {activeHub.city} Sightseeing — {cityRoute.summary.selectedAttractionsCount} Attraction
                  {cityRoute.summary.selectedAttractionsCount === 1 ? '' : 's'} |{' '}
                  {cityRoute.summary.totalRoadDistanceKm.toFixed(1)} km | Approximately{' '}
                  {formatMinutesText(cityRoute.summary.totalDrivingMinutes)} driving
                </span>
              </p>

              <button
                type="button"
                onClick={() => setShowRouteDetails((prev) => !prev)}
                className="inline-flex items-center gap-1 rounded-lg bg-[#FFFFFF] border border-[#A7F3D0] px-2.5 py-1 text-[11px] font-bold text-[#047857] hover:bg-[#D1FAE5]/40 cursor-pointer"
              >
                {showRouteDetails ? (
                  <>
                    <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                    Hide Route Details
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                    View Route Details ({cityRoute.segments.length})
                  </>
                )}
              </button>
            </div>

            {showRouteDetails && (
              <div className="space-y-2 pt-2 border-t border-[#A7F3D0]">
                <p className="text-[11px] text-[#065F46] font-semibold">
                  Sightseeing time: {formatMinutesText(cityRoute.summary.totalVisitMinutes)} · Routing:{' '}
                  {cityRoute.routingProvider}
                </p>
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
                          {seg.kind === 'SIGHTSEEING' ? 'Sightseeing' : 'Airport Transfer'}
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
        )}
      </div>

      {/* Active City Sightseeing Content */}
      <div className="p-5 space-y-4">
        {activeWindow.availableHours <= 0 ? (
          <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-6 text-center text-xs text-[#64748B]">
            Sightseeing is disabled or has 0 hours available before flight departure for{' '}
            <strong>{activeHub.city}</strong>.
          </div>
        ) : isLoadingPlaces ? (
          <div className="py-10 flex flex-col items-center justify-center gap-2 text-xs text-[#475569]">
            <Loader2 className="w-6 h-6 animate-spin text-[#2563EB]" aria-hidden="true" />
            <span>Loading {activeHub.city} attractions...</span>
          </div>
        ) : placesError ? (
          <div className="rounded-xl border border-[#FECDD3] bg-[#FFF1F2] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-[#BE123C]">
            <div className="space-y-0.5">
              <p className="font-bold">Could not load attractions for {activeHub.city}</p>
              <p>{placesError}</p>
            </div>
            <button
              type="button"
              onClick={() => loadPlacesForHub(activeHub, true)}
              className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-[#FFFFFF] border border-[#FECDD3] px-3 py-1.5 font-bold text-[#BE123C] hover:bg-[#FFE4E6] cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Retry
            </button>
          </div>
        ) : (
          <>
            {/* Compact Selected Attractions Preview Strip (shown cleanly by default) */}
            {selectedPicks.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  Selected Attractions in {activeHub.city} ({selectedPicks.length})
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {selectedPicks.map((place) => {
                    const seqNum = sequenceMap.get(place.id) || null;
                    const mediaKey = getAttractionMediaKey(activeHub.code, place);
                    const wikiPhoto = wikimediaByKey[mediaKey] || null;
                    const photoLoading =
                      !(mediaKey in wikimediaByKey) && wikimediaPendingKeys.has(mediaKey);
                    return (
                      <div
                        key={`picked-${activeHub.code}-${place.id}`}
                        className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/40 p-3 flex items-start gap-3"
                      >
                        <AttractionThumbnail
                          place={place}
                          cityCode={activeHub.code}
                          cityName={activeHub.city}
                          wikimediaPhoto={wikiPhoto}
                          photoLoading={photoLoading}
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-extrabold text-[#142B4A] line-clamp-1">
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
                          {(place.description || place.formattedAddress) && (
                            <p className="text-[11px] text-[#64748B] line-clamp-2">
                              {place.description || place.formattedAddress}
                            </p>
                          )}
                          <div className="pt-1 flex items-center justify-between gap-2">
                            <span className="text-[10px] font-semibold text-[#475569] tabular-nums">
                              {place.distanceFromAirportKm !== null
                                ? `${place.distanceFromAirportKm} km from airport`
                                : activeHub.code}
                            </span>
                            <button
                              type="button"
                              onClick={() => onToggleAttraction(activeWindow.stopId, place)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#FFFFFF] border border-[#BFDBFE] px-2 py-1 text-[10px] font-bold text-[#1D4ED8] hover:bg-[#FEE2E2] hover:border-[#FECDD3] hover:text-[#BE123C] cursor-pointer transition-colors"
                            >
                              {seqNum ? (
                                <>
                                  <Car className="w-3 h-3" aria-hidden="true" />
                                  Stop #{seqNum} · Remove
                                </>
                              ) : (
                                <>
                                  <Check className="w-3 h-3" aria-hidden="true" />
                                  Selected · Remove
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Full Discovery Browser (Progressive Disclosure behind "Customize Stops") */}
            {(showCustomizeStops || selectedPicks.length === 0) && (
              <div className="space-y-3 pt-2 border-t border-[#E2E8F0]">
                {activeDiscovery?.isFallback && (
                  <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#92400E]">
                    <span className="font-semibold">
                      Showing curated landmarks for {activeHub.city}. Road routing and cost estimates work normally.
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        resetPlacesCircuitBreaker();
                        loadPlacesForHub(activeHub, true);
                      }}
                      className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-[#FFFFFF] border border-[#FCD34D] px-2.5 py-1 text-[11px] font-bold text-[#B45309] hover:bg-[#FEF3C7] cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" aria-hidden="true" />
                      Refresh Places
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
                      { id: 'nature', label: 'Nature' },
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
                    Showing {Math.min(visibleAttractions.length, 18)} of {visibleAttractions.length}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[440px] overflow-y-auto pr-1">
                  {visibleAttractions.slice(0, 18).map((place) => {
                    const picked = selectedIdsSet.has(place.id);
                    const seqNum = sequenceMap.get(place.id) || null;
                    const mediaKey = getAttractionMediaKey(activeHub.code, place);
                    const wikiPhoto = wikimediaByKey[mediaKey] || null;
                    const photoLoading =
                      !(mediaKey in wikimediaByKey) && wikimediaPendingKeys.has(mediaKey);
                    return (
                      <div
                        key={`${activeHub.code}-${place.id}`}
                        className={`rounded-xl border p-3 flex items-start gap-3 transition-all ${
                          picked
                            ? 'border-[#2563EB] bg-[#EFF6FF]/60 ring-1 ring-[#93C5FD]'
                            : 'border-[#E2E8F0] bg-[#FFFFFF] hover:border-[#94A3B8]'
                        }`}
                      >
                        <AttractionThumbnail
                          place={place}
                          cityCode={activeHub.code}
                          cityName={activeHub.city}
                          wikimediaPhoto={wikiPhoto}
                          photoLoading={photoLoading}
                        />
                        <div className="min-w-0 flex-1 flex flex-col justify-between gap-2">
                          <div className="space-y-0.5">
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-xs font-extrabold text-[#142B4A] line-clamp-1">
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
                              <span>{place.description || place.formattedAddress}</span>
                            </p>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-1">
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
                                  Select
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
