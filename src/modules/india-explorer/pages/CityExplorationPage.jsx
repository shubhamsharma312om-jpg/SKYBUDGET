/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  APIProvider,
  APILoadingStatus,
  InfoWindow,
  Map,
  useApiLoadingStatus,
  useMap,
} from '@vis.gl/react-google-maps';
import {
  ArrowLeft,
  Compass,
  Plane,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Layers,
  Info,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Notification,
  SkeletonCard,
} from '../../../design-system';
import {
  INDIA_AIRPORT_HUBS,
  MAP_TYPE_OPTIONS,
} from '../indiaAirportsData';
import { ATTRACTION_CATEGORIES } from '../data/attractionCategories';
import {
  discoverCityAttractions,
  resetPlacesCircuitBreaker,
  searchCityAttractionsByText,
} from '../services/placesService';
import { getActiveGoogleMapsApiKey } from '../services/mapsKeyConfig';
import { enrichAttractionsWithWikimediaPhotos } from '../services/wikimediaService';
import {
  optimizeSightseeingRoute,
  formatMinutesText,
} from '../services/routingService';
import CityAirportMarker from '../components/CityAirportMarker';
import AttractionMapMarker from '../components/AttractionMapMarker';
import AttractionCategoryFilter from '../components/AttractionCategoryFilter';
import CityAttractionCard from '../components/CityAttractionCard';
import AttractionDetailsPanel from '../components/AttractionDetailsPanel';
import RoutePolylinesOverlay from '../components/RoutePolylinesOverlay';
import RouteOptimizerPanel from '../components/RouteOptimizerPanel';

