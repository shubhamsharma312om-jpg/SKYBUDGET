/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  APILoadingStatus,
  AdvancedMarker,
  InfoWindow,
  Map,
  useApiLoadingStatus,
  useMap,
} from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  Globe,
  Layers,
  Loader2,
  Plane,
  RotateCcw,
} from 'lucide-react';
import {
  INDIA_MAP_DEFAULT_CENTER,
  INDIA_MAP_DEFAULT_ZOOM,
  MAP_TYPE_OPTIONS,
} from '../../india-explorer/indiaAirportsData';
import { formatDate, formatINR } from '../../../shared/utilities/formatters';
import { formatMinutesText } from '../../india-explorer/services/routingService';
import { buildFlightArcCoordinates } from '../services/journeyPlannerService';
import { getActiveGoogleMapsApiKey } from '../../india-explorer/services/mapsKeyConfig';

function JourneyPolylinesAndFlightsOverlay({
  mapId,
  legs = [],
  legEstimatesById = {},
  cityRoutesByStopId = {},
  transportBreakdown = null,
  selectedRoadKey = null,
  focusTrigger,
  selectedCityZoomHub,
  onSelectFlightLeg,
  onSelectRoadLeg,
}) {
  const map = useMap(mapId);
  const layersRef = useRef([]);
  const lastFitSigRef = useRef('');

  useEffect(() => {
    const cleanup = () => {
      layersRef.current.forEach((p) => {
        if (window.google?.maps?.event) {
          window.google.maps.event.clearInstanceListeners(p);
        }
        p.setMap(null);
      });
      layersRef.current = [];
    };

    if (!map || !window.google?.maps) {
      cleanup();
      return cleanup;
    }

    cleanup();

    // 1. Render dashed curved Flight Connection Arcs (#7C3AED violet)
    legs.forEach((leg) => {
      if (!leg.originHub?.position || !leg.destHub?.position) return;
      const arcPts = buildFlightArcCoordinates(
        leg.originHub.position,
        leg.destHub.position,
        36
      );
      if (arcPts.length < 2) return;

      const arcLine = new window.google.maps.Polyline({
        path: arcPts,
        geodesic: false,
        clickable: true,
        strokeColor: leg.isReturnLeg ? '#0F766E' : '#7C3AED',
        strokeOpacity: 0,
        strokeWeight: 3.5,
        zIndex: 25,
        icons: [
          {
            icon: {
              path: 'M 0,-1 0,1',
              strokeOpacity: 0.92,
              strokeColor: leg.isReturnLeg ? '#0F766E' : '#7C3AED',
              scale: 3.1,
            },
            offset: '0',
            repeat: '16px',
          },
          {
            icon: {
              path: window.google.maps.SymbolPath.FORWARD_CLOSED_ARROW,
              scale: 2.8,
              strokeColor: '#FFFFFF',
              strokeWeight: 1,
              fillColor: leg.isReturnLeg ? '#0F766E' : '#7C3AED',
              fillOpacity: 1,
            },
            offset: '52%',
          },
        ],
        map,
      });

      arcLine.addListener('click', () => {
        if (onSelectFlightLeg) {
          const midPt = arcPts[Math.floor(arcPts.length / 2)];
          onSelectFlightLeg({
            leg,
            estimate: legEstimatesById[leg.legId] || null,
            position: midPt,
          });
        }
      });

      layersRef.current.push(arcLine);
    });

    // 2. Render ALL Phase 4 live decoded city road sightseeing polylines (clickable with distance + cost info)
    const transportByStopId = new globalThis.Map();
    (transportBreakdown?.cityTransports || []).forEach((ct) => {
      transportByStopId.set(ct.stopId, ct);
    });

    Object.entries(cityRoutesByStopId || {}).forEach(([stopId, routeResult]) => {
      if (!routeResult?.segments?.length) return;
      const cityTransport = transportByStopId.get(stopId) || null;
      routeResult.segments.forEach((seg) => {
        if (
          !seg.hasGeometry ||
          seg.dataStatus !== 'LIVE_ROAD_ROUTE' ||
          !Array.isArray(seg.path) ||
          seg.path.length < 2
        ) {
          return;
        }
        const legKey = `${stopId}-${seg.segmentIndex}-${seg.fromId}-${seg.toId}`;
        const isSelectedRoad = legKey === selectedRoadKey;
        const isAirportLeg =
          seg.kind === 'AIRPORT_TRANSFER' || seg.kind === 'AIRPORT_RETURN';
        const strokeHex = isSelectedRoad
          ? '#D97706'
          : isAirportLeg
            ? '#0F766E'
            : '#2563EB';
        const matchingBreakdown = cityTransport?.legBreakdowns?.find(
          (lb) => lb.segmentIndex === seg.segmentIndex
        );

        const poly = new window.google.maps.Polyline({
          path: seg.path,
          geodesic: false,
          clickable: true,
          strokeColor: strokeHex,
          strokeOpacity: isAirportLeg && !isSelectedRoad ? 0 : 0.94,
          strokeWeight: isSelectedRoad ? 6.5 : isAirportLeg ? 3.5 : 4.5,
          zIndex: isSelectedRoad ? 75 : isAirportLeg ? 45 : 55,
          icons:
            isAirportLeg && !isSelectedRoad
              ? [
                  {
                    icon: {
                      path: 'M 0,-1 0,1',
                      strokeOpacity: 0.9,
                      strokeColor: '#0F766E',
                      scale: 2.6,
                    },
                    offset: '0',
                    repeat: '12px',
                  },
                ]
              : undefined,
          map,
        });

        poly.addListener('click', () => {
          if (onSelectRoadLeg) {
            const midPt = seg.path[Math.floor(seg.path.length / 2)];
            onSelectRoadLeg({
              key: legKey,
              cityName: routeResult.cityName,
              cityCode: routeResult.cityCode,
              segment: seg,
              cityTransport,
              legBreakdown: matchingBreakdown || null,
              position: midPt,
            });
          }
        });

        layersRef.current.push(poly);
      });
    });

    return cleanup;
  }, [
    map,
    legs,
    legEstimatesById,
    cityRoutesByStopId,
    transportBreakdown,
    selectedRoadKey,
    onSelectFlightLeg,
    onSelectRoadLeg,
  ]);

  // Fit bounds across journey hubs or zoom to a specific city's local streets
  useEffect(() => {
    if (!map || !window.google?.maps) return;

    if (selectedCityZoomHub?.position) {
      map.panTo(selectedCityZoomHub.cityCenter || selectedCityZoomHub.position);
      map.setZoom(12);
      return;
    }

    const fitSig = `${legs.map((l) => `${l.originHub?.code}-${l.destHub?.code}`).join(',')}|${focusTrigger}`;
    if (lastFitSigRef.current === fitSig) return;
    lastFitSigRef.current = fitSig;

    const bounds = new window.google.maps.LatLngBounds();
    let count = 0;
    legs.forEach((leg) => {
      if (leg.originHub?.position) {
        bounds.extend(leg.originHub.position);
        count += 1;
      }
      if (leg.destHub?.position) {
        bounds.extend(leg.destHub.position);
        count += 1;
      }
    });

    if (count >= 2) {
      map.fitBounds(bounds, { top: 64, right: 64, bottom: 64, left: 64 });
    }
  }, [map, legs, focusTrigger, selectedCityZoomHub]);

  return null;
}

function JourneyMapCanvas({
  validationResult,
  flightPredictionState,
  cityRoutesByStopId,
  transportBreakdown,
  mapTypeId,
  focusTrigger,
  selectedCityZoomHub,
  onZoomCity,
  authFailureMsg,
}) {
  const mapId = 'multi-city-journey-map';
  const status = useApiLoadingStatus();
  const [selectedHubMarker, setSelectedHubMarker] = useState(null);
  const [selectedFlightInfo, setSelectedFlightInfo] = useState(null);
  const [selectedRoadLegInfo, setSelectedRoadLegInfo] = useState(null);

  const cityWindows = validationResult?.cityWindows || [];
  const legs = validationResult?.legs || [];
  const legEstimatesById = flightPredictionState?.estimatesByLegId || {};

  // Deduplicate airport markers while preserving all sequence indices visited
  const hubMarkers = useMemo(() => {
    const grouped = new globalThis.Map();
    cityWindows.forEach((cw) => {
      if (!cw.hub) return;
      if (!grouped.has(cw.cityCode)) {
        grouped.set(cw.cityCode, {
          hub: cw.hub,
          sequenceNumbers: [],
          windows: [],
        });
      }
      const entry = grouped.get(cw.cityCode);
      entry.sequenceNumbers.push(cw.sequenceIndex + 1);
      entry.windows.push(cw);
    });
    return Array.from(grouped.values());
  }, [cityWindows]);

  // Flatten optimized sightseeing attraction markers from each routed city
  const sightseeingMarkers = useMemo(() => {
    const list = [];
    Object.values(cityRoutesByStopId || {}).forEach((routeResult) => {
      (routeResult?.itineraryStops || []).forEach((stop) => {
        if (stop.place?.position) {
          list.push({
            key: `${routeResult.cityCode}-${stop.place.id}-${stop.sequence}`,
            cityCode: routeResult.cityCode,
            sequence: stop.sequence,
            place: stop.place,
          });
        }
      });
    });
    return list;
  }, [cityRoutesByStopId]);

  if (status === APILoadingStatus.FAILED || authFailureMsg) {
    return (
      <div className="h-[480px] lg:h-[540px] w-full rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-6 flex flex-col items-center justify-center text-center gap-3">
        <AlertTriangle className="w-8 h-8 text-[#DC2626]" aria-hidden="true" />
        <p className="text-sm font-bold text-[#991B1B]">Google Maps JS API Unavailable</p>
        <p className="text-xs text-[#7F1D1D] max-w-md">
          {authFailureMsg || 'Unable to load the interactive India Journey Map under the current API key.'}
        </p>
      </div>
    );
  }

  return (
    <div className="relative h-[480px] lg:h-[540px] w-full rounded-xl overflow-hidden border border-[#CBD5E1] bg-[#F1F5F9]">
      {status !== APILoadingStatus.LOADED && (
        <div className="absolute inset-0 z-10 bg-[#F8FAFC]/90 flex flex-col items-center justify-center gap-2 text-[#142B4A]">
          <Loader2 className="w-6 h-6 animate-spin text-[#2563EB]" aria-hidden="true" />
          <span className="text-xs font-semibold">Loading Multi-City India Journey Map...</span>
        </div>
      )}

      <Map
        id={mapId}
        mapId="DEMO_MAP_ID"
        defaultCenter={INDIA_MAP_DEFAULT_CENTER}
        defaultZoom={INDIA_MAP_DEFAULT_ZOOM}
        mapTypeId={mapTypeId}
        gestureHandling="greedy"
        zoomControl
        mapTypeControl={false}
        streetViewControl={false}
        fullscreenControl
        style={{ width: '100%', height: '100%' }}
        onClick={() => {
          setSelectedHubMarker(null);
          setSelectedFlightInfo(null);
          setSelectedRoadLegInfo(null);
        }}
      >
        <JourneyPolylinesAndFlightsOverlay
          mapId={mapId}
          legs={legs}
          legEstimatesById={legEstimatesById}
          cityRoutesByStopId={cityRoutesByStopId}
          transportBreakdown={transportBreakdown}
          selectedRoadKey={selectedRoadLegInfo?.key || null}
          focusTrigger={focusTrigger}
          selectedCityZoomHub={selectedCityZoomHub}
          onSelectFlightLeg={(info) => {
            setSelectedHubMarker(null);
            setSelectedRoadLegInfo(null);
            setSelectedFlightInfo(info);
          }}
          onSelectRoadLeg={(info) => {
            setSelectedHubMarker(null);
            setSelectedFlightInfo(null);
            setSelectedRoadLegInfo(info);
          }}
        />

        {/* Sequential Airport Markers */}
        {hubMarkers.map((item) => (
          <AdvancedMarker
            key={item.hub.code}
            position={item.hub.position}
            title={`${item.hub.city} (${item.hub.code})`}
            zIndex={70}
            onClick={() => {
              setSelectedFlightInfo(null);
              setSelectedHubMarker(item);
            }}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setSelectedFlightInfo(null);
                setSelectedHubMarker(item);
              }}
              className="flex items-center gap-1.5 rounded-full bg-[#FFFFFF] border-2 px-2.5 py-1 text-[11px] font-extrabold text-[#142B4A] shadow-lg hover:scale-105 transition-transform cursor-pointer"
              style={{ borderColor: item.hub.accentHex }}
            >
              <span
                className="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold text-[#FFFFFF]"
                style={{ backgroundColor: item.hub.accentHex }}
              >
                #{item.sequenceNumbers.join(',')}
              </span>
              <Plane className="w-3 h-3" style={{ color: item.hub.accentHex }} aria-hidden="true" />
              <span>{item.hub.code}</span>
            </button>
          </AdvancedMarker>
        ))}

        {/* Ordered Local Sightseeing Stop Pins */}
        {sightseeingMarkers.map((sm) => (
          <AdvancedMarker
            key={sm.key}
            position={sm.place.position}
            title={`${sm.cityCode} Stop #${sm.sequence}: ${sm.place.name}`}
            zIndex={85}
          >
            <span className="w-5 h-5 rounded-full bg-[#2563EB] border-2 border-[#FFFFFF] text-[#FFFFFF] text-[9px] font-extrabold inline-flex items-center justify-center shadow-md">
              {sm.sequence}
            </span>
          </AdvancedMarker>
        ))}

        {/* Clicked Airport InfoWindow */}
        {selectedHubMarker && (
          <InfoWindow
            position={selectedHubMarker.hub.position}
            pixelOffset={[0, -32]}
            onCloseClick={() => setSelectedHubMarker(null)}
          >
            <div className="min-w-[210px] max-w-[260px] p-1 space-y-1.5 text-[#142B4A]">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">
                Journey Stop #{selectedHubMarker.sequenceNumbers.join(' & #')}
              </p>
              <p className="text-xs font-extrabold">
                {selectedHubMarker.hub.city} ({selectedHubMarker.hub.code})
              </p>
              <p className="text-[11px] text-[#475569]">{selectedHubMarker.hub.name}</p>
              <button
                type="button"
                onClick={() => onZoomCity(selectedHubMarker.hub)}
                className="w-full rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] px-2.5 py-1 text-[11px] font-bold text-[#1D4ED8] cursor-pointer"
              >
                Zoom to Local Sightseeing Streets
              </button>
            </div>
          </InfoWindow>
        )}

        {/* Clicked Flight Connection InfoWindow */}
        {selectedFlightInfo && (
          <InfoWindow
            position={selectedFlightInfo.position}
            onCloseClick={() => setSelectedFlightInfo(null)}
          >
            <div className="min-w-[210px] max-w-[260px] p-1 space-y-1 text-[#142B4A]">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#7C3AED]">
                Air Connection · Flight {selectedFlightInfo.leg.legIndex}
              </p>
              <p className="text-xs font-extrabold">
                {selectedFlightInfo.leg.sourceCity} ({selectedFlightInfo.leg.originHub?.code}) &rarr;{' '}
                {selectedFlightInfo.leg.destinationCity} ({selectedFlightInfo.leg.destHub?.code})
              </p>
              <p className="text-[11px] text-[#475569]">
                Date: {formatDate(selectedFlightInfo.leg.departureDate)} · ~{selectedFlightInfo.leg.duration} hr
              </p>
              {selectedFlightInfo.estimate?.status === 'ESTIMATED' ? (
                <p className="text-xs font-extrabold text-[#1D4ED8]">
                  Est. Airfare: {formatINR(selectedFlightInfo.estimate.totalFare)}
                </p>
              ) : (
                <p className="text-[11px] text-[#64748B]">
                  Airfare not yet estimated
                </p>
              )}
            </div>
          </InfoWindow>
        )}

        {/* Clicked Local Road Sightseeing / Transfer Leg InfoWindow */}
        {selectedRoadLegInfo && (
          <InfoWindow
            position={selectedRoadLegInfo.position}
            onCloseClick={() => setSelectedRoadLegInfo(null)}
          >
            <div className="min-w-[220px] max-w-[270px] p-1 space-y-1 text-[#142B4A]">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#0F766E]">
                {selectedRoadLegInfo.cityName} ({selectedRoadLegInfo.cityCode}) · Leg{' '}
                {selectedRoadLegInfo.segment.segmentIndex}{' '}
                {selectedRoadLegInfo.segment.kind === 'SIGHTSEEING'
                  ? 'Sightseeing Road'
                  : 'Airport Road Transfer'}
              </p>
              <p className="text-xs font-extrabold">
                {selectedRoadLegInfo.segment.fromName} &rarr;{' '}
                {selectedRoadLegInfo.segment.toName}
              </p>
              <p className="text-[11px] font-bold text-[#2563EB] tabular-nums">
                {selectedRoadLegInfo.segment.distanceKm.toFixed(1)} km road · ~
                {formatMinutesText(selectedRoadLegInfo.segment.durationMinutes)}
              </p>
              {selectedRoadLegInfo.legBreakdown?.status === 'DISABLED_BY_USER' ? (
                <p className="text-[11px] text-[#64748B]">
                  Airport transfer cost excluded by user toggle
                </p>
              ) : selectedRoadLegInfo.legBreakdown?.legCost != null ? (
                <p className="text-xs font-extrabold text-[#047857]">
                  Est. Transport ({selectedRoadLegInfo.cityTransport?.modeMeta?.label}):{' '}
                  {formatINR(selectedRoadLegInfo.legBreakdown.legCost)}
                </p>
              ) : null}
            </div>
          </InfoWindow>
        )}
      </Map>

      {/* Clear Visual Separation Legend */}
      <div className="absolute bottom-3 left-3 z-10 rounded-xl bg-[#FFFFFF]/95 backdrop-blur-xs border border-[#CBD5E1] px-3 py-2 shadow-md text-[10px] text-[#142B4A] space-y-1 max-w-[285px]">
        <p className="font-extrabold uppercase tracking-wider">
          Air vs Ground Visual Legend
        </p>
        <div className="flex items-center gap-2">
          <span className="inline-block w-6 border-t-[3px] border-dashed border-[#7C3AED]" />
          <span>Flight Connection Arc (Click for flight details)</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-block w-6 border-t-[3px] border-dashed border-[#0F766E]" />
          <span>Airport Pickup / Return Road Transfer</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-block w-6 border-t-[3px] border-[#2563EB]" />
          <span>City Local Sightseeing Road Route</span>
        </div>
      </div>
    </div>
  );
}