function CityMapCanvas({
  cityHub,
  attractions,
  selectedPlace,
  selectedRouteIdsSet,
  routeSequenceById,
  routeResult,
  selectedSegment,
  mapTypeId,
  focusRequest,
  onSelectPlace,
  onSelectSegment,
  onApiStatusChange,
  authFailureMsg,
}) {
  const mapInstanceId = `city-explorer-map-${cityHub.code}`;
  const map = useMap(mapInstanceId);
  const status = useApiLoadingStatus();
  const center = cityHub.cityCenter || cityHub.position;

  useEffect(() => {
    onApiStatusChange?.(status);
  }, [status, onApiStatusChange]);

  useEffect(() => {
    if (!map || !focusRequest) return;
    map.panTo(focusRequest.center);
    map.setZoom(focusRequest.zoom);
  }, [map, focusRequest]);

  if (status === APILoadingStatus.FAILED || authFailureMsg) {
    return (
      <div className="h-[460px] lg:h-[520px] w-full rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-6 flex flex-col items-center justify-center text-center gap-3">
        <AlertTriangle className="w-8 h-8 text-[#DC2626]" aria-hidden="true" />
        <h3 className="text-sm font-bold text-[#991B1B]">
          Google Maps SDK Failed to Load
        </h3>
        <p className="text-xs text-[#7F1D1D] max-w-md">
          {authFailureMsg ||
            'Unable to render the interactive Google Map under the current API key configuration.'}
        </p>
      </div>
    );
  }

  return (
    <div className="relative h-[460px] lg:h-[520px] w-full rounded-xl overflow-hidden border border-[#CBD5E1] bg-[#F1F5F9]">
      {status !== APILoadingStatus.LOADED && (
        <div className="absolute inset-0 z-10 bg-[#F8FAFC]/90 backdrop-blur-xs flex flex-col items-center justify-center gap-2 text-[#142B4A]">
          <Loader2 className="w-6 h-6 animate-spin text-[#2563EB]" aria-hidden="true" />
          <span className="text-xs font-semibold">
            Loading {cityHub.city} Map &amp; Attraction Pins...
          </span>
        </div>
      )}

      <Map
        id={mapInstanceId}
        mapId="DEMO_MAP_ID"
        defaultCenter={center}
        defaultZoom={11}
        mapTypeId={mapTypeId}
        gestureHandling="greedy"
        zoomControl
        mapTypeControl={false}
        streetViewControl={false}
        fullscreenControl
        style={{ width: '100%', height: '100%' }}
        onClick={() => {
          onSelectPlace?.(null);
          onSelectSegment?.(null);
        }}
      >
        {/* Decoded Live Road Route Polylines */}
        <RoutePolylinesOverlay
          mapId={mapInstanceId}
          routeResult={routeResult}
          selectedSegmentIndex={selectedSegment?.segmentIndex ?? null}
          onSelectSegment={(seg) => {
            onSelectPlace?.(null);
            onSelectSegment?.(seg);
          }}
        />

        {/* Reference Airport Hub Pin */}
        <CityAirportMarker
          hub={cityHub}
          isSelected={false}
          onSelect={() => {}}
        />

        {/* Real Google Places Attraction Markers */}
        {attractions.map((place) => (
          <AttractionMapMarker
            key={place.id}
            place={place}
            isSelected={selectedPlace?.id === place.id}
            isInRouteSelection={selectedRouteIdsSet?.has(place.id) || false}
            routeSequenceNumber={routeSequenceById?.get(place.id) || null}
            onSelect={(pl) => {
              onSelectSegment?.(null);
              onSelectPlace?.(pl);
            }}
          />
        ))}

        {selectedPlace && (
          <InfoWindow
            position={selectedPlace.position}
            pixelOffset={[0, -34]}
            onCloseClick={() => onSelectPlace?.(null)}
          >
            <div className="min-w-[210px] max-w-[260px] p-1 space-y-1 text-[#142B4A]">
              <p className="text-xs font-extrabold leading-snug">{selectedPlace.name}</p>
              <p className="text-[11px] font-semibold text-[#2563EB]">
                {selectedPlace.categoryLabel}
              </p>
              {selectedPlace.rating !== null && (
                <p className="text-[11px] font-semibold text-[#B45309]">
                  Rating: {selectedPlace.rating.toFixed(1)}
                  {selectedPlace.userRatingCount !== null
                    ? ` (${selectedPlace.userRatingCount.toLocaleString('en-IN')})`
                    : ''}
                </p>
              )}
              <p className="text-[11px] text-[#64748B] line-clamp-2">
                {selectedPlace.formattedAddress}
              </p>
            </div>
          </InfoWindow>
        )}

        {selectedSegment &&
          selectedSegment.path &&
          selectedSegment.path.length >= 2 && (
            <InfoWindow
              position={
                selectedSegment.path[Math.floor(selectedSegment.path.length / 2)]
              }
              onCloseClick={() => onSelectSegment?.(null)}
            >
              <div className="min-w-[220px] max-w-[275px] p-1 space-y-1 text-[#142B4A]">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#0F766E]">
                  Leg {selectedSegment.segmentIndex} ·{' '}
                  {selectedSegment.kind === 'AIRPORT_TRANSFER'
                    ? 'Airport Pickup Transfer'
                    : selectedSegment.kind === 'AIRPORT_RETURN'
                      ? 'Return to Airport'
                      : 'Local Road Sightseeing Leg'}
                </p>
                <p className="text-xs font-extrabold leading-snug">
                  {selectedSegment.fromName} &rarr; {selectedSegment.toName}
                </p>
                <p className="text-[11px] font-bold text-[#2563EB] tabular-nums">
                  {selectedSegment.distanceKm.toFixed(1)} km road · ~
                  {formatMinutesText(selectedSegment.durationMinutes)}
                </p>
                <p className="text-[10px] text-[#475569]">
                  {selectedSegment.departureTimeText} &rarr; {selectedSegment.arrivalTimeText}
                </p>
                <p className="text-[10px] text-[#64748B]">
                  Provider: {selectedSegment.routingProvider}
                </p>
              </div>
            </InfoWindow>
          )}
      </Map>

      {routeResult && (
        <div className="absolute bottom-3 left-3 z-10 rounded-xl bg-[#FFFFFF]/95 backdrop-blur-xs border border-[#CBD5E1] px-3 py-2 shadow-md text-[10px] text-[#142B4A] space-y-1 max-w-[260px]">
          <p className="font-extrabold uppercase tracking-wider text-[#142B4A]">
            Road Route Legend ({routeResult.cityCode})
          </p>
          <div className="flex items-center gap-2">
            <span className="inline-block w-5 border-t-[3px] border-dashed border-[#0F766E]" />
            <span>Airport Pickup / Return Road Leg</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-block w-5 border-t-[3px] border-[#2563EB]" />
            <span>Sightseeing Road Leg (Click leg for details)</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex w-4 h-4 rounded-full bg-[#2563EB] text-[#FFFFFF] text-[9px] font-extrabold items-center justify-center">
              1
            </span>
            <span>Ordered Stop &bull; Flights via Fare Booking</span>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CityExplorationPage() {
  const { citySlug } = useParams();
  const navigate = useNavigate();
  const apiKey = getActiveGoogleMapsApiKey();

  const cityHub = useMemo(
    () =>
      INDIA_AIRPORT_HUBS.find(
        (h) => h.city.toLowerCase() === String(citySlug || '').toLowerCase()
      ) || null,
    [citySlug]
  );

  const isSupportedCity = Boolean(cityHub && cityHub.discoveryEnabled);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [discoveryResult, setDiscoveryResult] = useState(null);
  const [wikimediaPhotos, setWikimediaPhotos] = useState({});
  const [wikimediaPendingIds, setWikimediaPendingIds] = useState(() => new Set());
  const [wikimediaLoadingAll, setWikimediaLoadingAll] = useState(false);
  const wikimediaStartedIdsRef = useRef(new Set());
  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [liveSearchResults, setLiveSearchResults] = useState(null);
  const [liveSearching, setLiveSearching] = useState(false);
  const [liveSearchError, setLiveSearchError] = useState('');

  const [selectedPlace, setSelectedPlace] = useState(null);
  const [selectedRoutePlaces, setSelectedRoutePlaces] = useState([]);
  const [startTimeMinutes, setStartTimeMinutes] = useState(540);
  const [maxHours, setMaxHours] = useState(8);
  const [pace, setPace] = useState('balanced');
  const [routeResult, setRouteResult] = useState(null);
  const [routeDirty, setRouteDirty] = useState(false);
  const [optimizingRoute, setOptimizingRoute] = useState(false);
  const [routeError, setRouteError] = useState('');
  const [selectedSegment, setSelectedSegment] = useState(null);
  const [mapTypeId, setMapTypeId] = useState('roadmap');
  const [focusRequest, setFocusRequest] = useState(null);
  const [apiStatus, setApiStatus] = useState(
    apiKey ? APILoadingStatus.LOADING : APILoadingStatus.NOT_LOADED
  );
  const [mapLoadError, setMapLoadError] = useState('');
  const [authFailureMsg, setAuthFailureMsg] = useState('');

  useEffect(() => {
    const prevAuth = window.gm_authFailure;
    window.gm_authFailure = () => {
      setAuthFailureMsg(
        'Google Maps Platform reported gm_authFailure for this API key.'
      );
      if (typeof prevAuth === 'function') prevAuth();
    };
    return () => {
      window.gm_authFailure = prevAuth;
    };
  }, []);

  const loadCityPlaces = useCallback(
    async (forceRefresh = false) => {
      if (!isSupportedCity || !cityHub) return;
      setLoading(true);
      setErrorMsg('');
      try {
        const res = await discoverCityAttractions(cityHub, { forceRefresh });
        setDiscoveryResult(res);
        setSelectedPlace((prev) => {
          if (prev && res.attractions.some((a) => a.id === prev.id)) return prev;
          return res.attractions[0] || null;
        });
      } catch (err) {
        setErrorMsg(
          err?.message ||
            'Google Places API request failed. Verify Demo Key permissions and daily quota.'
        );
      } finally {
        setLoading(false);
      }
    },
    [isSupportedCity, cityHub]
  );

  useEffect(() => {
    loadCityPlaces(false);
  }, [loadCityPlaces]);

  const handleSelectPlace = useCallback((place, shouldPan = false) => {
    setSelectedPlace(place);
    if (place && shouldPan) {
      setFocusRequest({
        center: place.position,
        zoom: 14,
        ts: Date.now(),
      });
    }
  }, []);

  const handleResetCityView = useCallback(() => {
    if (!cityHub) return;
    setFocusRequest({
      center: cityHub.cityCenter || cityHub.position,
      zoom: 11,
      ts: Date.now(),
    });
  }, [cityHub]);

  const handleLiveGoogleSearch = async (text) => {
    if (!cityHub || !text.trim()) return;
    setLiveSearching(true);
    setLiveSearchError('');
    try {
      const results = await searchCityAttractionsByText(text, cityHub);
      setLiveSearchResults(results);
      if (results.length > 0) {
        handleSelectPlace(results[0], true);
      }
    } catch (err) {
      const msg =
        err?.message || 'Google Places text search failed under current Demo Key.';
      setLiveSearchError(
        msg.includes('RESOURCE_EXHAUSTED')
          ? `${msg} Client-side filtering across ${cityHub.city}'s loaded attractions continues to work below.`
          : msg
      );
    } finally {
      setLiveSearching(false);
    }
  };

  const handleClearSearch = () => {
    setSearchQuery('');
    setLiveSearchResults(null);
    setLiveSearchError('');
  };

  const baseAttractions = useMemo(
    () =>
      Array.isArray(liveSearchResults)
        ? liveSearchResults
        : discoveryResult?.attractions || [],
    [liveSearchResults, discoveryResult]
  );

  const categoryCounts = useMemo(() => {
    const counts = {};
    ATTRACTION_CATEGORIES.forEach((c) => {
      counts[c.id] = 0;
    });
    baseAttractions.forEach((p) => {
      counts[p.categoryId] = (counts[p.categoryId] || 0) + 1;
    });
    return counts;
  }, [baseAttractions]);

  const filteredAttractions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return baseAttractions.filter((p) => {
      if (
        !Array.isArray(liveSearchResults) &&
        selectedCategory !== 'all' &&
        p.categoryId !== selectedCategory
      ) {
        return false;
      }
      if (!Array.isArray(liveSearchResults) && q) {
        const hay = `${p.name} ${p.formattedAddress} ${p.categoryLabel} ${
          p.primaryTypeLabel || ''
        } ${p.description || ''}`.toLowerCase();
        return hay.includes(q);
      }
    return true;
    });
  }, [baseAttractions, selectedCategory, searchQuery, liveSearchResults]);

  const selectedRouteIdsSet = useMemo(
    () => new Set(selectedRoutePlaces.map((p) => p.id)),
    [selectedRoutePlaces]
  );

  const routeSequenceById = useMemo(() => {
    const seqMap = new globalThis.Map();
    if (routeResult?.itineraryStops) {
      routeResult.itineraryStops.forEach((stop) => {
        seqMap.set(stop.place.id, stop.sequence);
      });
    }
    return seqMap;
  }, [routeResult]);

  const mapAttractions = useMemo(() => {
    if (selectedRoutePlaces.length === 0) return filteredAttractions;
    const seen = new Set(filteredAttractions.map((p) => p.id));
    const extras = selectedRoutePlaces.filter((p) => !seen.has(p.id));
    return extras.length > 0 ? [...filteredAttractions, ...extras] : filteredAttractions;
  }, [filteredAttractions, selectedRoutePlaces]);

  const handleToggleRoutePlace = useCallback(
    (place) => {
      if (!place?.id) return;
      setSelectedRoutePlaces((prev) => {
        const exists = prev.some((p) => p.id === place.id);
        const next = exists
          ? prev.filter((p) => p.id !== place.id)
          : [...prev, place];
        if (next.length === 0) {
          setRouteResult(null);
          setRouteDirty(false);
          setSelectedSegment(null);
        } else if (routeResult) {
          setRouteDirty(true);
          setSelectedSegment(null);
        }
        return next;
      });
      setRouteError('');
    },
    [routeResult]
  );

  const handleClearRouteSelection = useCallback(() => {
    setSelectedRoutePlaces([]);
    setRouteResult(null);
    setRouteDirty(false);
    setRouteError('');
    setSelectedSegment(null);
  }, []);

  const handleQuickSelectSampleRoute = useCallback(() => {
    if (!baseAttractions.length) return;
    const picked = [];
    const seenCats = new Set();
    const sorted = [...baseAttractions].sort((a, b) => {
      const scoreA = (a.rating || 0) * Math.log10((a.userRatingCount || 10) + 10);
      const scoreB = (b.rating || 0) * Math.log10((b.userRatingCount || 10) + 10);
      return scoreB - scoreA;
    });
    for (const candidate of sorted) {
      if (picked.length >= 4) break;
      if (!seenCats.has(candidate.categoryId)) {
        seenCats.add(candidate.categoryId);
        picked.push(candidate);
      }
    }
    for (const candidate of sorted) {
      if (picked.length >= 4) break;
      if (!picked.some((p) => p.id === candidate.id)) {
        picked.push(candidate);
      }
    }
    setSelectedRoutePlaces(picked);
    setRouteError('');
    setSelectedSegment(null);
    if (routeResult) {
      setRouteDirty(true);
    }
  }, [baseAttractions, routeResult]);

  const handleSelectSegment = useCallback((segment) => {
    setSelectedSegment(segment);
    if (segment?.path?.length >= 2) {
      const midPt = segment.path[Math.floor(segment.path.length / 2)];
      if (midPt) {
        setFocusRequest({
          center: midPt,
          zoom: 13,
          ts: Date.now(),
        });
      }
    }
  }, []);

  const handleOptimizeRoute = useCallback(
    async (forceRecalculate = false) => {
      if (!cityHub || selectedRoutePlaces.length === 0) return;
      setOptimizingRoute(true);
      setRouteError('');
      setSelectedSegment(null);
      try {
        const result = await optimizeSightseeingRoute({
          cityHub,
          selectedAttractions: selectedRoutePlaces,
          startTimeMinutes,
          maxHours,
          pace,
          forceRecalculate,
        });
        if (!isMountedRef.current) return;
        setRouteResult(result);
        setRouteDirty(false);
      } catch (err) {
        if (!isMountedRef.current) return;
        setRouteError(
          err?.message ||
            'Unable to optimize road sightseeing route right now. Please try again.'
        );
      } finally {
        if (isMountedRef.current) {
          setOptimizingRoute(false);
        }
      }
    },
    [cityHub, selectedRoutePlaces, startTimeMinutes, maxHours, pace]
  );

  // Keep map & details panel coherent if active selection leaves filter view
  useEffect(() => {
    if (
      selectedPlace &&
      filteredAttractions.length > 0 &&
      !filteredAttractions.some((a) => a.id === selectedPlace.id)
    ) {
      setSelectedPlace(filteredAttractions[0]);
    }
  }, [filteredAttractions, selectedPlace]);

  // Reset city state cleanly when navigating across the 6 Indian hubs
  useEffect(() => {
    wikimediaStartedIdsRef.current.clear();
    setWikimediaPhotos({});
    setWikimediaPendingIds(new Set());
    setWikimediaLoadingAll(false);
    setDiscoveryResult(null);
    setSelectedCategory('all');
    setSearchQuery('');
    setLiveSearchResults(null);
    setLiveSearchError('');
    setSelectedPlace(null);
    setSelectedRoutePlaces([]);
    setRouteResult(null);
    setRouteDirty(false);
    setOptimizingRoute(false);
    setRouteError('');
    setSelectedSegment(null);
    if (cityHub) {
      setFocusRequest({
        center: cityHub.cityCenter || cityHub.position,
        zoom: 11,
        ts: Date.now(),
      });
    }
  }, [cityHub?.code]);

  // Progressive Wikimedia Commons photo discovery prioritizing visible/selected attractions
  useEffect(() => {
    if (!isSupportedCity || !cityHub) return undefined;
    const allPlaces = discoveryResult?.attractions || [];
    const combinedList = Array.isArray(liveSearchResults)
      ? [...liveSearchResults, ...allPlaces]
      : [...filteredAttractions, ...allPlaces];

    const orderedUnique = [];
    const seen = new Set();
    if (selectedPlace?.id && !selectedPlace.hasGooglePhoto) {
      seen.add(selectedPlace.id);
      orderedUnique.push(selectedPlace);
    }
    for (const item of combinedList) {
      if (!item?.id || seen.has(item.id) || item.hasGooglePhoto) continue;
      seen.add(item.id);
      orderedUnique.push(item);
    }

    const toQueue = orderedUnique.filter(
      (p) => !wikimediaStartedIdsRef.current.has(p.id)
    );
    if (toQueue.length === 0) return undefined;

    toQueue.forEach((p) => wikimediaStartedIdsRef.current.add(p.id));
    setWikimediaLoadingAll(true);
    setWikimediaPendingIds((prev) => {
      const next = new Set(prev);
      toQueue.forEach((p) => next.add(p.id));
      return next;
    });

    enrichAttractionsWithWikimediaPhotos(toQueue, cityHub, {
      concurrency: 1,
      requestGapMs: 180,
      onItemResolved: (placeId, photoMeta) => {
        if (!isMountedRef.current) return;
        setWikimediaPhotos((prev) => ({
          ...prev,
          [placeId]: photoMeta || null,
        }));
        setWikimediaPendingIds((prev) => {
          if (!prev.has(placeId)) return prev;
          const next = new Set(prev);
          next.delete(placeId);
          return next;
        });
      },
    })
      .catch(() => {})
      .finally(() => {
        if (isMountedRef.current) {
          setWikimediaLoadingAll(false);
        }
      });
  }, [
    isSupportedCity,
    cityHub,
    discoveryResult,
    liveSearchResults,
    filteredAttractions,
    selectedPlace,
  ]);

  // Guard unknown city routes cleanly
  if (!cityHub || !isSupportedCity) {
    return (
      <div className="space-y-6">
        <Card
          title="Smart India Explorer — Unsupported City Route"
          subtitle="Select one of the six supported domestic SKYBUDGET aviation hubs"
        >
          <div className="space-y-4">
            <p className="text-sm text-[#475569]">
              City-wise attraction discovery is available for Delhi, Mumbai, Bangalore, Kolkata,
              Hyderabad, and Chennai.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {INDIA_AIRPORT_HUBS.map((hub) => (
                <Button
                  key={hub.code}
                  type="button"
                  variant="secondary"
                  size="sm"
                  icon={Compass}
                  onClick={() => navigate(`/india-explorer/${hub.city.toLowerCase()}`)}
                >
                  {hub.city} ({hub.code})
                </Button>
              ))}
              <Button
                type="button"
                variant="outline"
                size="sm"
                icon={ArrowLeft}
                onClick={() => navigate('/india-explorer')}
              >
                Back to India Map
              </Button>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#FFFFFF] via-[#FCFBF8] to-[#FAF7EF] p-5 sm:p-6 rounded-2xl border border-[#DFD8CA] shadow-[0_2px_8px_-2px_rgba(20,43,74,0.05)] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-[#EEF2FF] text-[#4F46E5] flex items-center justify-center shrink-0 border border-[#C7D2FE]">
            <Compass className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-[#142B4A]">
                Explore {cityHub.city} Destinations
              </h1>
              <Badge variant="info" size="sm">
                <Plane className="w-3 h-3 mr-1 inline" aria-hidden="true" />
                {cityHub.code} · {cityHub.state}
              </Badge>
              {loading ? (
                <Badge variant="warning" size="sm" dot>
                  Loading Google Places...
                </Badge>
              ) : errorMsg ? (
                <Badge variant="error" size="sm" dot>
                  Places API Error
                </Badge>
              ) : discoveryResult?.isFallback ? (
                <Badge variant="warning" size="sm" dot>
                  {discoveryResult.attractions.length} Curated Landmarks (Fallback)
                </Badge>
              ) : discoveryResult ? (
                <Badge variant="success" size="sm" dot>
                  {discoveryResult.attractions.length} Real Attractions Loaded
                </Badge>
              ) : null}
            </div>
            <p className="text-xs text-[#64748B] mt-1">
              Discover verified heritage monuments, temples, museums, lakes &amp; parks, family entertainment, and landmarks via Google Places API (New).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon={ArrowLeft}
            onClick={() => navigate('/india-explorer')}
          >
            Back to India Map
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            icon={RefreshCw}
            loading={loading}
            onClick={() => {
              handleClearSearch();
              resetPlacesCircuitBreaker();
              wikimediaStartedIdsRef.current.clear();
              setWikimediaPhotos({});
              loadCityPlaces(true);
            }}
          >
            Refresh Places
          </Button>
        </div>
      </div>

      {/* 6-City Quick Switcher Strip */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-[#64748B] mr-1">
          Switch Supported Hub:
        </span>
        {INDIA_AIRPORT_HUBS.map((hub) => {
          const active = hub.code === cityHub.code;
          return (
            <button
              key={hub.code}
              type="button"
              onClick={() => navigate(`/india-explorer/${hub.city.toLowerCase()}`)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                active
                  ? 'text-[#FFFFFF] shadow-xs'
                  : 'bg-[#FFFFFF] text-[#172033] border-[#E2E8F0] hover:border-[#94A3B8]'
              }`}
              style={
                active
                  ? { backgroundColor: hub.accentHex, borderColor: hub.accentHex }
                  : undefined
              }
            >
              <Plane className="w-3 h-3" aria-hidden="true" />
              <span>{hub.city}</span>
              <span className="font-mono text-[11px] opacity-85">({hub.code})</span>
            </button>
          );
        })}
      </div>

      {/* Real Error / Quota / Photo Limitation Banners */}
      {errorMsg && (
        <Notification
          variant="error"
          title="Google Places API Error"
          message={errorMsg}
        />
      )}
      {liveSearchError && (
        <Notification
          variant="error"
          title="Google Places Search Error"
          message={liveSearchError}
        />
      )}
      {discoveryResult?.isFallback && (
        <Notification
          variant="warning"
          title="Google Places Quota Protected — Curated Landmarks Active"
          message={`${
            discoveryResult.fallbackReason ||
            'Google Places API is currently unavailable or daily Demo quota is exhausted.'
          } Showing curated verified landmarks for ${cityHub.city}. Live Google ratings and opening hours are marked unavailable; Wikimedia photography and road route optimization remain active.`}
        />
      )}
      {discoveryResult && !discoveryResult.photosAvailable && (
        <Notification
          variant="info"
          title="Wikimedia Commons Photograph Provider Active"
          message={`Google Places Demo Key omitted Place Photos, so genuine attraction photography is retrieved live from Wikimedia Commons with individual photographer & licence attributions (${
            Object.values(wikimediaPhotos).filter(Boolean).length
          } verified photo${
            Object.values(wikimediaPhotos).filter(Boolean).length === 1 ? '' : 's'
          } matched${wikimediaLoadingAll ? ' · loading more...' : ''}). Unmatched locations keep the consistent city fallback.`}
        />
      )}

      {/* Map + Details Split View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8">
          <Card
            title={`Interactive ${cityHub.city} Discovery Map`}
            subtitle="Click any category pin to inspect destination details, or click a destination card below to focus it on the map"
            action={
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-0.5 gap-0.5">
                  <Layers className="w-3.5 h-3.5 text-[#64748B] mx-1" aria-hidden="true" />
                  {MAP_TYPE_OPTIONS.slice(0, 3).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setMapTypeId(opt.id)}
                      className={`px-2 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                        mapTypeId === opt.id
                          ? 'bg-[#142B4A] text-[#FFFFFF]'
                          : 'text-[#64748B] hover:text-[#142B4A]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                {apiStatus === APILoadingStatus.LOADED && !authFailureMsg && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#16A34A]">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Live
                  </span>
                )}
              </div>
            }
          >
            {!apiKey ? (
              <div className="h-[460px] rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-6 flex items-center justify-center text-xs text-[#92400E]">
                VITE_GOOGLE_MAPS_API_KEY is not configured.
              </div>
            ) : (
              <APIProvider
                apiKey={apiKey}
                region="IN"
                language="en"
                onError={(err) =>
                  setMapLoadError(err?.message || 'Unable to load Google Maps JS API.')
                }
              >
                {mapLoadError && (
                  <Notification variant="error" title="Map Error" message={mapLoadError} />
                )}
                <CityMapCanvas
                  key={cityHub.code}
                  cityHub={cityHub}
                  attractions={mapAttractions}
                  selectedPlace={selectedPlace}
                  selectedRouteIdsSet={selectedRouteIdsSet}
                  routeSequenceById={routeSequenceById}
                  routeResult={routeResult}
                  selectedSegment={selectedSegment}
                  mapTypeId={mapTypeId}
                  focusRequest={focusRequest}
                  onSelectPlace={(pl) => handleSelectPlace(pl, false)}
                  onSelectSegment={(seg) => handleSelectSegment(seg)}
                  onApiStatusChange={setApiStatus}
                  authFailureMsg={authFailureMsg}
                />
              </APIProvider>
            )}
          </Card>
        </div>

        <div className="lg:col-span-4">
          <AttractionDetailsPanel
            place={selectedPlace}
            cityHub={cityHub}
            wikimediaPhoto={selectedPlace ? wikimediaPhotos[selectedPlace.id] || null : null}
            photoLoading={Boolean(
              selectedPlace &&
                !(selectedPlace.id in wikimediaPhotos) &&
                wikimediaPendingIds.has(selectedPlace.id)
            )}
            onFocusOnMap={(pl) => handleSelectPlace(pl, true)}
            onResetCityView={handleResetCityView}
          />
        </div>
      </div>

      {/* Intelligent Sightseeing Route Optimizer */}
      <RouteOptimizerPanel
        cityHub={cityHub}
        attractionsCount={baseAttractions.length}
        selectedRoutePlaces={selectedRoutePlaces}
        routeResult={routeResult}
        routeDirty={routeDirty}
        optimizing={optimizingRoute}
        routeError={routeError}
        selectedSegmentIndex={selectedSegment?.segmentIndex ?? null}
        startTimeMinutes={startTimeMinutes}
        maxHours={maxHours}
        pace={pace}
        onChangeStartTime={(val) => {
          setStartTimeMinutes(val);
          if (routeResult) setRouteDirty(true);
        }}
        onChangeMaxHours={(val) => {
          setMaxHours(val);
          if (routeResult) setRouteDirty(true);
        }}
        onChangePace={(val) => {
          setPace(val);
          if (routeResult) setRouteDirty(true);
        }}
        onTogglePlace={handleToggleRoutePlace}
        onQuickSelectSample={handleQuickSelectSampleRoute}
        onClearSelection={handleClearRouteSelection}
        onOptimizeRoute={handleOptimizeRoute}
        onSelectSegment={(seg) => handleSelectSegment(seg)}
        onFocusStop={(pl) => handleSelectPlace(pl, true)}
      />

      {/* Category Filter & Search Bar */}
      <AttractionCategoryFilter
        cityName={cityHub.city}
        selectedCategory={selectedCategory}
        onSelectCategory={(catId) => {
          setLiveSearchResults(null);
          setSelectedCategory(catId);
        }}
        categoryCounts={categoryCounts}
        totalCount={baseAttractions.length}
        searchQuery={searchQuery}
        onSearchQueryChange={(val) => {
          setSearchQuery(val);
          if (!val.trim() && liveSearchResults) {
            setLiveSearchResults(null);
          }
        }}
        onLiveGoogleSearch={handleLiveGoogleSearch}
        liveSearching={liveSearching}
        isLiveSearchResult={Array.isArray(liveSearchResults)}
        onClearSearch={handleClearSearch}
      />

      {/* Search Mode Notice */}
      {Array.isArray(liveSearchResults) && (
        <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#1E3A8A]">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <Info className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
            Showing {liveSearchResults.length} live Google Places search result(s) for &ldquo;{searchQuery}&rdquo; in {cityHub.city}.
          </span>
          <button
            type="button"
            onClick={handleClearSearch}
            className="font-bold underline hover:text-[#1D4ED8] cursor-pointer"
          >
            Return to All 6 Categories
          </button>
        </div>
      )}

      {/* Attraction Cards Grid */}
      {loading && !discoveryResult ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <SkeletonCard key={n} lines={5} />
          ))}
        </div>
      ) : filteredAttractions.length === 0 ? (
        <Card>
          <EmptyState
            icon={Compass}
            title="No attractions matched your filter"
            description="Try selecting another category or clearing the search filter to browse all Hyderabad destinations."
            action={
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setSelectedCategory('all');
                  handleClearSearch();
                }}
              >
                Reset Filters
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredAttractions.map((place) => (
            <CityAttractionCard
              key={place.id}
              place={place}
              cityName={cityHub.city}
              airportCode={cityHub.code}
              wikimediaPhoto={wikimediaPhotos[place.id] || null}
              photoLoading={
                !(place.id in wikimediaPhotos) && wikimediaPendingIds.has(place.id)
              }
              cityFallbackImage={cityHub.fallbackImage || '/assets/cities/hyderabad.webp'}
              isSelected={selectedPlace?.id === place.id}
              isInRoute={selectedRouteIdsSet.has(place.id)}
              routeSequenceNumber={routeSequenceById.get(place.id) || null}
              onSelect={(pl) => handleSelectPlace(pl, true)}
              onToggleRoute={handleToggleRoutePlace}
            />
          ))}
        </div>
      )}
    </div>
  );
}