export default function MultiCityJourneyMap({
  validationResult,
  flightPredictionState,
  cityRoutesByStopId,
  transportBreakdown = null,
  focusCityRequest = null,
}) {
  const apiKey = getActiveGoogleMapsApiKey();
  const mapSectionRef = useRef(null);
  const [mapTypeId, setMapTypeId] = useState('roadmap');
  const [focusTrigger, setFocusTrigger] = useState(1);
  const [selectedCityZoomHub, setSelectedCityZoomHub] = useState(null);
  const [authFailureMsg, setAuthFailureMsg] = useState('');

  useEffect(() => {
    if (focusCityRequest?.hub) {
      setSelectedCityZoomHub(focusCityRequest.hub);
      mapSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [focusCityRequest]);

  useEffect(() => {
    const prevAuth = window.gm_authFailure;
    window.gm_authFailure = () => {
      setAuthFailureMsg(
        'Google Maps Platform reported gm_authFailure for this Demo API Key.'
      );
      if (typeof prevAuth === 'function') prevAuth();
    };
    return () => {
      window.gm_authFailure = prevAuth;
    };
  }, []);

  const uniqueHubs = useMemo(() => {
    const seen = new Set();
    const list = [];
    (validationResult?.cityWindows || []).forEach((cw) => {
      if (cw.hub && !seen.has(cw.hub.code)) {
        seen.add(cw.hub.code);
        list.push(cw.hub);
      }
    });
    return list;
  }, [validationResult]);

  return (
    <section
      ref={mapSectionRef}
      aria-label="Interactive Multi-City India Journey Map"
      className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-sm overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F3FF] border border-[#DDD6FE] px-2.5 py-0.5 text-[11px] font-bold text-[#6D28D9]">
            <Globe className="w-3.5 h-3.5" aria-hidden="true" />
            Step 6 · Interactive Multi-City Journey Map
          </span>
          <h3 className="text-base sm:text-lg font-extrabold text-[#142B4A] mt-1">
            All-India Flight Arcs &amp; City Street-Level Sightseeing Routes
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-0.5 gap-0.5">
            <Layers className="w-3.5 h-3.5 text-[#64748B] mx-1.5" aria-hidden="true" />
            {MAP_TYPE_OPTIONS.slice(0, 3).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMapTypeId(opt.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                  mapTypeId === opt.id
                    ? 'bg-[#142B4A] text-[#FFFFFF]'
                    : 'text-[#64748B] hover:text-[#142B4A]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              setSelectedCityZoomHub(null);
              setFocusTrigger((t) => t + 1);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] hover:bg-[#F1F5F9] px-3 py-1.5 text-xs font-bold text-[#142B4A] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Fit Full Journey
          </button>
        </div>
      </div>

      {/* Quick Street Zoom Bar for Cities */}
      {uniqueHubs.length > 0 && (
        <div className="px-5 py-2.5 border-b border-[#E2E8F0] bg-[#FFFFFF] flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold text-[#64748B] mr-1">
            Inspect Local Streets:
          </span>
          {uniqueHubs.map((hub) => {
            const active = selectedCityZoomHub?.code === hub.code;
            return (
              <button
                key={hub.code}
                type="button"
                onClick={() => setSelectedCityZoomHub(hub)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-bold border cursor-pointer transition-colors ${
                  active
                    ? 'text-[#FFFFFF]'
                    : 'bg-[#F8FAFC] border-[#CBD5E1] text-[#142B4A] hover:border-[#2563EB]'
                }`}
                style={
                  active
                    ? { backgroundColor: hub.accentHex, borderColor: hub.accentHex }
                    : undefined
                }
              >
                {hub.city} ({hub.code})
              </button>
            );
          })}
        </div>
      )}

      <div className="p-5">
        {!apiKey ? (
          <div className="h-[440px] rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-6 flex items-center justify-center text-xs text-[#92400E]">
            VITE_GOOGLE_MAPS_API_KEY is not configured.
          </div>
        ) : (
          <APIProvider apiKey={apiKey} region="IN" language="en">
            <JourneyMapCanvas
              validationResult={validationResult}
              flightPredictionState={flightPredictionState}
              cityRoutesByStopId={cityRoutesByStopId}
              transportBreakdown={transportBreakdown}
              mapTypeId={mapTypeId}
              focusTrigger={focusTrigger}
              selectedCityZoomHub={selectedCityZoomHub}
              onZoomCity={(hub) => setSelectedCityZoomHub(hub)}
              authFailureMsg={authFailureMsg}
            />
          </APIProvider>
        )}
      </div>
    </section>
  );
}
